// -----------------------------------------------------------------------------
// Dashboard widget "ecoforest" (Gladys 5.2+): the stove at a glance.
//
// 3 live tiles bound to the device features (room temperature, the setpoint
// the stove follows, flue gas), 1 status list (state, mode, alarm), and —
// when "Allow commands" is on, unless the widget setting `hide` says
// otherwise — turn on, turn off, and one button that opens a form for the
// setpoint of the current mode (power level or target temperature). 7
// components, under the core's budget of 8.
//
// The current on/off state is marked by the icon, never by the `primary`
// style, invisible in dark mode (Gladys#3153).
// -----------------------------------------------------------------------------

import { WIDGET_COLORS } from '@gladysassistant/integration-sdk';
import {
  ALARM,
  MODE,
  POWER_MAX,
  POWER_MIN,
  STATE,
  TEMPERATURE_MAX,
  TEMPERATURE_MIN,
} from './ecoforest/model.js';
import { FEATURE } from './devices.js';
import {
  ActionFailure,
  LANGS,
  MESSAGES,
  MODE_LABELS,
  STATE_LABELS,
  WIDGET_TEXT,
  alarmLabel,
  pick,
} from './i18n.js';
import { LONG_COMMAND_BUDGET_MS, WIDGET_KEY } from './hub.js';

export { WIDGET_KEY };

/** Button action keys (forever once published). */
export const WIDGET_ACTION = {
  TURN_ON: 'turn_on',
  TURN_OFF: 'turn_off',
  SET_POWER: 'set_power',
  SET_TEMPERATURE: 'set_temperature',
};

/** What the widget setting `hide` (multi_select) can hide: keys forever. */
export const HIDEABLE = ['status', 'on_off_buttons', 'setpoint_button'];

const STATE_COLORS = {
  [STATE.OFF]: WIDGET_COLORS.NEUTRAL,
  [STATE.STARTING]: WIDGET_COLORS.INFO,
  [STATE.PRE_HEATING]: WIDGET_COLORS.INFO,
  [STATE.ON]: WIDGET_COLORS.SUCCESS,
  [STATE.SHUTTING_DOWN]: WIDGET_COLORS.INFO,
  [STATE.STAND_BY]: WIDGET_COLORS.NEUTRAL,
  [STATE.ALARM]: WIDGET_COLORS.DANGER,
  [STATE.UNKNOWN]: WIDGET_COLORS.NEUTRAL,
};

const hiddenSet = (value) => new Set(Array.isArray(value) ? value : value ? [value] : []);

const multi = (key) => Object.fromEntries(LANGS.map((lang) => [lang, WIDGET_TEXT[lang][key]]));

/**
 * The content of the widget.
 * @param {object} options
 * @param {object} options.stove the hub's stove (reading null when it never answered)
 * @param {string} options.deviceExternalId
 * @param {string} options.language
 * @param {boolean} options.controls commands allowed
 * @param {Set<string>} [options.hidden] blocks hidden by the widget setting
 */
