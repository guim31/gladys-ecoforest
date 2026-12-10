// -----------------------------------------------------------------------------
// Ecoforest local client: the Wi-Fi module's CGI, as pyecoforest calls it.
//
//   POST https://<host>:8000/recepcion_datos_4.cgi
//   Authorization: Basic <serial number>:<password>
//   body (form): idOperacion=<code>[&<parameter>=<value>]
//
// The answer is text, one "key=value" per line; the last line is dropped and
// the spaces of the keys removed (the firmware pads some of them). The module
// serves a self-signed certificate, often with old TLS settings: it is
// accepted as is, as pyecoforest does (no CA can vouch for it on a LAN).
//
// Every failure becomes an EcoforestError whose `kind` the rest of the code
// turns into a message in the user's language. The password never appears in
// a message.
// -----------------------------------------------------------------------------

import http from 'node:http';
import https from 'node:https';
import { OP } from './model.js';

export const CGI_PATH = '/recepcion_datos_4.cgi';
export const DEFAULT_PORT = 8000;

export const ERROR_KINDS = {
  UNREACHABLE: 'unreachable',
  AUTH: 'auth',
  HTTP: 'http',
  NOT_ECOFOREST: 'not_ecoforest',
  REJECTED: 'rejected',
  BUSY: 'busy',
};

export class EcoforestError extends Error {
  constructor(kind, message, details = {}) {
    super(message);
    this.name = 'EcoforestError';
    this.kind = kind;
    Object.assign(this, details);
  }
}

/**
 * Parse an answer like pyecoforest's `_parse`.
 * @param {string} text
 * @returns {Record<string, string>}
 */
export function parseAnswer(text) {
  const reply = {};
  const lines = String(text ?? '')
    .replace(/\r/g, '')
    .split('\n');
  for (const line of lines.slice(0, -1)) {
    const pair = line.split('=');
    if (pair.length === 2) {
      reply[pair[0].replaceAll(' ', '')] = pair[1];
    }
  }
  return reply;
}

/**
 * The base URL of a module from what the user typed: "192.0.2.10",
 * "192.0.2.10:8000", "https://192.0.2.10:8000/". Scheme https and port 8000
 * by default. Returns null when it is not an address.
 * @param {string} raw
 * @returns {URL|null}
 */
export function baseUrlOf(raw) {
  let text = String(raw ?? '').trim();
  if (text === '') {
    return null;
  }
  if (!/^https?:\/\//i.test(text)) {
    text = `https://${text}`;
  }
  let url;
  try {
    url = new URL(text);
  } catch {
    return null;
  }
  if (url.username || url.password || url.search || url.hash) {
    return null;
  }
  if (!/^[A-Za-z0-9.\-[\]:]+$/.test(url.hostname)) {
    return null;
  }
  // An explicit port stays, even the scheme's default (URL drops ":443").
  const authority = text.replace(/^https?:\/\//i, '').split('/')[0];
  const explicitPort =
    /\]:\d+$/.test(authority) || (!authority.includes('[') && /:\d+$/.test(authority));
  if (url.port === '' && !explicitPort) {
    url.port = String(DEFAULT_PORT);
  }
  url.pathname = '/';
  return url;
}

/**
 * @param {object} [options]
 * @param {number} [options.timeoutMs] whole read request; pyecoforest waits up to 60 s
 * @param {number} [options.commandTimeoutMs] default deadline of a command request
 * @param {object} [options.tls] extra TLS options (tests: a CA)
 */
