// -----------------------------------------------------------------------------
// The Ecoforest stove: where it is, what it last said, the refresh loop and
// the commands.
//
// Refresh. The device is published with `should_poll: true` and a valid
// `poll_frequency`, but the core cannot be trusted to call onPoll (Gladys
// 5.2.0/5.2.1 skip a device created without `should_poll`, and a device keeps
// the polling fields it was created with, GladysAssistant/Gladys#3198). So the
// hub reads the stove on its own timer, and the core's onPoll is a fallback
// that reads only when the timer has not done it for 90 % of a period. One
// read per period, whoever asks.
//
// States. Only the changes are sent (publishChangedStates), with a heartbeat
// every 6 hours, and only once the user added the stove to Gladys.
// -----------------------------------------------------------------------------

import { createLogger } from '@gladysassistant/integration-sdk';
import { isConfigured, pollIntervalMs, targetOf } from './config.js';
import { EcoforestError, createClient } from './ecoforest/client.js';
import {
  ALARM,
  POWER_MAX,
  POWER_MIN,
  STATE,
  TEMPERATURE_MAX,
  TEMPERATURE_MIN,
  modelLabel,
  readingOf,
} from './ecoforest/model.js';
import {
  FEATURE,
  buildDevice,
  defaultName,
  deviceIds,
  displayName,
  offlineStates,
  statesFor,
} from './devices.js';
import { ActionFailure, MESSAGES, STATE_LABELS, alarmLabel, pick } from './i18n.js';
import { createIssueLog } from './issues.js';

const logger = createLogger({ name: 'ecoforest' });

export const HEARTBEAT_MS = 6 * 60 * 60 * 1000;

/** Scene trigger keys (manifest `scene_triggers`): forever once published. */
export const SCENE_TRIGGER = {
  ALARM_RAISED: 'alarm_raised',
  STATE_CHANGED: 'state_changed',
};
export const SCENE_TRIGGER_KEYS = Object.values(SCENE_TRIGGER);

/** Widget key (manifest `widgets`): forever once published. */
export const WIDGET_KEY = 'ecoforest';

/** Time budget of a command from a widget button or a scene action (they wait 30 s). */
export const LONG_COMMAND_BUDGET_MS = 12000;

/** Commands of the scene action `stove_command` (option values, forever). */
export const STOVE_COMMANDS = ['turn_on', 'turn_off'];

/** What the widget shows as text: a change asks it to refresh. */
function widgetFields(stove) {
  const r = stove.reading ?? {};
  return JSON.stringify([stove.online, r.state, r.mode, r.alarmCode, r.on]);
}

const failureMessage = (err, where) => (MESSAGES.failure[err.kind] ?? MESSAGES.failure.http)(where);

export class EcoforestHub {
  /**
   * @param {object} options
   * @param {object} options.gladys GladysIntegration (or the SDK's fake Gladys)
   * @param {object} [options.client] Ecoforest client (tests: short timeout)
   * @param {boolean} [options.timers] run the refresh timer (tests may turn it off)
   * @param {() => number} [options.now]
   * @param {number} [options.commandBudgetMs] time left to read back after a command
   */
  constructor({
    gladys,
    client = createClient(),
    timers = true,
    now = () => Date.now(),
    commandBudgetMs = 4500,
  }) {
    this.gladys = gladys;
    this.client = client;
    this.timers = timers;
    this.now = now;
    this.commandBudgetMs = commandBudgetMs;
    this.config = null;
    /** { serial, reading, online } once the stove answered (or known from Gladys). */
    this.stove = null;
    this.failure = null;
    this.inFlight = null;
    this.polledAt = null;
    this.missed = 0;
    this.issues = createIssueLog(logger);
    this.announced = false;
    this.lastConnectionStatus = null;
    this.timer = null;
    this.stopped = false;
  }

  // --- Configuration --------------------------------------------------------

