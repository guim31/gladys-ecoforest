// -----------------------------------------------------------------------------
// A fake Ecoforest Wi-Fi module, for end-to-end tests: a real HTTP (or HTTPS,
// self-signed) server on 127.0.0.1 answering POST /recepcion_datos_4.cgi the
// way the stove does, from the raw answers published by pyecoforest
// (test/fixtures/ecoforest). Basic authentication, form body, text answers.
//
// Commands change the state like a stove would: 1013 on_off, 1004 potencia,
// 1019 temperatura. `alarm(code)`, `setState(code)` and `powerOff()` play the
// rest.
// -----------------------------------------------------------------------------

import { execFileSync } from 'node:child_process';
import { mkdtempSync, readFileSync, rmSync } from 'node:fs';
import { createServer as createHttpServer } from 'node:http';
import { createServer as createHttpsServer } from 'node:https';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

export const SERIAL = '000012345670000';
export const USERNAME = SERIAL;
export const PASSWORD = 'pass1234';

export function loadFixture(name) {
  return readFileSync(new URL(`../fixtures/ecoforest/${name}.txt`, import.meta.url), 'latin1');
}

/** A self-signed certificate made for the test run (openssl), or null. */
export function makeCertificate() {
  const dir = mkdtempSync(join(tmpdir(), 'fake-ecoforest-'));
  try {
    execFileSync(
      'openssl',
      [
        'req',
        '-x509',
        '-newkey',
        'rsa:2048',
        '-nodes',
        '-days',
        '2',
        '-subj',
        '/CN=fake-ecoforest.test',
        '-keyout',
        join(dir, 'key.pem'),
        '-out',
        join(dir, 'cert.pem'),
      ],
      { stdio: 'ignore' },
    );
    return {
      key: readFileSync(join(dir, 'key.pem')),
      cert: readFileSync(join(dir, 'cert.pem')),
    };
  } catch {
    return null;
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
}

/** Replace "key=value" in a raw answer (keys may be padded with spaces). */
function setValue(text, key, value) {
  const pattern = new RegExp(`^(\\s*${key}=)[^\\n]*`, 'm');
  return text.replace(pattern, `$1${value}`);
}

/**
 * @param {object} [options]
 * @param {{ key: Buffer, cert: Buffer }|null} [options.tls] serve HTTPS
 */
export async function startFakeEcoforest({ tls = null } = {}) {
  const device = {
    status: loadFixture('status-1002'),
    stats: loadFixture('stats-1020'),
    alarms: loadFixture('alarms-1079'),
    requests: [],
    /** Answer error_set_*=1 to every command. */
    refuseCommands: false,
    /** Answer an HTML page (another web server at this address). */
    notEcoforest: false,
    /** Delay every answer (ms). */
    delayMs: 0,
    set(part, key, value) {
      device[part] = setValue(device[part], key, value);
    },
    setState(code) {
      device.set('status', 'estado', code);
    },
    alarm(code) {
      device.set('alarms', 'get_alarmas', code);
    },
    handle(form, authorization) {
      const expected = `Basic ${Buffer.from(`${USERNAME}:${PASSWORD}`).toString('base64')}`;
      if (authorization !== expected) {
        return { status: 401, body: '401 Unauthorized\n' };
      }
      if (device.notEcoforest) {
        return { status: 200, body: '<html>router</html>\n' };
      }
      const op = Number(form.get('idOperacion'));
      device.requests.push(Object.fromEntries(form));
      switch (op) {
        case 1002:
          return { status: 200, body: device.status };
        case 1020:
          return { status: 200, body: device.stats };
        case 1079:
          return { status: 200, body: device.alarms };
        case 1013: {
          if (device.refuseCommands) {
            return { status: 200, body: 'error_set_on_off=1\n0' };
          }
          const on = form.get('on_off') === '1';
          device.set('status', 'on_off', on ? '1' : '0');
          device.setState(on ? '1' : '8');
          // The firmware answers nothing to this one (fixture).
          return { status: 200, body: loadFixture('set-state-1013') };
        }
        case 1004:
          if (device.refuseCommands) {
            return { status: 200, body: 'error_set_potencia=1\n0' };
          }
          device.set('status', 'consigna_potencia', form.get('potencia'));
          return { status: 200, body: loadFixture('set-power-1004') };
        case 1019:
          if (device.refuseCommands) {
            return { status: 200, body: 'error_set_temperatura_consigna=1\n0' };
          }
          device.set('status', 'consigna_temperatura', form.get('temperatura'));
          return { status: 200, body: loadFixture('set-temperature-1019') };
        default:
          return { status: 200, body: 'error=1\n0' };
      }
    },
  };

  let port = 0;
  let server = null;

  async function listen() {
    const onRequest = (req, res) => {
      let body = '';
      req.on('data', (chunk) => {
        body += chunk;
      });
      req.on('end', () => {
        const answer = () => {
          if (req.method !== 'POST' || req.url !== '/recepcion_datos_4.cgi') {
            res.writeHead(404, { connection: 'close' });
            res.end('Not found');
            return;
          }
          const { status, body: text } = device.handle(
            new URLSearchParams(body),
            req.headers.authorization,
          );
          res.writeHead(status, { 'content-type': 'text/html', connection: 'close' });
          res.end(text);
        };
        if (device.delayMs > 0) {
          setTimeout(answer, device.delayMs);
        } else {
          answer();
        }
      });
    };
    server = tls ? createHttpsServer(tls, onRequest) : createHttpServer(onRequest);
    await new Promise((resolve) => server.listen(port, '127.0.0.1', resolve));
    port = server.address().port;
  }

  await listen();

  return Object.assign(device, {
    get host() {
      return `${tls ? 'https' : 'http'}://127.0.0.1:${port}`;
    },
    /** Power cut: the address stops answering (connection refused). */
    async powerOff() {
      const closed = new Promise((resolve) => server.close(resolve));
      server.closeAllConnections();
      await closed;
    },
    async powerOn() {
      await listen();
    },
    async close() {
      if (server.listening) {
        await device.powerOff();
      }
    },
  });
}
