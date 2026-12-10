// -----------------------------------------------------------------------------
// End to end: a fake Ecoforest module (a real HTTP server answering the CGI
// with the answers pyecoforest published), the SDK's fake Gladys, and the
// wiring of index.js. What a user sees: device, states, commands, triggers,
// a stove that stops answering, the logs.
// -----------------------------------------------------------------------------

import { test } from 'node:test';
import assert from 'node:assert/strict';
import { FEATURE } from '../src/devices.js';
import { HEARTBEAT_MS, SCENE_TRIGGER } from '../src/hub.js';
import { PASSWORD, SERIAL, makeCertificate } from './helpers/fakeEcoforest.js';
import { captureLogs, createWorld, lastState, waitFor } from './helpers/world.js';

const featureOf = (device, key) => device.features.find((f) => f.external_id.endsWith(`:${key}`));
const ALLOW = { allow_control: true };

test('one device for the stove, keyed on its serial number, with its model', async (t) => {
  const world = await createWorld();
  t.after(() => world.stop());
  const [device] = world.fake.discoveredDevices;
  assert.equal(world.fake.discoveredDevices.length, 1);
  assert.equal(device.external_id, `ext:test-integration:stove:${SERIAL}`);
  assert.equal(device.name, 'Ecoforest Cordoba Glass');
  assert.deepEqual(device.params, [
    { name: 'SERIAL', value: SERIAL },
    { name: 'MODEL', value: 'CC2014_v2' },
    { name: 'FIRMWARE', value: '30Abr19_v2z' },
  ]);
  assert.equal(device.should_poll, true);
  assert.equal(device.poll_frequency, 30000);
  assert.equal(featureOf(device, FEATURE.STOVE).name, 'Poêle', 'French by default');
  assert.equal(featureOf(device, FEATURE.STOVE).read_only, false);
  assert.deepEqual(
    [featureOf(device, FEATURE.POWER_LEVEL).min, featureOf(device, FEATURE.POWER_LEVEL).max],
    [1, 9],
  );
  assert.equal(featureOf(device, FEATURE.ROOM_TEMPERATURE).read_only, true);
  assert.deepEqual(world.fake.connectionStatus, { connected: true });
  // The password is sent as Basic auth, never written in the device.
  assert.ok(!JSON.stringify(device).includes(PASSWORD));
});

test('a stove added to Gladys gets all its states at once, and the widget a nudge', async (t) => {
  const world = await createWorld({ create: false });
  t.after(() => world.stop());
  assert.equal(world.fake.states.length, 0, 'nothing sent for a device Gladys does not have');
  const refreshesBefore = world.fake.widgetRefreshes.length;
  await world.fake.deviceCreated(world.fake.discoveredDevices[0]);

  const s = (key) => lastState(world, key);
  assert.equal(s(FEATURE.STOVE), 0);
  assert.equal(s(FEATURE.POWER_LEVEL), 3);
  assert.equal(s(FEATURE.TARGET_TEMPERATURE), 20.5);
  assert.equal(s(FEATURE.ROOM_TEMPERATURE), 23.5);
  assert.equal(s(FEATURE.FLUE_GAS_TEMPERATURE), 28.1);
  assert.equal(s(FEATURE.NTC_TEMPERATURE), 25);
  assert.equal(s(FEATURE.CPU_TEMPERATURE), 32.3);
  assert.equal(s(FEATURE.STATE), 'Éteint');
  assert.equal(s(FEATURE.MODE), 'Puissance');
  assert.equal(s(FEATURE.ALARM), 'Aucune');
  assert.equal(s(FEATURE.DEPRESSION), 2, '"002" on the wire');
  assert.equal(s(FEATURE.WORKING_HOURS), 6826);
  assert.equal(s(FEATURE.IGNITIONS), 1152);
  assert.equal(s(FEATURE.ONLINE), 1);
  assert.ok(world.fake.widgetRefreshes.length > refreshesBefore);
});

