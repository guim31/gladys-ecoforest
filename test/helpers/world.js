// -----------------------------------------------------------------------------
// A test world: a fake Ecoforest module, the SDK's fake Gladys, and the very
// same wiring as index.js (src/app.js). The integration's own logs are silent
// unless LOG_LEVEL is set (LOG_LEVEL=debug npm test shows them).
// -----------------------------------------------------------------------------

import { createFakeGladys } from '@gladysassistant/integration-sdk/testing';
import { registerHandlers } from '../../src/app.js';
import { createClient } from '../../src/ecoforest/client.js';
import { PASSWORD, SERIAL, USERNAME, startFakeEcoforest } from './fakeEcoforest.js';

process.env.LOG_LEVEL ??= 'silent';

/**
 * @param {object} [options]
 * @param {object} [options.config] extra config values
 * @param {boolean} [options.create] add the discovered stove to Gladys
 * @param {boolean} [options.timers]
 * @param {object[]} [options.devices] devices already created in Gladys
 * @param {object} [options.tls] serve HTTPS with this certificate
 * @param {(stove: object) => void} [options.before] change the fake before connecting
 */
export async function createWorld({
  config = {},
  create = true,
  timers = false,
  devices = [],
  tls = null,
  before = () => {},
} = {}) {
  const stove = await startFakeEcoforest({ tls });
  await before(stove);
  const gladys = createFakeGladys({
    config: { host: stove.host, username: USERNAME, password: PASSWORD, ...config },
    devices,
  });
  const hub = registerHandlers(gladys, {
    client: createClient({ timeoutMs: 1000 }),
    timers,
    commandBudgetMs: 1000,
  });
  await gladys.connect();
  if (create) {
    for (const device of gladys.fake.discoveredDevices) {
      await gladys.fake.deviceCreated(device);
    }
  }
  return {
    gladys,
    hub,
    stove,
    fake: gladys.fake,
    deviceId: gladys.externalIds('stove', SERIAL).device,
    async stop() {
      hub.stop();
      await gladys.disconnect();
      await stove.close();
    },
  };
}

/** The last state Gladys received for a feature key. */
export function lastState(world, key) {
  return world.fake.lastState(world.gladys.externalIds('stove', SERIAL).feature(key));
}

/** Capture the log lines (console, as the SDK logger writes) at a level. */
export function captureLogs(t, level = 'info') {
  const previous = process.env.LOG_LEVEL;
  process.env.LOG_LEVEL = level;
  const lines = [];
  const record = (...args) => lines.push(args.map(String).join(' '));
  for (const method of ['log', 'error', 'warn', 'info', 'debug']) {
    t.mock.method(console, method, record);
  }
  t.after(() => {
    process.env.LOG_LEVEL = previous;
  });
  return lines;
}

/** Wait for a condition, without timers (tests may mock them). */
export async function waitFor(condition, what = 'condition', tries = 5000) {
  for (let i = 0; i < tries; i += 1) {
    if (await condition()) {
      return;
    }
    await new Promise((resolve) => setImmediate(resolve));
  }
  throw new Error(`timed out waiting for ${what}`);
}
