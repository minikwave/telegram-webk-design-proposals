import {beforeEach, describe, expect, it} from 'vitest';
import {followUpStorageKey, clearLoggedOutFollowUps} from '@lib/followUpLogout';
import {createBrowserStorageAccess} from '@components/chat/sourcebound/browserStorage';
import {ChatType, isHistoryMessage} from '@components/chat/chatType';
import type {Message} from '@layer';

const a = 'telegram-sourcebound-tasks-v1:101';
const b = 'telegram-sourcebound-tasks-v1:202';
const stores = [localStorage, sessionStorage];
describe('local follow-up retention', () => {
  beforeEach(() => { for(const store of stores) { store.clear(); store.setItem(a, 'A'); store.setItem(b, 'B'); store.setItem('language', 'ko'); } });
  it('erases the exact logged-out user across both stores after account slots shift', () => {
    clearLoggedOutFollowUps(window, {accountNumber: 2, followUpUserId: 101});
    for(const store of stores) { expect(store.getItem(a)).toBeNull(); expect(store.getItem(b)).toBe('B'); }
  });
  it('keeps data when an individual logout lacks an identity', () => {
    clearLoggedOutFollowUps(window, {accountNumber: 1});
    for(const store of stores) { expect(store.getItem(a)).toBe('A'); expect(store.getItem(b)).toBe('B'); }
  });
  it('separates the same numeric user on test and production servers', () => {
    for(const store of stores) store.setItem(followUpStorageKey(a, true), 'Test A');
    clearLoggedOutFollowUps(window, {accountNumber: 1, followUpUserId: 101, followUpTest: true});
    for(const store of stores) { expect(store.getItem(a)).toBe('A'); expect(store.getItem(followUpStorageKey(a, true))).toBeNull(); }
  });
  it('wipes only follow-up keys on an explicit global logout', () => {
    clearLoggedOutFollowUps(window, {});
    for(const store of stores) { expect(store.getItem(a)).toBeNull(); expect(store.getItem(b)).toBeNull(); expect(store.getItem('language')).toBe('ko'); }
  });
  it.each([false, true])('clears the temporary store only for the matching server and user (test=%s)', test => {
    const host = {get sessionStorage():Storage {throw Error('denied');}, localStorage};
    const access = createBrowserStorageAccess(host, test);
    const memory = access.session.storage;
    expect(access.session.available).toBe(false);
    memory.setItem(a, 'draft A');
    memory.setItem(b, 'draft B');
    clearLoggedOutFollowUps(host, {accountNumber: 1});
    clearLoggedOutFollowUps(host, {accountNumber: 1, followUpUserId: 101, followUpTest: !test});
    expect(memory.getItem(a)).toBe('draft A');
    clearLoggedOutFollowUps(host, {accountNumber: 1, followUpUserId: 101, followUpTest: test});
    expect(memory.getItem(a)).toBeNull();
    expect(memory.getItem(b)).toBe('draft B');
    clearLoggedOutFollowUps(host, {});
    expect(memory.getItem(b)).toBeNull();
    expect(localStorage.getItem('language')).toBe('ko');
  });
  it('cleans the available store even if the other is denied', () => {
    clearLoggedOutFollowUps({get sessionStorage(): Storage {throw Error('denied');}, localStorage}, {accountNumber: 1, followUpUserId: 101});
    expect(localStorage.getItem(a)).toBeNull();
    expect(sessionStorage.getItem(a)).toBe('A');
  });
});
describe('source identity', () => {
  const message = {_: 'message', pFlags: {}} as Message.message;
  it.each([ChatType.Scheduled, ChatType.Logs, ChatType.Static, ChatType.Welcome])('excludes distinct message ID space %s', type => {
    expect(isHistoryMessage(type, message)).toBe(false);
  });
  it('keeps ordinary chat history eligible', () => expect(isHistoryMessage(ChatType.Chat, message)).toBe(true));
});