test('the states refresh on the integration timer, without any onPoll from Gladys', async (t) => {
  t.mock.timers.enable({ apis: ['setTimeout', 'Date'], now: 1_000_000 });
  const world = await createWorld({ timers: true });
  t.after(() => world.stop());
  assert.equal(world.fake.wsMessages.filter((m) => m.type === 'poll').length, 0);

  world.stove.set('status', 'temperatura', '21.0');
  t.mock.timers.tick(30000);
  await waitFor(() => lastState(world, FEATURE.ROOM_TEMPERATURE) === 21, 'the new temperature');

  world.stove.set('status', 'temperatura', '19.5');
  t.mock.timers.tick(30000);
  await waitFor(() => lastState(world, FEATURE.ROOM_TEMPERATURE) === 19.5, 'the next period');
});

test("the core's onPoll is a fallback: skipped right after the timer, read when stale", async (t) => {
  let clock = 1_000_000;
  const world = await createWorld();
  t.after(() => world.stop());
  world.hub.now = () => clock;
  world.hub.polledAt = clock;
  const device = world.fake.discoveredDevices[0];
  const reads = () => world.stove.requests.filter((r) => r.idOperacion === '1002').length;

  const before = reads();
  clock += 10000;
  assert.equal((await world.fake.poll(device)).success, true);
  assert.equal(reads(), before, 'read 10 s ago: skipped');

  clock += 20000;
  await world.fake.poll(device);
  assert.equal(reads(), before + 1, 'read 30 s ago: read now');
});

test('only the changes are published, with a heartbeat', async (t) => {
  const world = await createWorld();
  t.after(() => world.stop());
  const count = world.fake.states.length;
  await world.hub.poll({ force: true });
  assert.equal(world.fake.states.length, count, 'nothing changed: nothing sent');
  world.stove.set('stats', 'Th', '145.2');
  await world.hub.poll({ force: true });
  assert.equal(world.fake.states.length, count + 1);
  assert.equal(lastState(world, FEATURE.FLUE_GAS_TEMPERATURE), 145.2);
  assert.ok(HEARTBEAT_MS <= 12 * 60 * 60 * 1000);
});

test('a stove that stops answering goes offline after two misses, and comes back', async (t) => {
  const world = await createWorld();
  t.after(() => world.stop());
  await world.stove.powerOff();
  await world.hub.cycle({ force: true });
  assert.equal(lastState(world, FEATURE.ONLINE), 1, 'one miss is forgiven');
  await world.hub.cycle({ force: true });
  assert.equal(lastState(world, FEATURE.ONLINE), 0);
  assert.equal(lastState(world, FEATURE.STATE), 'Injoignable');
  assert.equal(world.fake.connectionStatus.connected, false);
  assert.match(world.fake.connectionStatus.message.fr, /ne répond pas/);
  assert.equal(typeof world.fake.connectionStatus.message.de, 'string');

  await world.stove.powerOn();
  await world.hub.cycle({ force: true });
  assert.equal(lastState(world, FEATURE.ONLINE), 1);
  assert.equal(lastState(world, FEATURE.STATE), 'Éteint');
  assert.deepEqual(world.fake.connectionStatus, { connected: true });
});

test('a stove already in Gladys but off at startup is marked offline', async (t) => {
  const first = await createWorld();
  const device = { ...first.fake.discoveredDevices[0], name: 'Salon' };
  await first.stop();
  const world = await createWorld({
    devices: [device],
    create: false,
    before: (stove) => stove.powerOff(),
  });
  t.after(() => world.stop());
  assert.equal(lastState(world, FEATURE.ONLINE), 0);
  assert.equal(lastState(world, FEATURE.STATE), 'Injoignable');
  assert.equal(world.fake.connectionStatus.connected, false);
});

test('a wrong password: a clear status, never the password in it', async (t) => {
  const logs = captureLogs(t, 'debug');
  const world = await createWorld({ config: { password: 'wrong-pass' } });
  t.after(() => world.stop());
  assert.equal(world.fake.discoveredDevices.length, 0);
  assert.equal(world.fake.connectionStatus.connected, false);
  assert.match(world.fake.connectionStatus.message.en, /refused the login/);
  const ack = await world.fake.action('test_connection');
  assert.equal(ack.success, false);
  assert.match(ack.error.fr, /numéro de série/);
  assert.ok(!logs.some((line) => line.includes('wrong-pass')), 'password in the logs');
});

