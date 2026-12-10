// -----------------------------------------------------------------------------
// Scene actions (manifest `scene_actions`, Gladys 5.1+). Keys are forever.
//
// `stove_command` turns the stove on or off and, when turning on, optionally
// sets its power level first: "light the stove at level 3" in one step, failing in red when
// the stove refuses or does not answer (the core's "control a device" action
// cannot report that). Needs "Allow commands".
// -----------------------------------------------------------------------------

import { createLogger } from '@gladysassistant/integration-sdk';
import { LONG_COMMAND_BUDGET_MS } from './hub.js';
import { ActionFailure, MESSAGES, joinMessages } from './i18n.js';

const logger = createLogger({ name: 'scenes' });

export const SCENE_ACTIONS = {
  /**
   * @param {import('./hub.js').EcoforestHub} hub
   * @param {{ stove: string, command: 'turn_on'|'turn_off', power_level?: number|string|null }} fields
   */
  async stove_command(hub, fields) {
    logger.debug(`Scene action stove_command <- ${fields.command}`);
    if (fields.command !== 'turn_on' && fields.command !== 'turn_off') {
      throw new ActionFailure(MESSAGES.unknownCommand);
    }
    const on = fields.command === 'turn_on';
    const level = fields.power_level;
    const messages = [];
    // The power level only matters when lighting: a turn-off never depends on
    // it (an "alarm → turn off" scene must not fail on a bad level).
    if (on && level !== undefined && level !== null && level !== '') {
      messages.push(await hub.setPower(fields.stove, level, LONG_COMMAND_BUDGET_MS));
    }
    messages.push(await hub.turn(fields.stove, on, LONG_COMMAND_BUDGET_MS));
    logger.debug(joinMessages(messages, ' ').en);
    return undefined;
  },
};