export function createClient({ timeoutMs = 30000, commandTimeoutMs = 10000, tls = {} } = {}) {
  /**
   * One POST to the CGI.
   * @param {{ url: URL, username: string, password: string }} target
   * @param {Record<string, string|number>} form
   * @param {number} [timeout]
   * @returns {Promise<Record<string, string>>}
   */
  function post(target, form, timeout = timeoutMs) {
    const { url, username, password } = target;
    const where = url.host;
    const body = new URLSearchParams(
      Object.entries(form).map(([key, value]) => [key, String(value)]),
    ).toString();
    const secure = url.protocol === 'https:';
    const transport = secure ? https : http;
    const options = {
      method: 'POST',
      hostname: url.hostname.replace(/^\[|\]$/g, ''),
      port: Number(url.port) || (secure ? 443 : 80),
      path: CGI_PATH,
      headers: {
        'content-type': 'application/x-www-form-urlencoded',
        'content-length': Buffer.byteLength(body),
        authorization: `Basic ${Buffer.from(`${username}:${password}`).toString('base64')}`,
        connection: 'close',
      },
      agent: false,
      ...(secure
        ? {
            // Self-signed certificate, embedded TLS stack (see the header).
            rejectUnauthorized: false,
            minVersion: 'TLSv1',
            ciphers: 'DEFAULT:@SECLEVEL=0',
            ...tls,
          }
        : {}),
    };
    return new Promise((resolve, reject) => {
      let settled = false;
      let deadline = null;
      const fail = (err) => {
        if (!settled) {
          settled = true;
          clearTimeout(deadline);
          reject(err);
        }
      };
      const request = transport.request(options, (response) => {
        const chunks = [];
        let size = 0;
        response.on('data', (chunk) => {
          size += chunk.length;
          if (size > 64 * 1024) {
            request.destroy();
            fail(new EcoforestError(ERROR_KINDS.NOT_ECOFOREST, `${where}: answer too large`));
            return;
          }
          chunks.push(chunk);
        });
        response.on('error', (err) =>
          fail(new EcoforestError(ERROR_KINDS.UNREACHABLE, `${where} unreachable (${err.code})`)),
        );
        response.on('end', () => {
          if (settled) {
            return;
          }
          const status = response.statusCode;
          if (status === 401 || status === 403) {
            fail(new EcoforestError(ERROR_KINDS.AUTH, `${where}: HTTP ${status}`, { status }));
            return;
          }
          if (status !== 200) {
            fail(new EcoforestError(ERROR_KINDS.HTTP, `${where}: HTTP ${status}`, { status }));
            return;
          }
          settled = true;
          clearTimeout(deadline);
          resolve(parseAnswer(Buffer.concat(chunks).toString('latin1')));
        });
      });
      // A deadline for the whole request: request.setTimeout() only starts
      // once the socket is connected, and a host that drops the SYN never
      // connects (found in the Docker test against 192.0.2.1).
      deadline = setTimeout(() => {
        fail(new EcoforestError(ERROR_KINDS.UNREACHABLE, `${where} unreachable (timeout)`));
        request.destroy();
      }, timeout);
      deadline.unref?.();
      request.on('error', (err) => {
        const reason = err.code ?? err.name;
        fail(new EcoforestError(ERROR_KINDS.UNREACHABLE, `${where} unreachable (${reason})`));
      });
      request.end(body);
    });
  }

  // The module's web server (thttpd) is single-threaded: one exchange at a
  // time, whoever asks (refresh, onPoll, "Test the connection", commands).
  let queue = Promise.resolve();

  /**
   * Run `fn` alone. `maxWaitMs` bounds the wait for the exchange in progress:
   * past it, a BUSY error, and `fn` never runs (a command sent too late would
   * be obeyed after Gladys showed it failed).
   */
  function exclusive(fn, maxWaitMs = Infinity) {
    const previous = queue;
    let release;
    const mine = new Promise((resolve) => {
      release = resolve;
    });
    queue = previous.then(() => mine);
    let timer = null;
    let gaveUp = false;
    const waited = Number.isFinite(maxWaitMs)
      ? Promise.race([
          previous,
          new Promise((resolve) => {
            timer = setTimeout(() => {
              gaveUp = true;
              resolve();
            }, maxWaitMs);
            timer.unref?.();
          }),
        ])
      : previous;
    return waited.then(async () => {
      clearTimeout(timer);
      if (gaveUp) {
        // Keep the queue order: release once the exchange in progress ends.
        previous.then(release);
        throw new EcoforestError(ERROR_KINDS.BUSY, 'the module is busy');
      }
      try {
        return await fn();
      } finally {
        release();
      }
    });
  }

  /** A command: refused when the module answers an error_*=<non zero>. */
  async function command(target, form, limits = {}) {
    // `limits.timeout` is read once the module is free: it may shrink with the wait.
    const answer = await exclusive(
      () => post(target, form, limits.timeout ?? commandTimeoutMs),
      limits.maxWaitMs ?? Infinity,
    );
    const refused = Object.entries(answer).filter(
      ([key, value]) => key.startsWith('error_') && value.trim() !== '0',
    );
    if (refused.length > 0) {
      const detail = refused.map(([key, value]) => `${key}=${value.trim()}`).join(', ');
      throw new EcoforestError(
        ERROR_KINDS.REJECTED,
        `${target.url.host} refused ${form.idOperacion} (${detail})`,
      );
    }
    return answer;
  }

  return {
    post,

    /** The three reads of a stove (status, stats, alarms), one exchange at a time. */
    read(target) {
      return exclusive(async () => {
        const status = await post(target, { idOperacion: OP.STATUS });
        const stats = await post(target, { idOperacion: OP.STATS });
        if (!('Ns' in stats) || !('estado' in status)) {
          throw new EcoforestError(
            ERROR_KINDS.NOT_ECOFOREST,
            `${target.url.host}: not an Ecoforest answer`,
          );
        }
        const alarms = await post(target, { idOperacion: OP.ALARMS });
        return { status, stats, alarms };
      });
    },

    /**
     * @param {boolean} on
     * @param {{ maxWaitMs?: number, timeout?: number }} [limits] of the command
     */
    turn(target, on, limits) {
      return command(target, { idOperacion: OP.SET_STATE, on_off: on ? 1 : 0 }, limits);
    },

    /** @param {number} level 1 to 9 */
    setPower(target, level, limits) {
      return command(target, { idOperacion: OP.SET_POWER, potencia: level }, limits);
    },

    /** @param {number} celsius sent with one decimal, as pyecoforest sends a float */
    setTemperature(target, celsius, limits) {
      return command(
        target,
        { idOperacion: OP.SET_TEMPERATURE, temperatura: Number(celsius).toFixed(1) },
        limits,
      );
    },
  };
}