test('not configured, or an invalid address: the status says what to fill in', async (t) => {
  const world = await createWorld({ config: { host: '' } });
  t.after(() => world.stop());
  assert.equal(world.fake.connectionStatus.connected, false);
  assert.match(world.fake.connectionStatus.message.fr, /Saisissez/);
  await world.fake.configUpdated({
    host: 'http://user:pw@192.0.2.10',
    username: SERIAL,
    password: PASSWORD,
  });
  assert.match(world.fake.connectionStatus.message.en, /not valid/);
  const ack = await world.fake.action('test_connection');
  assert.equal(ack.success, false);
  assert.match(ack.error.es, /no es válida/);
});

test('"Test the connection": green with the model and serial, red when unreachable', async (t) => {
  const world = await createWorld();
  t.after(() => world.stop());
  const ok = await world.fake.action('test_connection');
  assert.equal(ok.success, true);
  assert.match(ok.data.message?.fr ?? ok.data.fr, /Cordoba Glass, numéro de série 000012345670000/);
  await world.stove.powerOff();
  const ko = await world.fake.action('test_connection');
  assert.equal(ko.success, false);
  assert.match(ko.error.fr, /ne répond pas/);
});

test('another web server at the address is not taken for a stove', async (t) => {
  const world = await createWorld({
    before: (stove) => {
      stove.notEcoforest = true;
    },
  });
  t.after(() => world.stop());
  assert.equal(world.fake.discoveredDevices.length, 0);
  assert.match(world.fake.connectionStatus.message.en, /not an Ecoforest stove/);
});

test('commands are refused while "Allow commands" is off', async (t) => {
  const world = await createWorld();
  t.after(() => world.stop());
  const device = world.fake.discoveredDevices[0];
  const ack = await world.fake.setValue(device, featureOf(device, FEATURE.STOVE), 1);
  assert.equal(ack.success, false);
  assert.match(ack.error.fr, /Autoriser les commandes/);
  assert.equal(world.stove.requests.filter((r) => r.idOperacion === '1013').length, 0);
});

test('on/off, power level and target temperature from the device features', async (t) => {
  const logs = captureLogs(t, 'info');
  const world = await createWorld({ config: ALLOW });
  t.after(() => world.stop());
  const device = world.fake.discoveredDevices[0];

  const on = await world.fake.setValue(device, featureOf(device, FEATURE.STOVE), 1);
  assert.equal(on.success, true);
  assert.deepEqual(world.stove.requests.at(-4), { idOperacion: '1013', on_off: '1' });
  assert.equal(lastState(world, FEATURE.STOVE), 1, 'read back after the command');
  assert.equal(lastState(world, FEATURE.STATE), 'Allumage');

  const power = await world.fake.setValue(device, featureOf(device, FEATURE.POWER_LEVEL), 5);
  assert.equal(power.success, true);
  assert.ok(world.stove.requests.some((r) => r.idOperacion === '1004' && r.potencia === '5'));
  assert.equal(lastState(world, FEATURE.POWER_LEVEL), 5);

  const temp = await world.fake.setValue(device, featureOf(device, FEATURE.TARGET_TEMPERATURE), 22);
  assert.equal(temp.success, true);
  assert.ok(
    world.stove.requests.some((r) => r.idOperacion === '1019' && r.temperatura === '22.0'),
    'sent with one decimal, as pyecoforest sends a float',
  );
  assert.equal(lastState(world, FEATURE.TARGET_TEMPERATURE), 22);

  const off = await world.fake.setValue(device, featureOf(device, FEATURE.STOVE), 0);
  assert.equal(off.success, true);
  assert.equal(lastState(world, FEATURE.STATE), 'Extinction');

  // One info line per user action.
  assert.equal(logs.filter((l) => /turned on|turned off|set to/.test(l)).length, 4);
});

test('out of range values and refused commands fail in red', async (t) => {
  const world = await createWorld({ config: ALLOW });
  t.after(() => world.stop());
  const device = world.fake.discoveredDevices[0];
  const level = await world.fake.setValue(device, featureOf(device, FEATURE.POWER_LEVEL), 12);
  assert.equal(level.success, false);
  assert.match(level.error.fr, /de 1 à 9/);
  const temp = await world.fake.setValue(device, featureOf(device, FEATURE.TARGET_TEMPERATURE), 50);
  assert.equal(temp.success, false);
  assert.match(temp.error.de, /5 bis 35/);
  const readOnly = await world.fake.setValue(device, featureOf(device, FEATURE.ALARM), 1);
  assert.equal(readOnly.success, false);

  world.stove.refuseCommands = true;
  const refused = await world.fake.setValue(device, featureOf(device, FEATURE.POWER_LEVEL), 4);
  assert.equal(refused.success, false);
  assert.match(refused.error.fr, /a refusé la commande/);
  assert.equal(lastState(world, FEATURE.POWER_LEVEL), 3);
});