  /**
   * @param {object} config normalized configuration
   * @param {() => void} [onConfigured] called once the configuration is in
   *   place, before the first read (the handlers wait for this, not for the read)
   */
  async start(config, onConfigured = () => {}) {
    this.config = config;
    this.stopped = false;
    this.stove = null;
    this.failure = null;
    this.polledAt = null;
    this.missed = 0;
    this.lastConnectionStatus = null;
    this.rememberCreatedDevice();
    onConfigured();
    if (!isConfigured(config)) {
      logger.info('Not configured yet: waiting for the address and credentials of the stove');
      this.schedule();
      await this.reportConnection();
      return;
    }
    await this.cycle({ force: true, publish: false });
    await this.publishDevices();
    this.schedule();
  }

  /**
   * A stove already added to Gladys knows its serial and model (device
   * params): off at startup, it still gets its "offline" state.
   */
  rememberCreatedDevice() {
    for (const device of this.gladys.devices ?? []) {
      const params = Object.fromEntries((device.params ?? []).map((p) => [p.name, p.value]));
      if (!params.SERIAL || device.external_id !== deviceIds(this.gladys, params.SERIAL).device) {
        continue;
      }
      this.stove = {
        serial: String(params.SERIAL),
        reading: null,
        model: params.MODEL,
        online: false,
      };
      return;
    }
  }

  async publishDevices() {
    const devices = this.stove?.reading ? [buildDevice(this.gladys, this.stove, this.config)] : [];
    await this.gladys.publishDiscoveredDevices(devices);
  }

  isCreated() {
    if (!this.stove) {
      return false;
    }
    const id = deviceIds(this.gladys, this.stove.serial).device;
    return (this.gladys.devices ?? []).some((device) => device.external_id === id);
  }

  // --- Refresh ---------------------------------------------------------------

  schedule() {
    clearTimeout(this.timer);
    this.timer = null;
    if (!this.timers || this.stopped) {
      return;
    }
    this.timer = setTimeout(async () => {
      this.timer = null;
      try {
        await this.cycle();
      } catch (err) {
        logger.error(`Refresh cycle failed (${err.message})`);
      } finally {
        this.schedule();
      }
    }, pollIntervalMs(this.config));
    this.timer.unref?.();
  }

  stop() {
    this.stopped = true;
    clearTimeout(this.timer);
    this.timer = null;
  }

  /**
   * One refresh. Errors are logged, never thrown.
   * @param {object} [options]
   * @param {boolean} [options.force] read even if read less than half a period ago
   * @param {boolean} [options.publish] publish the device when it appears
   */
  async cycle({ force = false, publish = true } = {}) {
    if (!isConfigured(this.config)) {
      return;
    }
    if (this.gladys.connected === false) {
      logger.debug('Gladys unreachable: refresh skipped');
      return;
    }
    const before = this.stove?.reading ? this.stove.serial : null;
    await this.poll({ force });
    await this.reportConnection();
    const after = this.stove?.reading ? this.stove.serial : null;
    if (publish && after !== null && after !== before) {
      await this.publishDevices().catch((err) =>
        logger.error(`Publishing the device failed: ${err.message}`),
      );
    }
  }

  /** Read the stove, unless it was read less than `minGap` periods ago. */
  async poll({ force = false, minGap = 0.5 } = {}) {
    while (this.inFlight && force) {
      await this.inFlight;
    }
    if (this.inFlight) {
      return this.inFlight;
    }
    const last = this.polledAt;
    if (!force && last !== null && this.now() - last < pollIntervalMs(this.config) * minGap) {
      logger.debug(`Read ${this.now() - last} ms ago, skipped`);
      return undefined;
    }
    this.polledAt = this.now();
    this.inFlight = this.read().finally(() => {
      this.inFlight = null;
    });
    return this.inFlight;
  }