export function buildContent({ stove, deviceExternalId, language, controls, hidden = new Set() }) {
  const text = pick(WIDGET_TEXT, language);
  const featureId = (key) => `${deviceExternalId}:${key}`;
  const r = stove.reading;
  const temperatureMode = r?.mode === MODE.TEMPERATURE;

  const components = [
    { type: 'value', label: text.room, device_feature: featureId(FEATURE.ROOM_TEMPERATURE) },
    temperatureMode
      ? { type: 'value', label: text.target, device_feature: featureId(FEATURE.TARGET_TEMPERATURE) }
      : { type: 'value', label: text.power, device_feature: featureId(FEATURE.POWER_LEVEL) },
    { type: 'value', label: text.flueGas, device_feature: featureId(FEATURE.FLUE_GAS_TEMPERATURE) },
  ];

  const states = pick(STATE_LABELS, language);
  if (!stove.online || !r) {
    components.push({
      type: 'status',
      items: [{ label: text.state, value: states.offline, color: WIDGET_COLORS.WARNING }],
    });
    return { ttl_seconds: 60, components };
  }

  if (!hidden.has('status')) {
    const items = [
      {
        label: text.state,
        value: states[r.state] ?? states.unknown,
        color: STATE_COLORS[r.state] ?? WIDGET_COLORS.NEUTRAL,
      },
      {
        label: text.mode,
        value: pick(MODE_LABELS, language)[r.mode],
        color: WIDGET_COLORS.NEUTRAL,
      },
    ];
    if (r.alarm !== ALARM.NONE) {
      items.push({
        label: text.alarm,
        value: alarmLabel(language, r.alarm, r.alarmCode).slice(0, 40),
        color: WIDGET_COLORS.DANGER,
      });
    }
    components.push({ type: 'status', items });
  }

  if (!controls) {
    return { ttl_seconds: 60, components };
  }
  const button = (label, icon, action) => ({
    type: 'button',
    label,
    icon,
    style: 'secondary',
    action,
  });
  if (!hidden.has('on_off_buttons')) {
    components.push(
      // Confirmed before sending: one stray tap must not light or stop a stove.
      button(text.turnOn, r.on ? 'check-circle' : 'power', {
        key: WIDGET_ACTION.TURN_ON,
        confirm: true,
      }),
      button(text.turnOff, r.on === false ? 'check-circle' : 'power', {
        key: WIDGET_ACTION.TURN_OFF,
        confirm: true,
      }),
    );
  }
  if (!hidden.has('setpoint_button')) {
    components.push(
      temperatureMode
        ? button(text.setTemperature, 'thermometer', {
            key: WIDGET_ACTION.SET_TEMPERATURE,
            fields: [
              {
                key: 'celsius',
                type: 'number',
                label: multi('temperatureField'),
                required: true,
                min: TEMPERATURE_MIN,
                max: TEMPERATURE_MAX,
                default: Math.round(r.targetTemperature ?? 20),
              },
            ],
          })
        : button(text.setPower, 'sliders', {
            key: WIDGET_ACTION.SET_POWER,
            fields: [
              {
                key: 'level',
                type: 'number',
                label: multi('powerField'),
                required: true,
                min: POWER_MIN,
                max: POWER_MAX,
                default: r.power ?? POWER_MIN,
              },
            ],
          }),
    );
  }
  return { ttl_seconds: 60, components };
}

/** The content when the widget has no stove to show. */
export function messageContent(message) {
  return { components: [{ type: 'text', variant: 'body', text: message }] };
}

/**
 * The widget handlers, bound to the hub.
 * @param {import('./hub.js').EcoforestHub} hub
 */
export function createWidget(hub) {
  return {
    async get({ settings = {}, language = 'en' }) {
      const text = pick(WIDGET_TEXT, language);
      const deviceExternalId = settings.device;
      if (!deviceExternalId) {
        return messageContent(text.pick);
      }
      const stove = hub.stoveOf(deviceExternalId);
      if (!stove) {
        return messageContent(text.unknownDevice);
      }
      return buildContent({
        stove,
        deviceExternalId,
        language,
        controls: Boolean(hub.config?.allow_control),
        hidden: hiddenSet(settings.hide),
      });
    },

    async action(actionKey, _params, { settings = {}, values } = {}) {
      const device = settings.device;
      switch (actionKey) {
        case WIDGET_ACTION.TURN_ON:
          return hub.turn(device, true, LONG_COMMAND_BUDGET_MS);
        case WIDGET_ACTION.TURN_OFF:
          return hub.turn(device, false, LONG_COMMAND_BUDGET_MS);
        case WIDGET_ACTION.SET_POWER:
          // A core older than 5.2.0 drops the form and sends no values.
          if (values?.level === undefined) {
            throw new ActionFailure(MESSAGES.noValueReceived);
          }
          return hub.setPower(device, values.level, LONG_COMMAND_BUDGET_MS);
        case WIDGET_ACTION.SET_TEMPERATURE:
          if (values?.celsius === undefined) {
            throw new ActionFailure(MESSAGES.noValueReceived);
          }
          return hub.setTemperature(device, values.celsius, LONG_COMMAND_BUDGET_MS);
        default:
          throw new ActionFailure(MESSAGES.unknownCommand);
      }
    },
  };
}

/** For the tests: the ids the content binds to. */
export function boundFeatureIds(content) {
  return content.components.filter((c) => c.device_feature).map((c) => c.device_feature);
}
