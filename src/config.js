// -----------------------------------------------------------------------------
// Integration configuration.
//
// Filled in by the user in Gladys, from the `config_schema` of
// `gladys-assistant-integration.json`. The defaults below MUST match the
// manifest `default` values (test/manifest.test.js checks it).
// -----------------------------------------------------------------------------

import { baseUrlOf } from './ecoforest/client.js';

export const LANGUAGES = ['en', 'fr', 'de', 'es'];

/** Refresh intervals offered by the form, in seconds (manifest select values). */
export const POLL_INTERVALS = ['10', '15', '30', '60'];

export const DEFAULT_CONFIG = {
  // Address of the stove's Wi-Fi module on the local network.
  host: '',
  // The serial number of the stove, and the first 8 characters of the Wi-Fi
  // password printed on its label (what the Ecoforest Home app asks).
  username: '',
  password: '',
  poll_interval: '30',
  // Off by default: a command (or a scene) lights or stops a pellet stove.
  allow_control: false,
  language: 'fr',
};

const asBoolean = (value) => value === true || value === 'true' || value === 1 || value === '1';

/**
 * Merge the user config with the defaults and derive what the code uses.
 * @param {Record<string, unknown>} raw config returned by the SDK
 */
export function normalizeConfig(raw = {}) {
  const merged = { ...DEFAULT_CONFIG, ...(raw ?? {}) };
  const hostText = String(merged.host ?? '').trim();
  const url = baseUrlOf(hostText);
  return {
    hostText,
    url,
    username: String(merged.username ?? '').trim(),
    password: String(merged.password ?? ''),
    poll_interval: POLL_INTERVALS.includes(String(merged.poll_interval))
      ? String(merged.poll_interval)
      : DEFAULT_CONFIG.poll_interval,
    allow_control: asBoolean(merged.allow_control),
    language: LANGUAGES.includes(merged.language) ? merged.language : DEFAULT_CONFIG.language,
  };
}

/** The refresh interval, in milliseconds. */
export function pollIntervalMs(config) {
  return Number(config.poll_interval) * 1000;
}

/** What is missing before the stove can be read: [] when nothing. */
export function missingSettings(config) {
  const missing = [];
  if (!config.url) {
    missing.push('host');
  }
  if (config.username === '') {
    missing.push('username');
  }
  if (config.password === '') {
    missing.push('password');
  }
  return missing;
}

export function isConfigured(config) {
  return missingSettings(config).length === 0;
}

/** The target of the client. */
export function targetOf(config) {
  return { url: config.url, username: config.username, password: config.password };
}