  async read() {
    const where = this.config.url.host;
    let raw;
    try {
      raw = await this.client.read(targetOf(this.config));
    } catch (err) {
      if (!(err instanceof EcoforestError)) {
        throw err;
      }
      // One missed answer from a stove that was online is forgiven (a weak
      // Wi-Fi link): it goes offline on the second one in a row. A refused
      // login is never forgiven.
      this.missed += 1;
      if (this.stove?.online && this.missed < 2 && err.kind !== 'auth') {
        logger.debug(`${err.message} (first miss, tolerated)`);
        return;
      }
      this.failure = err;
      this.issues.fail('read', err.message);
      await this.markOffline();
      return;
    }
    const reading = readingOf(raw);
    if (!/^[A-Za-z0-9_-]{1,40}$/.test(reading.serial)) {
      this.failure = new EcoforestError('not_ecoforest', `${where}: no serial number`);
      this.issues.fail('read', this.failure.message);
      await this.markOffline();
      return;
    }

    this.missed = 0;
    this.failure = null;
    let previous = this.stove;
    if (previous && previous.serial !== reading.serial) {
      // Another stove at this address: the old one goes offline.
      logger.warn(`${where}: now stove ${reading.serial}, was ${previous.serial}`);
      await this.markOffline();
      previous = null;
    }
    const current = { serial: reading.serial, reading, online: true };
    this.stove = current;
    if (!this.announced) {
      this.announced = true;
      logger.info(
        `Ecoforest ${modelLabel(reading)} (firmware ${reading.firmware ?? '?'}) answers at ${where}`,
      );
    }
    this.issues.ok('read', `${where}: the stove answers again`);
    logger.debug(`Reading: ${JSON.stringify(reading)}`);

    await this.publishStates();
    await this.detectEvents(previous, current);
    if (previous && widgetFields(previous) !== widgetFields(current)) {
      // The widget's status rows are texts, not live tiles: nudge it.
      this.gladys.requestWidgetRefresh(WIDGET_KEY);
    }
  }

  async publishStates() {
    if (!this.isCreated()) {
      return;
    }
    const states = statesFor(this.gladys, this.stove, this.config.language);
    try {
      await this.gladys.publishChangedStates(states, { heartbeat: HEARTBEAT_MS });
    } catch (err) {
      this.issues.fail('publish', `Publishing the states failed: ${err.message}`);
      return;
    }
    this.issues.ok('publish', 'Publishing the states works again');
  }

  async markOffline() {
    const stove = this.stove;
    if (!stove) {
      return;
    }
    if (stove.online || !stove.offlineNoticed) {
      stove.offlineNoticed = true;
      stove.online = false;
      this.gladys.requestWidgetRefresh(WIDGET_KEY);
    }
    if (!this.isCreated()) {
      return;
    }
    await this.gladys
      .publishChangedStates(offlineStates(this.gladys, stove, this.config.language), {
        heartbeat: HEARTBEAT_MS,
      })
      .catch((err) => logger.debug(`Publishing the offline state failed: ${err.message}`));
  }

  /**
   * Scene events, from two consecutive readings of a stove that stayed
   * online (never at startup, never on a reconnection):
   *   - alarm_raised: no alarm (or another one) → an alarm code;
   *   - state_changed: the running state changed (unknown codes ignored).
   */
  async detectEvents(previous, stove) {
    if (!previous?.online || !previous.reading || !this.isCreated()) {
      return;
    }
    const before = previous.reading;
    const after = stove.reading;
    const device = deviceIds(this.gladys, stove.serial).device;
    const name = displayName(this.gladys, stove);
    const language = this.config.language;
    if (after.alarm !== ALARM.NONE && after.alarmCode !== before.alarmCode) {
      const label = alarmLabel(language, after.alarm, after.alarmCode);
      logger.info(`${name}: alarm ${after.alarmCode}`);
      await this.gladys
        .publishSceneEvent(SCENE_TRIGGER.ALARM_RAISED, {
          device,
          alarm: after.alarm,
          stove: name,
          alarm_label: label,
          alarm_code: after.alarmCode,
        })
        .catch((err) => logger.error(`Scene event alarm_raised refused: ${err.message}`));
    }
    if (
      after.state !== before.state &&
      after.state !== STATE.UNKNOWN &&
      before.state !== STATE.UNKNOWN
    ) {
      logger.debug(`${name}: ${before.state} -> ${after.state}`);
      await this.gladys
        .publishSceneEvent(SCENE_TRIGGER.STATE_CHANGED, {
          device,
          state: after.state,
          stove: name,
          state_label: pick(STATE_LABELS, language)[after.state],
        })
        .catch((err) => logger.error(`Scene event state_changed refused: ${err.message}`));
    }
  }

