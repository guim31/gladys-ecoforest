// -----------------------------------------------------------------------------
// Scene actions (manifest `scene_actions`, Gladys 5.1+). Keys are forever.
//
// `stove_command` turns the stove on or off and, optionally, sets its power
// level first: "light the stove at level 3" in one step, failing in red when
// the stove refuses or does not answer (the core's "control a device" action
// cannot report that). Needs "Allow commands".
// -----------------------------------------------------------------------------

import { createLogger } from '@gladysassistant/integration-sdk';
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
    const level = fields.power_level;
    const messages = [];
    if (level !== undefined && level !== null && level !== '') {
      messages.push(await hub.setPower(fields.stove, level));
    }
    messages.push(await hub.turn(fields.stove, fields.command === 'turn_on'));
    logger.debug(joinMessages(messages, ' ').en);
    return undefined;
  },
};
