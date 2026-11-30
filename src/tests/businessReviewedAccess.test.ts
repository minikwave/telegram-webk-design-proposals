import {describe, expect, it, vi} from 'vitest';
import {connectedBotAccess, connectedBotRecipients} from '../lib/appManagers/utils/connectedBotAccess';
import {disconnectBusinessBot} from '@components/authorityLens/businessControl';

const bot = {bot_id:42, rights:{pFlags:{reply:true}}, recipients:{pFlags:{contacts:true}, users:[21, 22], exclude_users:[31]}};
const reviewed = connectedBotAccess(bot)!;

describe('business access reviewed before disconnect', () => {
  it('compares chat selection independently of permission flags and ordering', () => {
    const expected = connectedBotRecipients(bot);
    expect(expected).toBeDefined();
    expect(connectedBotRecipients({...bot, rights:{pFlags:{transfer_stars:true}}})).toBe(expected);
    expect(connectedBotRecipients({...bot, recipients:{...bot.recipients, users:[22,21,21]}})).toBe(expected);
    expect(connectedBotRecipients({...bot, recipients:{...bot.recipients, exclude_users:[32]}})).not.toBe(expected);
  });
  it('leaves an incomplete recipient comparison unknown', () => {
    expect(connectedBotRecipients({...bot, recipients:{...bot.recipients, users:[NaN]}})).toBeUndefined();
  });
  it('ignores ordering, duplicate IDs, serialization and unrelated metadata', () => {
    const equivalent = {...bot, date:999, recipients:{...bot.recipients, users:['22', '21', '22']}};
    expect(connectedBotAccess(equivalent)).toBe(reviewed);
  });
  it.each([
    {...bot, rights:{pFlags:{reply:true, transfer_stars:true}}},
    {...bot, recipients:{...bot.recipients, users:[21, 23]}},
    {...bot, recipients:{...bot.recipients, exclude_users:[32]}},
    {...bot, recipients:{...bot.recipients, pFlags:{non_contacts:true}}},
    {...bot, recipients:{...bot.recipients, users:[NaN]}}
  ])('stops a stale confirmation before dispatch', async(current) => {
    const manager = {getConnectedBot:vi.fn().mockResolvedValue(current), updateConnectedBot:vi.fn()};
    expect(await disconnectBusinessBot(manager, 42, () => true, manager, reviewed)).toBe('REVIEW_CHANGED');
    expect(manager.updateConnectedBot).not.toHaveBeenCalled();
  });
  it.each([[undefined, 'VERIFIED_ABSENT'], [bot, 'STILL_CONNECTED']] as const)(
    'checks actual state once after an ambiguous response', async(after, result) => {
      const manager = {getConnectedBot:vi.fn().mockResolvedValueOnce(bot).mockResolvedValueOnce(after),
        updateConnectedBot:vi.fn().mockRejectedValue(new Error('Transport closed'))};
      expect(await disconnectBusinessBot(manager, 42, () => true, manager, reviewed)).toBe(result);
      expect(manager.updateConnectedBot).toHaveBeenCalledTimes(1);
      expect(manager.getConnectedBot.mock.calls).toEqual([[true], [true]]);
    });
  it('keeps a failed readback unverified without retrying the write', async() => {
    const manager = {getConnectedBot:vi.fn().mockResolvedValueOnce(bot).mockRejectedValue(new Error('Offline')),
      updateConnectedBot:vi.fn().mockRejectedValue(new Error('Transport closed'))};
    await expect(disconnectBusinessBot(manager, 42, ()=>true, manager, reviewed)).rejects.toThrow('Offline');
    expect(manager.updateConnectedBot).toHaveBeenCalledTimes(1);
  });
});
