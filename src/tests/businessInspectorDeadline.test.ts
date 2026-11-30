import {afterEach, describe, expect, it, vi} from 'vitest';
import {disconnectBusinessBot, isBusinessUpdatePending, withBusinessDeadline} from '@components/authorityLens/businessControl';

const bot = {bot_id: 42};
function pending<T>() {
  let release!: (value:T) => void;
  const promise = new Promise<T>(resolve => {release=resolve;});
  return {promise, release};
}
afterEach(() => vi.useRealTimers());
describe('business inspector response deadlines', () => {
  it('releases a pending read and allows an independent refresh', async() => {
    vi.useFakeTimers();
    const delayed=pending<undefined>();
    const rejection=expect(withBusinessDeadline(delayed.promise)).rejects.toThrow('BUSINESS_RESPONSE_TIMEOUT');
    await vi.advanceTimersByTimeAsync(12000);
    await rejection;
    await expect(withBusinessDeadline(Promise.resolve(bot))).resolves.toEqual(bot);
    delayed.release(undefined);
  });
  it('does not dispatch after a timed out preflight later resolves', async() => {
    vi.useFakeTimers();
    const delayed=pending<typeof bot>();
    const manager={getConnectedBot:vi.fn(()=>delayed.promise), updateConnectedBot:vi.fn(async()=>{})};
    const rejection=expect(disconnectBusinessBot(manager, 42)).rejects.toThrow('BUSINESS_RESPONSE_TIMEOUT');
    await vi.advanceTimersByTimeAsync(12000);await rejection;
    delayed.release(bot);await Promise.resolve();
    expect(manager.updateConnectedBot).not.toHaveBeenCalled();
  });
  it('holds the account guard until the dispatched request settles, even with a new manager proxy', async() => {
    vi.useFakeTimers();
    const delayed=pending<void>();
    const read=vi.fn(async()=>bot);const update=vi.fn(()=>delayed.promise);
    const owner='101';const manager={getConnectedBot:read, updateConnectedBot:update};
    const rejection=expect(disconnectBusinessBot(manager, 42, ()=>true, owner)).rejects.toThrow('BUSINESS_RESPONSE_TIMEOUT');
    await vi.advanceTimersByTimeAsync(12000);await rejection;
    expect(isBusinessUpdatePending(owner)).toBe(true);
    expect(isBusinessUpdatePending('202')).toBe(false);
    await expect(disconnectBusinessBot({...manager}, 42, ()=>true, owner)).resolves.toBe('UNKNOWN');
    expect(update).toHaveBeenCalledTimes(1);
    delayed.release();await Promise.resolve();await Promise.resolve();
    expect(isBusinessUpdatePending(owner)).toBe(false);
  });
});