  /** The connection status of the Configuration screen, sent when it changes. */
  async reportConnection() {
    let connected;
    let message;
    if (!isConfigured(this.config)) {
      connected = false;
      message =
        this.config.hostText !== '' && !this.config.url
          ? MESSAGES.invalidHost
          : MESSAGES.notConfigured;
    } else if (this.failure) {
      connected = false;
      message = failureMessage(this.failure, this.config.url.host);
    } else {
      connected = true;
    }
    const key = JSON.stringify({ connected, message });
    if (key === this.lastConnectionStatus) {
      return;
    }
    this.lastConnectionStatus = key;
    await this.gladys
      .setConnectionStatus(connected, message)
      .catch((err) => logger.debug(`Connection status not sent: ${err.message}`));
  }

  // --- Gladys asking ---------------------------------------------------------

  /** The stove of a Gladys device external id, or null. */
  stoveOf(deviceExternalId) {
    if (!this.stove || !deviceExternalId) {
      return null;
    }
    return deviceIds(this.gladys, this.stove.serial).device === deviceExternalId
      ? this.stove
      : null;
  }

  /** The core's onPoll (fallback): reads unless the timer just did. */
  async pollFromCore(device) {
    if (!this.config || !isConfigured(this.config) || !this.stoveOf(device.external_id)) {
      logger.debug(`onPoll ignored for ${device.external_id}`);
      return;
    }
    await this.poll({ minGap: 0.9 });
    await this.reportConnection();
  }

  /**
   * The stove was just added (or updated) in Gladys: the SDK forgot what it
   * had published for it, so everything is sent again now.
   */
  async deviceCreated(device) {
    if (this.config && isConfigured(this.config) && this.stoveOf(device.external_id)) {
      await this.poll({ force: true });
      if (this.missed > 0) {
        // The read failed (even a tolerated first miss): the new device still
        // gets "offline" rather than no value at all.
        await this.markOffline();
      }
    }
    this.gladys.requestWidgetRefresh(WIDGET_KEY);
  }

  /** The stove a command is for: control allowed, known, online. */
  commandTarget(deviceExternalId) {
    if (!this.config?.allow_control) {
      throw new ActionFailure(MESSAGES.controlDisabled);
    }
    const stove = this.stoveOf(deviceExternalId);
    if (!stove) {
      throw new ActionFailure(MESSAGES.unknownStove);
    }
    if (!stove.online) {
      throw new ActionFailure(MESSAGES.failure.unreachable(displayName(this.gladys, stove)));
    }
    return stove;
  }

  /**
   * Send, then read back so Gladys shows what the stove did, all within
   * `budgetMs` (the core waits 5 s for a device command, 30 s for a widget
   * button or a scene action). A third of it at most is spent waiting for the
   * exchange in progress: past it the command is not sent at all ("busy"),
   * rather than obeyed after Gladys showed a failure.
   */
  async send(stove, run, what, budgetMs = this.commandBudgetMs) {
    const started = performance.now();
    const name = displayName(this.gladys, stove);
    const elapsed = () => performance.now() - started;
    try {
      await run(targetOf(this.config), {
        maxWaitMs: budgetMs / 3,
        // What is left once the module is free, minus a margin for the ack.
        get timeout() {
          return Math.max(500, budgetMs - elapsed() - 300);
        },
      });
    } catch (err) {
      if (err instanceof EcoforestError) {
        logger.warn(`${name}: ${what} failed (${err.message})`);
        if (err.kind === 'unreachable' && /\(timeout\)$/.test(err.message)) {
          // Sent, but not confirmed: the stove may still obey.
          throw new ActionFailure(MESSAGES.commandUnconfirmed(name));
        }
        throw new ActionFailure(failureMessage(err, name));
      }
      throw err;
    }
    logger.info(`${name}: ${what}`);
    // Read back within the budget; past it the read goes on alone.
    const readBack = this.poll({ force: true }).catch((err) =>
      logger.warn(`Read after the command failed (${err.message})`),
    );
    const left = Math.max(0, budgetMs - elapsed() - 300);
    await Promise.race([readBack, new Promise((resolve) => this.delay(left, resolve))]);
  }

