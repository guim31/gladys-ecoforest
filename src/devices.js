// -----------------------------------------------------------------------------
// One Gladys device per Ecoforest stove, and its states.
//
// The device external id is built from the serial number: it does not change
// with the IP address. The feature keys below are FOREVER (Gladys keys the
// history, the scenes and the dashboards on them): add new ones, never rename.
// -----------------------------------------------------------------------------

import {
  DEVICE_FEATURE_CATEGORIES as CAT,
  DEVICE_FEATURE_TYPES as TYPES,
  DEVICE_FEATURE_UNITS as UNITS,
} from '@gladysassistant/integration-sdk';
import {
  POWER_MAX,
  POWER_MIN,
  TEMPERATURE_MAX,
  TEMPERATURE_MIN,
  modelLabel,
} from './ecoforest/model.js';
import { MODE_LABELS, NAMES, STATE_LABELS, alarmLabel, pick } from './i18n.js';

/** Device type of the external id. */
export const DEVICE_TYPE = 'stove';

/** Feature keys (the suffix of the feature external ids). */
export const FEATURE = {
  STOVE: 'stove',
  POWER_LEVEL: 'power_level',
  TARGET_TEMPERATURE: 'target_temperature',
  ROOM_TEMPERATURE: 'room_temperature',
  FLUE_GAS_TEMPERATURE: 'flue_gas_temperature',
  NTC_TEMPERATURE: 'ntc_temperature',
  CPU_TEMPERATURE: 'cpu_temperature',
  STATE: 'state',
  MODE: 'mode',
  ALARM: 'alarm',
  DEPRESSION: 'depression',
  WORKING_HOURS: 'working_hours',
  IGNITIONS: 'ignitions',
  ONLINE: 'online',
};

/** The features a user can command (guarded by `allow_control`). */
export const COMMAND_FEATURES = [FEATURE.STOVE, FEATURE.POWER_LEVEL, FEATURE.TARGET_TEMPERATURE];

const sensor = (extra) => ({
  read_only: true,
  has_feedback: false,
  keep_history: true,
  ...extra,
});

const command = (extra) => ({
  read_only: false,
  has_feedback: true,
  keep_history: true,
  ...extra,
});

export function deviceIds(gladys, serial) {
  return gladys.externalIds(DEVICE_TYPE, serial);
}

/** "Ecoforest Cordoba Glass". */
export function defaultName(reading) {
  return `Ecoforest ${modelLabel(reading)}`;
}

/** The name the user gave the stove in Gladys, else the default one. */
export function displayName(gladys, stove) {
  const id = deviceIds(gladys, stove.serial).device;
  const device = (gladys.devices ?? []).find((d) => d.external_id === id);
  return typeof device?.name === 'string' && device.name.trim() !== ''
    ? device.name
    : defaultName(stove.reading ?? stove);
}

/**
 * The device of a stove.
 * @param {object} gladys
 * @param {{ serial: string, reading: object }} stove
 * @param {{ language: string, poll_interval: string }} config
 */
