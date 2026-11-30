import {afterEach, beforeEach, describe, expect, it, vi} from 'vitest';
import {RIGHT_GROUPS} from '@components/sidebarLeft/tabs/chatAutomationRightGroups';
import {showAuthorityLens} from '@components/authorityLens/AuthorityLensUI';
import lang from '../lang';

const manager = vi.hoisted(() => ({getConnectedBot:vi.fn(), updateConnectedBot:vi.fn()}));
vi.mock('@lib/rootScope', () => ({default:{myId:101, managers:{appBusinessManager:manager}, addEventListener:vi.fn(), removeEventListener:vi.fn()}}));
vi.mock('@lib/langPack', async() => {
  const {default: en} = await import('../lang');
  return {i18n:(key:keyof typeof en) => document.createTextNode(String(en[key]))};
});
const flags = Object.fromEntries(RIGHT_GROUPS.flatMap(group=>group.rights).map(right=>[right.key, true]));
const bot = {bot_id:22, rights:{pFlags:{...flags, future_right:true}}, recipients:{_:'businessBotRecipients', pFlags:{contacts:true}}};
const button = (name:string) => [...document.querySelectorAll('button')].find(b=>b.textContent===name)!;
describe('connected Business Bot session details', () => {
  beforeEach(() => {
    vi.resetAllMocks();
    document.documentElement.lang='en';
    HTMLDialogElement.prototype.showModal=function() {this.open=true;};
    HTMLDialogElement.prototype.close=function() {this.open=false;this.dispatchEvent(new Event('close'));};
    manager.getConnectedBot.mockResolvedValue(bot);
  });
  afterEach(()=>document.querySelector('dialog')?.close());
  it('shows all 14 configurable rights, fixed reading access and a safe fallback for unknown rights', async()=>{
    showAuthorityLens(22 as UserId);
    await vi.waitFor(()=>expect(button('Disconnect Telegram bot').disabled).toBe(false));
    const content=document.querySelector('dialog')!.textContent!;
    expect(Object.keys(flags)).toHaveLength(14);
    for(const right of RIGHT_GROUPS.flatMap(group=>group.rights)) expect(content).toContain(lang[right.title as keyof typeof lang]);
    expect(content).toContain(lang['ChatAutomation.ReadMessages']);
    expect(content).toContain('Additional permission');expect(content).not.toContain('future_right');
    const details = [...document.querySelectorAll('.authority-lens-detail')];
    expect(details.map(detail => detail.querySelector('span')?.textContent)).toEqual(['Chat access', 'Permissions']);
    const groups = [...details[1].querySelectorAll('.authority-lens-group')];
    expect(groups.map(group => group.querySelector('strong')?.textContent))
      .toEqual(RIGHT_GROUPS.map(group => lang[group.title as keyof typeof lang]));
    for(const [index, group] of RIGHT_GROUPS.entries()) {
      const keys = [...(group.fixedRights || []), ...group.rights.map(right => right.title)];
      expect([...groups[index].querySelectorAll('ul > li')].map(item => item.textContent))
        .toEqual(keys.map(key => lang[key as keyof typeof lang]));
    }
    expect(document.querySelector('dialog a')).toBeNull();
    expect(button('Pause bot in this chat')).toBeUndefined();
  });
  it('keeps controls disabled for a replaced connection', async()=>{
    showAuthorityLens(95 as UserId);
    await vi.waitFor(()=>expect(document.querySelector('dialog')!.textContent).toContain('A different bot is connected.'));
    expect(button('Disconnect Telegram bot').disabled).toBe(true);
    expect(manager.updateConnectedBot).not.toHaveBeenCalled();
  });
  it('shows an empty state after a verified read even when opened from an old bot detail', async()=>{
    manager.getConnectedBot.mockResolvedValue(undefined);
    showAuthorityLens(22 as UserId);
    await vi.waitFor(()=>expect(document.querySelector('.authority-lens-status')?.textContent)
      .toBe('No Telegram Business Bot connected.'));
    expect(button('Disconnect Telegram bot').disabled).toBe(true);
    expect(manager.updateConnectedBot).not.toHaveBeenCalled();
  });
  it('keeps an unrecognized response distinct from a known bot replacement', async()=>{
    manager.getConnectedBot.mockResolvedValue({bot_id:'invalid'});
    showAuthorityLens(22 as UserId);
    await vi.waitFor(()=>expect(document.querySelector('.authority-lens-status')?.textContent)
      .toBe('Telegram bot status unknown; controls disabled.'));
    expect(button('Disconnect Telegram bot').disabled).toBe(true);
    expect(manager.updateConnectedBot).not.toHaveBeenCalled();
  });
  it('supports cancel and requires confirmation plus provider readback to report disconnect', async()=>{
    showAuthorityLens(22 as UserId);
    await vi.waitFor(()=>expect(button('Disconnect Telegram bot').disabled).toBe(false));
    button('Disconnect Telegram bot').click();button('Cancel').click();
    expect(manager.updateConnectedBot).not.toHaveBeenCalled();
    manager.getConnectedBot.mockResolvedValueOnce(bot).mockResolvedValueOnce(undefined);
    button('Disconnect Telegram bot').click();button('Confirm disconnect').click();
    await vi.waitFor(()=>expect(document.querySelector('dialog')!.textContent).toContain('disconnected and verified'));
    expect(manager.updateConnectedBot).toHaveBeenCalledTimes(1);
    expect(manager.updateConnectedBot).toHaveBeenCalledWith({previousBotId:22, reviewedAccess:expect.any(String)});
  });
});