test('scene action stove_command: power level then on, off whatever the level', async (t) => {
  const world = await createWorld({ config: ALLOW });
  t.after(() => world.stop());
  const ok = await world.fake.sceneAction('stove_command', {
    stove: world.deviceId,
    command: 'turn_on',
    power_level: 4,
  });
  assert.equal(ok.success, true);
  const ops = world.stove.requests.map((r) => r.idOperacion);
  assert.ok(ops.lastIndexOf('1004') < ops.lastIndexOf('1013'), 'power level first');
  assert.equal(lastState(world, FEATURE.POWER_LEVEL), 4);
  assert.equal(lastState(world, FEATURE.STOVE), 1);

  const bad = await world.fake.sceneAction('stove_command', {
    stove: world.deviceId,
    command: 'turn_on',
    power_level: 0,
  });
  assert.equal(bad.success, false);
  assert.match(bad.error.fr, /niveau de puissance/);

  // A turn-off never depends on the power level (an "alarm → off" scene).
  const off = await world.fake.sceneAction('stove_command', {
    stove: world.deviceId,
    command: 'turn_off',
    power_level: 0,
  });
  assert.equal(off.success, true);
  assert.equal(lastState(world, FEATURE.STOVE), 0);

  await world.stove.powerOff();
  await world.hub.cycle({ force: true });
  await world.hub.cycle({ force: true });
  const offline = await world.fake.sceneAction('stove_command', {
    stove: world.deviceId,
    command: 'turn_off',
  });
  assert.equal(offline.success, false);
  assert.match(offline.error.en, /does not answer/);
});

test('scene action without "Allow commands", or for an unknown stove: red', async (t) => {
  const world = await createWorld();
  t.after(() => world.stop());
  const off = await world.fake.sceneAction('stove_command', {
    stove: world.deviceId,
    command: 'turn_on',
  });
  assert.equal(off.success, false);
  assert.match(off.error.es, /Permitir órdenes/);
  await world.fake.configUpdated({ ...world.gladys.config, allow_control: true });
  const unknown = await world.fake.sceneAction('stove_command', {
    stove: 'ext:other:stove:1',
    command: 'turn_on',
  });
  assert.equal(unknown.success, false);
  assert.match(unknown.error.fr, /inconnu/);
});

test('scene triggers: an alarm, and the state changes, never at startup', async (t) => {
  const world = await createWorld({ config: { language: 'en' } });
  t.after(() => world.stop());
  assert.equal(world.fake.sceneEvents.length, 0, 'nothing at startup');

  world.stove.setState('5');
  await world.hub.poll({ force: true });
  world.stove.setState('7');
  await world.hub.poll({ force: true });
  world.stove.setState('-4');
  world.stove.alarm('A099');
  await world.hub.poll({ force: true });
  await world.hub.poll({ force: true });

  const events = world.fake.sceneEvents;
  assert.deepEqual(
    events.filter((e) => e.key === SCENE_TRIGGER.STATE_CHANGED).map((e) => e.data.state),
    ['pre_heating', 'on', 'alarm'],
  );
  const alarms = events.filter((e) => e.key === SCENE_TRIGGER.ALARM_RAISED);
  assert.equal(alarms.length, 1, 'one event per alarm, not per read');
  assert.deepEqual(alarms[0].data, {
    device: world.deviceId,
    alarm: 'pellets',
    stove: 'Ecoforest Cordoba Glass',
    alarm_label: 'Out of pellets (A099)',
    alarm_code: 'A099',
  });
  assert.equal(lastState(world, FEATURE.ALARM), 'Out of pellets (A099)');
  assert.equal(lastState(world, FEATURE.STATE), 'Alarm');
});