export function buildDevice(gladys, stove, config) {
  const ids = deviceIds(gladys, stove.serial);
  const names = pick(NAMES, config.language);
  const feature = (key, definition) => ({
    name: names[key],
    external_id: ids.feature(key),
    ...definition,
  });
  const temperature = (key, category, min, max) =>
    feature(
      key,
      sensor({
        category,
        type: TYPES.SENSOR.DECIMAL,
        unit: UNITS.CELSIUS,
        min,
        max,
      }),
    );
  const text = (key) =>
    feature(key, sensor({ category: CAT.TEXT, type: TYPES.TEXT.TEXT, min: 0, max: 0 }));

  const features = [
    // On/off. A switch, not a light: "turn on the lights" never lights it.
    feature(
      FEATURE.STOVE,
      command({ category: CAT.SWITCH, type: TYPES.SWITCH.BINARY, min: 0, max: 1 }),
    ),
    // Power level 1-9: a dimmer is the core's writable bounded level.
    feature(
      FEATURE.POWER_LEVEL,
      command({
        category: CAT.SWITCH,
        type: TYPES.SWITCH.DIMMER,
        min: POWER_MIN,
        max: POWER_MAX,
      }),
    ),
    feature(
      FEATURE.TARGET_TEMPERATURE,
      command({
        category: CAT.THERMOSTAT,
        type: TYPES.THERMOSTAT.TARGET_TEMPERATURE,
        unit: UNITS.CELSIUS,
        min: TEMPERATURE_MIN,
        max: TEMPERATURE_MAX,
      }),
    ),
    temperature(FEATURE.ROOM_TEMPERATURE, CAT.TEMPERATURE_SENSOR, -20, 60),
    temperature(FEATURE.FLUE_GAS_TEMPERATURE, CAT.TEMPERATURE_SENSOR, -20, 400),
    temperature(FEATURE.NTC_TEMPERATURE, CAT.TEMPERATURE_SENSOR, -20, 200),
    temperature(FEATURE.CPU_TEMPERATURE, CAT.DEVICE_TEMPERATURE_SENSOR, -20, 120),
    text(FEATURE.STATE),
    text(FEATURE.MODE),
    text(FEATURE.ALARM),
    feature(
      FEATURE.DEPRESSION,
      sensor({
        category: CAT.PRESSURE_SENSOR,
        type: TYPES.SENSOR.INTEGER,
        unit: UNITS.PASCAL,
        min: 0,
        max: 1000,
      }),
    ),
    feature(
      FEATURE.WORKING_HOURS,
      sensor({
        category: CAT.DURATION,
        type: TYPES.DURATION.INTEGER,
        unit: UNITS.HOURS,
        min: 0,
        max: 1000000,
      }),
    ),
    feature(
      FEATURE.IGNITIONS,
      sensor({
        category: CAT.COUNTER_SENSOR,
        type: TYPES.SENSOR.INTEGER,
        min: 0,
        max: 1000000,
      }),
    ),
    feature(
      FEATURE.ONLINE,
      sensor({ category: CAT.INPUT, type: TYPES.INPUT.BINARY, min: 0, max: 1 }),
    ),
  ];

  const reading = stove.reading;
  const params = [
    { name: 'SERIAL', value: stove.serial },
    { name: 'MODEL', value: reading.model || 'unknown' },
  ];
  if (reading.firmware) {
    params.push({ name: 'FIRMWARE', value: reading.firmware });
  }
  return {
    name: defaultName(reading),
    external_id: ids.device,
    model: defaultName(reading),
    should_poll: true,
    poll_frequency: Number(config.poll_interval) * 1000,
    params,
    features,
  };
}

/**
 * The states of a stove that answered.
 * @returns {{ device_feature_external_id: string, state?: number, text?: string }[]}
 */
export function statesFor(gladys, stove, language) {
  const ids = deviceIds(gladys, stove.serial);
  const r = stove.reading;
  const states = [];
  const number = (key, value) => {
    if (value !== null && value !== undefined && Number.isFinite(value)) {
      states.push({ device_feature_external_id: ids.feature(key), state: value });
    }
  };
  const text = (key, value) => {
    if (typeof value === 'string' && value !== '') {
      states.push({ device_feature_external_id: ids.feature(key), text: value });
    }
  };
  number(FEATURE.STOVE, r.on === null ? null : r.on ? 1 : 0);
  number(FEATURE.POWER_LEVEL, r.power);
  number(FEATURE.TARGET_TEMPERATURE, r.targetTemperature);
  number(FEATURE.ROOM_TEMPERATURE, r.roomTemperature);
  number(FEATURE.FLUE_GAS_TEMPERATURE, r.flueGasTemperature);
  number(FEATURE.NTC_TEMPERATURE, r.ntcTemperature);
  number(FEATURE.CPU_TEMPERATURE, r.cpuTemperature);
  text(FEATURE.STATE, pick(STATE_LABELS, language)[r.state]);
  text(FEATURE.MODE, pick(MODE_LABELS, language)[r.mode]);
  text(FEATURE.ALARM, alarmLabel(language, r.alarm, r.alarmCode));
  number(FEATURE.DEPRESSION, r.depression);
  number(FEATURE.WORKING_HOURS, r.workingHours);
  number(FEATURE.IGNITIONS, r.ignitions);
  number(FEATURE.ONLINE, 1);
  return states;
}

/** A stove that stopped answering: offline and "unreachable"; the rest keeps its last value. */
export function offlineStates(gladys, stove, language) {
  const ids = deviceIds(gladys, stove.serial);
  return [
    { device_feature_external_id: ids.feature(FEATURE.ONLINE), state: 0 },
    {
      device_feature_external_id: ids.feature(FEATURE.STATE),
      text: pick(STATE_LABELS, language).offline,
    },
  ];
}
