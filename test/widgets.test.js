// -----------------------------------------------------------------------------
// The "ecoforest" dashboard widget: valid content within the core's budget,
// tiles bound to features that exist, buttons only when allowed, actions
// green on success and red on failure.
// -----------------------------------------------------------------------------

import { test } from 'node:test';
import assert from 'node:assert/strict';
import { validateWidgetContent } from '@gladysassistant/integration-sdk';
import { WIDGET_ACTION, WIDGET_KEY, boundFeatureIds } from '../src/widgets.js';
import { createWorld, lastState } from './helpers/world.js';
import { FEATURE } from '../src/devices.js';

const ALLOW = { allow_control: true };

async function content(world, { language = 'en', hide } = {}) {
  const settings = { device: world.deviceId, ...(hide ? { hide } : {}) };
  const ack = await world.fake.widgetGet(WIDGET_KEY, { settings, language });
  assert.equal(ack.success, true);
  return ack.data.content;
}

function checkBudget(world, c) {
  validateWidgetContent(c);
  assert.ok(c.components.length <= 8, `${c.components.length} components`);
  assert.ok(c.components.filter((x) => x.type === 'text').length <= 2);
  const known = new Set(world.fake.discoveredDevices[0].features.map((f) => f.external_id));
  for (const id of boundFeatureIds(c)) {
    assert.ok(known.has(id), `${id} is not a feature of the device`);
  }
  const keys = c.components.filter((x) => x.action).map((x) => x.action.key);
  assert.equal(new Set(keys).size, keys.length, 'action keys are unique');
}

test('power mode: tiles, status, on/off and a power level form, within budget', async (t) => {
  const world = await createWorld({ config: ALLOW });
  t.after(() => world.stop());
  const c = await content(world, { language: 'fr' });
  checkBudget(world, c);
  assert.equal(c.components.length, 7);
  assert.ok(boundFeatureIds(c).some((id) => id.endsWith(':power_level')));
  const status = c.components.find((x) => x.type === 'status');
  assert.deepEqual(
    status.items.map((i) => i.value),
    ['Éteint', 'Puissance'],
  );
  const buttons = c.components.filter((x) => x.type === 'button');
  assert.deepEqual(
    buttons.map((b) => b.action.key),
    [WIDGET_ACTION.TURN_ON, WIDGET_ACTION.TURN_OFF, WIDGET_ACTION.SET_POWER],
  );
  assert.equal(buttons[1].icon, 'check-circle', 'off: marked by the icon');
  assert.equal(buttons[0].action.confirm, true, 'lighting the stove asks first');
  assert.equal(buttons[1].action.confirm, true);
  assert.ok(buttons.every((b) => b.style === 'secondary'));
  assert.deepEqual(buttons[2].action.fields[0].label.de, 'Leistungsstufe (1 bis 9)');
});

test('temperature mode with an alarm: the target tile and form, the alarm in red', async (t) => {
  const world = await createWorld({
    config: ALLOW,
    before: (stove) => {
      stove.set('status', 'modo_operacion', '1');
      stove.alarm('A001');
    },
  });
  t.after(() => world.stop());
  const c = await content(world);
  checkBudget(world, c);
  assert.ok(boundFeatureIds(c).some((id) => id.endsWith(':target_temperature')));
  const status = c.components.find((x) => x.type === 'status');
  assert.equal(status.items[2].value, 'Air depression (A001)');
  assert.equal(c.components.at(-1).action.key, WIDGET_ACTION.SET_TEMPERATURE);
  assert.equal(c.components.at(-1).action.fields[0].default, 21);
});

test('no buttons while commands are off, or when the widget setting hides them', async (t) => {
  const world = await createWorld();
  t.after(() => world.stop());
  let c = await content(world);
  assert.equal(c.components.filter((x) => x.type === 'button').length, 0);
  await world.fake.configUpdated({ ...world.gladys.config, allow_control: true });
  c = await content(world, { hide: ['on_off_buttons', 'status'] });
  assert.deepEqual(
    c.components.filter((x) => x.action).map((x) => x.action.key),
    [WIDGET_ACTION.SET_POWER],
  );
  assert.equal(c.components.filter((x) => x.type === 'status').length, 0);
  c = await content(world, { hide: ['setpoint_button'] });
  assert.equal(c.components.filter((x) => x.type === 'button').length, 2);
});

test('an unreachable stove shows as such', async (t) => {
  const world = await createWorld({ config: ALLOW });
  t.after(() => world.stop());
  await world.stove.powerOff();
  await world.hub.cycle({ force: true });
  await world.hub.cycle({ force: true });
  const c = await content(world, { language: 'es' });
  checkBudget(world, c);
  assert.equal(c.components.at(-1).items[0].value, 'Inaccesible');
  assert.equal(c.components.filter((x) => x.type === 'button').length, 0);
});

test('widget actions: green on success, red with a message on failure', async (t) => {
  const world = await createWorld({ config: ALLOW });
  t.after(() => world.stop());
  const settings = { device: world.deviceId };
  const act = (key, values) => world.fake.widgetAction(WIDGET_KEY, key, {}, { settings, values });

  const on = await act(WIDGET_ACTION.TURN_ON);
  assert.equal(on.success, true);
  assert.equal(lastState(world, FEATURE.STOVE), 1);
  const power = await act(WIDGET_ACTION.SET_POWER, { level: 6 });
  assert.equal(power.success, true);
  assert.equal(lastState(world, FEATURE.POWER_LEVEL), 6);
  const temp = await act(WIDGET_ACTION.SET_TEMPERATURE, { celsius: 23 });
  assert.equal(temp.success, true);
  assert.equal(lastState(world, FEATURE.TARGET_TEMPERATURE), 23);

  const missing = await act(WIDGET_ACTION.SET_POWER);
  assert.equal(missing.success, false);
  assert.match(missing.error.fr, /5\.2\.0/);
  const tooHigh = await act(WIDGET_ACTION.SET_POWER, { level: 10 });
  assert.equal(tooHigh.success, false);
  const unknown = await act('explode');
  assert.equal(unknown.success, false);
  assert.match(unknown.error.en, /Unknown command/);
});

test('without a device, or an unknown one, the widget says what to do', async (t) => {
  const world = await createWorld();
  t.after(() => world.stop());
  const empty = await world.fake.widgetGet(WIDGET_KEY, { settings: {}, language: 'de' });
  assert.match(empty.data.content.components[0].text, /Widget-Einstellungen/);
  const unknown = await world.fake.widgetGet(WIDGET_KEY, {
    settings: { device: 'ext:other:stove:1' },
    language: 'fr',
  });
  assert.match(unknown.data.content.components[0].text, /inconnu/);
});