test('a normal refresh cycle writes nothing at the info level', async (t) => {
  const world = await createWorld();
  t.after(() => world.stop());
  const logs = captureLogs(t, 'info');
  world.stove.set('status', 'temperatura', '22.5');
  await world.hub.cycle({ force: true });
  await world.hub.cycle({ force: true });
  assert.deepEqual(logs, []);
});

test('a repeated failure is logged once, and once again on recovery', async (t) => {
  const world = await createWorld();
  t.after(() => world.stop());
  const logs = captureLogs(t, 'info');
  await world.stove.powerOff();
  for (let i = 0; i < 4; i += 1) {
    await world.hub.cycle({ force: true });
  }
  assert.equal(logs.length, 1, logs.join('\n'));
  await world.stove.powerOn();
  await world.hub.cycle({ force: true });
  assert.equal(logs.length, 2);
  assert.match(logs[1], /answers again/);
});

test('HTTPS with a self-signed certificate, as the real module serves', async (t) => {
  const tls = makeCertificate();
  if (!tls) {
    t.skip('openssl is not available');
    return;
  }
  const world = await createWorld({ tls });
  t.after(() => world.stop());
  assert.match(world.stove.host, /^https:/);
  assert.equal(world.fake.discoveredDevices.length, 1);
  assert.equal(lastState(world, FEATURE.ROOM_TEMPERATURE), 23.5);
});

test('a module that does not answer in time is unreachable, within the deadline', async (t) => {
  const world = await createWorld();
  t.after(() => world.stop());
  world.stove.delayMs = 3000;
  const started = performance.now();
  await world.hub.cycle({ force: true });
  await world.hub.cycle({ force: true });
  assert.ok(performance.now() - started < 2900, 'two reads with a 1 s deadline each');
  assert.equal(lastState(world, FEATURE.ONLINE), 0);
  world.stove.delayMs = 0;
});

test('one exchange with the module at a time: refresh, test, commands never overlap', async (t) => {
  const world = await createWorld({ config: ALLOW });
  t.after(() => world.stop());
  const device = world.fake.discoveredDevices[0];
  // Count the requests the fake module serves at the same time.
  world.stove.delayMs = 30;
  let serving = 0;
  let maxServing = 0;
  const handle = world.stove.handle;
  world.stove.handle = (...args) => {
    serving += 1;
    maxServing = Math.max(maxServing, serving);
    setTimeout(() => {
      serving -= 1;
    }, 25);
    return handle(...args);
  };
  const results = await Promise.all([
    world.fake.setValue(device, featureOf(device, FEATURE.POWER_LEVEL), 6),
    world.hub.cycle({ force: true }),
    world.fake.action('test_connection'),
    world.fake.widgetAction('ecoforest', 'turn_on', {}, { settings: { device: world.deviceId } }),
  ]);
  assert.equal(results[0].success, true);
  assert.equal(results[2].success, true);
  assert.equal(results[3].success, true);
  assert.equal(maxServing, 1, 'the module served one request at a time');
  world.stove.delayMs = 0;
});

test('a command that cannot get the module in time is not sent ("busy"), in red', async (t) => {
  const world = await createWorld({ config: ALLOW });
  t.after(() => world.stop());
  const device = world.fake.discoveredDevices[0];
  world.stove.delayMs = 700; // a read is three exchanges: 2.1 s
  const reading = world.hub.cycle({ force: true });
  await new Promise((resolve) => setTimeout(resolve, 50));
  const ack = await world.fake.setValue(device, featureOf(device, FEATURE.STOVE), 1);
  assert.equal(ack.success, false);
  assert.match(ack.error.fr, /occupé/);
  await reading;
  assert.equal(world.stove.requests.filter((r) => r.idOperacion === '1013').length, 0);
  world.stove.delayMs = 0;
});

test('a command the module does not confirm in time says it may still apply', async (t) => {
  const world = await createWorld({ config: ALLOW });
  t.after(() => world.stop());
  const device = world.fake.discoveredDevices[0];
  world.stove.delayMs = 1500;
  const ack = await world.fake.setValue(device, featureOf(device, FEATURE.STOVE), 1);
  assert.equal(ack.success, false);
  assert.match(ack.error.en, /did not confirm the command in time/);
  world.stove.delayMs = 0;
});