  /** A timer that never keeps the process alive. */
  delay(ms, callback) {
    const timer = setTimeout(callback, ms);
    timer.unref?.();
  }

  /**
   * @param {string} deviceExternalId
   * @param {boolean} on
   * @param {number} [budgetMs] time the caller waits (see send)
   */
  async turn(deviceExternalId, on, budgetMs) {
    const stove = this.commandTarget(deviceExternalId);
    await this.send(
      stove,
      (target, limits) => this.client.turn(target, on, limits),
      on ? 'turned on' : 'turned off',
      budgetMs,
    );
    return on ? MESSAGES.turnedOn : MESSAGES.turnedOff;
  }

  /** Validate a power level: an integer from 1 to 9. */
  static powerLevel(value) {
    const level = Number(String(value ?? '').replace(',', '.'));
    if (
      value === null ||
      value === '' ||
      !Number.isInteger(level) ||
      level < POWER_MIN ||
      level > POWER_MAX
    ) {
      throw new ActionFailure(MESSAGES.powerOutOfRange(POWER_MIN, POWER_MAX));
    }
    return level;
  }

  /** Validate a target temperature: 5 to 35 °C, rounded to the half degree. */
  static temperature(value) {
    const celsius = Number(String(value ?? '').replace(',', '.'));
    if (
      value === null ||
      value === '' ||
      !Number.isFinite(celsius) ||
      celsius < TEMPERATURE_MIN ||
      celsius > TEMPERATURE_MAX
    ) {
      throw new ActionFailure(MESSAGES.temperatureOutOfRange(TEMPERATURE_MIN, TEMPERATURE_MAX));
    }
    return Math.round(celsius * 2) / 2;
  }

  async setPower(deviceExternalId, value, budgetMs) {
    const stove = this.commandTarget(deviceExternalId);
    const level = EcoforestHub.powerLevel(value);
    await this.send(
      stove,
      (target, limits) => this.client.setPower(target, level, limits),
      `power level set to ${level}`,
      budgetMs,
    );
    return MESSAGES.powerSet(level);
  }

  async setTemperature(deviceExternalId, value, budgetMs) {
    const stove = this.commandTarget(deviceExternalId);
    const celsius = EcoforestHub.temperature(value);
    await this.send(
      stove,
      (target, limits) => this.client.setTemperature(target, celsius, limits),
      `target temperature set to ${celsius} °C`,
      budgetMs,
    );
    return MESSAGES.temperatureSet(celsius);
  }

  /** onSetValue: dispatch by feature. */
  async setValue(device, feature, value) {
    const stove = this.stoveOf(device.external_id);
    if (!stove) {
      throw new ActionFailure(MESSAGES.unknownStove);
    }
    const ids = deviceIds(this.gladys, stove.serial);
    switch (feature.external_id) {
      case ids.feature(FEATURE.STOVE):
        return this.turn(device.external_id, Number(value) === 1);
      case ids.feature(FEATURE.POWER_LEVEL):
        return this.setPower(device.external_id, value);
      case ids.feature(FEATURE.TARGET_TEMPERATURE):
        return this.setTemperature(device.external_id, value);
      default:
        throw new ActionFailure(MESSAGES.readOnly);
    }
  }

  /** The "Test the connection" action. */
  async testConnection() {
    if (!isConfigured(this.config)) {
      throw new ActionFailure(
        this.config?.hostText && !this.config.url ? MESSAGES.invalidHost : MESSAGES.notConfigured,
      );
    }
    const where = this.config.url.host;
    let reading;
    try {
      reading = readingOf(await this.client.read(targetOf(this.config)));
    } catch (err) {
      if (!(err instanceof EcoforestError)) {
        throw err;
      }
      logger.info(`Action test_connection: ${err.message}`);
      throw new ActionFailure(failureMessage(err, where));
    }
    logger.info(`Action test_connection: stove ${reading.serial} answers`);
    const name =
      this.stove?.serial === reading.serial ? displayName(this.gladys, this.stove) : where;
    return MESSAGES.testOk(name, defaultName(reading), reading.serial);
  }
}
