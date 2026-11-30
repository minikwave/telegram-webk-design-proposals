/** A single short-lived return to group search. Message text and worker reports stay out of this record. */
import {createSignal} from 'solid-js';
import rootScope from '@lib/rootScope';
import apiManagerProxy from '@lib/apiManagerProxy';
import {hotReloadGuard} from '@lib/solidjs/hotReloadGuardProvider';
import {topicGroupAllowsContent} from './contentProtection';
import type {TopicId} from './model';
import type {PersonalPreviewFilter} from './resultView';

export type TopicPosition = Readonly<{
  peerId: PeerId;
  account: string;
  mid: number;
  page: number;
  topic: TopicId | 'all' | 'other';
  query: string;
  personal: PersonalPreviewFilter | null;
}>;

const lifetime = 5 * 60 * 1000;
const [ready, setReady] = createSignal<TopicPosition>();
let active: TopicPosition | undefined;
let expiresAt = 0;
let dispose: (() => void) | undefined;

function clear() {
  dispose?.();
  dispose = undefined;
  active = undefined;
  expiresAt = 0;
  setReady(undefined);
}

function allowed(position: TopicPosition) {
  return position.account === String(rootScope.myId) && Date.now() < expiresAt &&
    topicGroupAllowsContent(apiManagerProxy.getPeer(position.peerId));
}

export function previousTopicPosition(peerId: PeerId) {
  const position = ready();
  return position?.peerId === peerId && allowed(position) ? position : undefined;
}

export function forgetTopicPosition(peerId: PeerId) {
  if(active?.peerId === peerId) clear();
}

/** Arm before calling the host: opening a forum thread can unmount the originating search. */
export function trackTopicNavigation(position: TopicPosition) {
  clear();
  active = position;
  expiresAt = Date.now() + lifetime;
  const cancel = () => {if(active === position) clear();};
  const accountChanged = () => {if(position.account !== String(rootScope.myId)) cancel();};
  const changedChat = (chat: {peerId: PeerId}) => {if(chat.peerId !== position.peerId) cancel();};
  const lostHistory = (peerId: PeerId) => {if(peerId === position.peerId) cancel();};
  const flushed = ({peerId}: {peerId: PeerId}) => lostHistory(peerId);
  const changedRights = (id: ChatId) => {
    if(id.toPeerId(true) === position.peerId && !allowed(position)) cancel();
  };
  const timer = window.setTimeout(cancel, lifetime);
  const accountEvents = ['account_switched', 'state_cleared', 'logging_out'] as const;
  for(const event of accountEvents) rootScope.addEventListener(event, cancel);
  rootScope.addEventListener('user_auth', accountChanged);
  rootScope.addEventListener('history_forbidden', lostHistory);
  rootScope.addEventListener('peer_history_flush', flushed);
  rootScope.addEventListener('chat_update', changedRights);
  const host = hotReloadGuard.appImManager;
  host.addEventListener('peer_changed', changedChat);
  window.addEventListener('pagehide', cancel);
  dispose = () => {
    window.clearTimeout(timer);
    for(const event of accountEvents) rootScope.removeEventListener(event, cancel);
    rootScope.removeEventListener('user_auth', accountChanged);
    rootScope.removeEventListener('history_forbidden', lostHistory);
    rootScope.removeEventListener('peer_history_flush', flushed);
    rootScope.removeEventListener('chat_update', changedRights);
    host.removeEventListener('peer_changed', changedChat);
    window.removeEventListener('pagehide', cancel);
  };
  return {cancel, confirm() {
    if(active !== position) return;
    if(allowed(position)) setReady(position);
    else cancel();
  }};
}
