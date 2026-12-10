// -----------------------------------------------------------------------------
// The parser, the address and the meaning of the codes, against the raw
// answers pyecoforest recorded on a Cordoba Glass.
// -----------------------------------------------------------------------------

import { test } from 'node:test';
import assert from 'node:assert/strict';
import { baseUrlOf, parseAnswer } from '../src/ecoforest/client.js';
import { ALARM, MODE, STATE, alarmOf, modeOf, readingOf, stateOf } from '../src/ecoforest/model.js';
import { normalizeConfig } from '../src/config.js';
import { SERIAL, loadFixture } from './helpers/fakeEcoforest.js';

test('the parser keeps key=value lines, drops the last one and the spaces of the keys', () => {
  const stats = parseAnswer(loadFixture('stats-1020'));
  assert.equal(stats.Ns, SERIAL);
  assert.equal(stats.Me, 'CC2014_v2');
  assert.equal(stats.Vs, '30Abr19_v2z', 'two leading spaces');
  assert.equal(stats.pC, undefined, 'the last line is dropped, as pyecoforest does');
  assert.equal(parseAnswer(loadFixture('status-1002')).temperatura_ext, '---.-');
  assert.deepEqual(parseAnswer(''), {});
  assert.deepEqual(parseAnswer('a=b=c\nx=1\n'), { x: '1' });
});

test('the reading of the recorded stove (pyecoforest test_get)', () => {
  const reading = readingOf({
    status: parseAnswer(loadFixture('status-1002')),
    stats: parseAnswer(loadFixture('stats-1020')),
    alarms: parseAnswer(loadFixture('alarms-1079')),
  });
  assert.deepEqual(reading, {
    serial: SERIAL,
    model: 'CC2014_v2',
    modelName: 'Cordoba Glass',
    firmware: '30Abr19_v2z',
    on: false,
    state: STATE.OFF,
    stateCode: 0,
    mode: MODE.POWER,
    power: 3,
    targetTemperature: 20.5,
    roomTemperature: 23.5,
    flueGasTemperature: 28.1,
    cpuTemperature: 32.3,
    ntcTemperature: 25,
    depression: 2,
    workingHours: 6826,
    ignitions: 1152,
    alarm: ALARM.NONE,
    alarmCode: null,
  });
});

test('states, modes and alarms, as pyecoforest maps them; unknown codes do not throw', () => {
  assert.equal(stateOf('0'), STATE.OFF);
  for (const code of ['1', '2', '3', '4', '10']) assert.equal(stateOf(code), STATE.STARTING);
  for (const code of ['5', '6']) assert.equal(stateOf(code), STATE.PRE_HEATING);
  assert.equal(stateOf('7'), STATE.ON);
  for (const code of ['8', '11', '-3']) assert.equal(stateOf(code), STATE.SHUTTING_DOWN);
  assert.equal(stateOf('-20'), STATE.STAND_BY);
  assert.equal(stateOf('-4'), STATE.ALARM);
  assert.equal(stateOf('9'), STATE.UNKNOWN);
  assert.equal(modeOf('1'), MODE.TEMPERATURE);
  assert.equal(modeOf('2'), MODE.EMERGENCY);
  assert.equal(modeOf('3'), MODE.UNKNOWN);
  assert.deepEqual(alarmOf('N'), { kind: ALARM.NONE, code: null });
  assert.deepEqual(alarmOf('A002'), { kind: ALARM.AIR_DEPRESSION, code: 'A002' });
  assert.deepEqual(alarmOf('A012'), { kind: ALARM.CPU_OVERHEATING, code: 'A012' });
  assert.deepEqual(alarmOf('A100'), { kind: ALARM.UNKNOWN, code: 'A100' });
});

test('the address: HTTPS and port 8000 by default, no credentials', () => {
  assert.equal(baseUrlOf('192.0.2.10').href, 'https://192.0.2.10:8000/');
  assert.equal(baseUrlOf(' https://192.0.2.10:8000/ ').href, 'https://192.0.2.10:8000/');
  assert.equal(baseUrlOf('192.0.2.10:443').href, 'https://192.0.2.10/');
  assert.equal(baseUrlOf('http://stove.lan:8080').href, 'http://stove.lan:8080/');
  assert.equal(baseUrlOf(''), null);
  assert.equal(baseUrlOf('http://user:pw@192.0.2.10'), null);
  assert.equal(baseUrlOf('192.0.2.10/?x=1'), null);
  assert.equal(baseUrlOf('not an address'), null);
});

test('the config is normalized: defaults, trimmed username, known values only', () => {
  const config = normalizeConfig({
    host: '192.0.2.10',
    username: ' 123 ',
    password: 'p',
    poll_interval: '5',
    language: 'it',
    allow_control: 'true',
  });
  assert.equal(config.username, '123');
  assert.equal(config.poll_interval, '30');
  assert.equal(config.language, 'fr');
  assert.equal(config.allow_control, true);
  assert.equal(normalizeConfig({}).allow_control, false);
});
