// -----------------------------------------------------------------------------
// What the Ecoforest answers mean, after pyecoforest (MIT, Pedro Januário),
// the library of the Home Assistant integration.
//
// Three reads make a reading:
//   1002 (status) on_off, modo_operacion, estado, consigna_potencia,
//                 consigna_temperatura, temperatura (room)
//   1020 (stats)  Me (model), Vs (firmware), Ns (serial), Th (flue gas),
//                 Tp (CPU), Tn (NTC probe), Da (depression), Nh (hours),
//                 Ne (ignitions), Ex (extractor)...
//   1079 (alarms) get_alarmas: "N" or an alarm code ("A099": pellets)
//
// Unlike pyecoforest, an unknown state or mode code never fails the read: it
// becomes "unknown", and the stove stays readable.
// -----------------------------------------------------------------------------

/** Operation codes of recepcion_datos_4.cgi (pyecoforest const.py). */
export const OP = {
  STATUS: 1002,
  STATS: 1020,
  ALARMS: 1079,
  SET_STATE: 1013,
  SET_TEMPERATURE: 1019,
  SET_POWER: 1004,
};

/** Running states (stable keys: scene trigger filter values). */
export const STATE = {
  OFF: 'off',
  STARTING: 'starting',
  PRE_HEATING: 'pre_heating',
  ON: 'on',
  SHUTTING_DOWN: 'shutting_down',
  STAND_BY: 'stand_by',
  ALARM: 'alarm',
  UNKNOWN: 'unknown',
};

/** The states a scene can wait for (manifest `state_changed` options). */
export const STATE_KEYS = Object.values(STATE).filter((state) => state !== STATE.UNKNOWN);

// pyecoforest State.build.
const STATE_CODES = new Map([
  [0, STATE.OFF],
  [1, STATE.STARTING],
  [2, STATE.STARTING],
  [3, STATE.STARTING],
  [4, STATE.STARTING],
  [10, STATE.STARTING],
  [5, STATE.PRE_HEATING],
  [6, STATE.PRE_HEATING],
  [7, STATE.ON],
  [8, STATE.SHUTTING_DOWN],
  [11, STATE.SHUTTING_DOWN],
  [-3, STATE.SHUTTING_DOWN],
  [-20, STATE.STAND_BY],
  [-4, STATE.ALARM],
]);

/** Operation modes: which setpoint the stove follows. */
export const MODE = {
  POWER: 'power',
  TEMPERATURE: 'temperature',
  EMERGENCY: 'emergency',
  UNKNOWN: 'unknown',
};

const MODE_CODES = { 0: MODE.POWER, 1: MODE.TEMPERATURE, 2: MODE.EMERGENCY };

/** Alarm kinds (pyecoforest Alarm.build). */
export const ALARM = {
  NONE: 'none',
  AIR_DEPRESSION: 'air_depression',
  PELLETS: 'pellets',
  CPU_OVERHEATING: 'cpu_overheating',
  UNKNOWN: 'unknown',
};

const ALARM_CODES = {
  A001: ALARM.AIR_DEPRESSION,
  A002: ALARM.AIR_DEPRESSION,
  A012: ALARM.CPU_OVERHEATING,
  A099: ALARM.PELLETS,
};

/** Models pyecoforest knows by name. */
export const MODEL_NAMES = { CC2014_v2: 'Cordoba Glass' };

/** Setpoint limits accepted from Gladys. */
export const POWER_MIN = 1;
export const POWER_MAX = 9;
export const TEMPERATURE_MIN = 5;
export const TEMPERATURE_MAX = 35;

export function stateOf(code) {
  const n = Number.parseInt(code, 10);
  return STATE_CODES.get(n) ?? STATE.UNKNOWN;
}

export function modeOf(code) {
  return MODE_CODES[String(code ?? '').trim()] ?? MODE.UNKNOWN;
}

/** @returns {{ kind: string, code: string|null }} */
export function alarmOf(raw) {
  const code = String(raw ?? '').trim();
  if (code === '' || code === 'N') {
    return { kind: ALARM.NONE, code: null };
  }
  return { kind: ALARM_CODES[code] ?? ALARM.UNKNOWN, code };
}

/** A number, or null for "---.-" and other placeholders. */
export function numberOf(raw) {
  if (raw === undefined || raw === null) {
    return null;
  }
  const text = String(raw).trim();
  if (!/^-?\d+(?:\.\d+)?$/.test(text)) {
    return null;
  }
  return Number(text);
}

/**
 * The reading of a stove, from the three parsed answers.
 * @param {{ status: Record<string,string>, stats: Record<string,string>, alarms: Record<string,string> }} raw
 */
export function readingOf({ status = {}, stats = {}, alarms = {} }) {
  const onOff = numberOf(status.on_off);
  const alarm = alarmOf(alarms.get_alarmas);
  const model = String(stats.Me ?? '').trim();
  return {
    serial: String(stats.Ns ?? '').trim(),
    model,
    modelName: MODEL_NAMES[model] ?? null,
    firmware: String(stats.Vs ?? '').trim() || null,
    on: onOff === null ? null : onOff === 1,
    state: stateOf(status.estado),
    stateCode: numberOf(status.estado),
    mode: modeOf(status.modo_operacion),
    power: numberOf(status.consigna_potencia),
    targetTemperature: numberOf(status.consigna_temperatura),
    roomTemperature: numberOf(status.temperatura),
    flueGasTemperature: numberOf(stats.Th),
    cpuTemperature: numberOf(stats.Tp),
    ntcTemperature: numberOf(stats.Tn),
    depression: numberOf(stats.Da),
    workingHours: numberOf(stats.Nh),
    ignitions: numberOf(stats.Ne),
    alarm: alarm.kind,
    alarmCode: alarm.code,
  };
}

/** "Ecoforest Cordoba Glass", or the model code when unknown. */
export function modelLabel(reading) {
  return reading.modelName ?? (reading.model || 'stove');
}
