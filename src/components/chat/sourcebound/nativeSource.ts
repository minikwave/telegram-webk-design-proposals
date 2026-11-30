/** Bind a history reply and the current mirror to the same chat, message and forum topic. */
import type {Chat, Message, User} from '@layer';
import apiManagerProxy from '@lib/apiManagerProxy';
import rootScope from '@lib/rootScope';
import getMessageThreadId from '@appManagers/utils/messages/getMessageThreadId';
import {isVerifiedSourceMessage, nativeSourceGate, resolveSourceWhileCurrent} from './sourceRef';

type Group = Chat | User | undefined;
type Pointer = {peerId: PeerId, mid: number, threadId?: number};
export type SourcePolicy = (peer: Group, message: Message.message) => boolean;

export function sourcePeerAllowsRead(peer: Group) {
  if(!peer) return false;
  if(peer._ === 'channel') return !peer.banned_rights?.pFlags.view_messages;
  return peer._ === 'chat' || peer._ === 'user' || peer._ === 'community';
}

function matchSource(pointer: Pointer, message: Message | undefined, allow?: SourcePolicy) {
  const peer = apiManagerProxy.getPeer(pointer.peerId);
  if(message?._ !== 'message' || !isVerifiedSourceMessage(message, pointer) ||
     !sourcePeerAllowsRead(peer) || (allow && !allow(peer, message))) return;
  const forum = (peer?._ === 'channel' && peer.pFlags.forum) ||
    (message.reply_to?._ === 'messageReplyHeader' && message.reply_to.pFlags.forum_topic);
  const threadId = forum ? getMessageThreadId(message, {isForum:true}) : pointer.threadId;
  if(forum && (!threadId || (pointer.threadId !== undefined && pointer.threadId !== threadId))) return;
  return {message, threadId};
}

export function readNativeSource(pointer: Pointer, allow?: SourcePolicy) {
  return matchSource(pointer, apiManagerProxy.getMessageByPeer(pointer.peerId, pointer.mid), allow);
}

export async function verifyNativeSource(pointer: Pointer, current: () => boolean, allow?: SourcePolicy) {
  if(!current()) return;
  const {peerId, mid} = pointer;
  const peer = apiManagerProxy.getPeer(peerId);
  if(peer && !sourcePeerAllowsRead(peer)) return;
  const cached = apiManagerProxy.getMessageByPeer(peerId, mid);
  const initial = cached && matchSource(pointer, cached, allow);
  if(cached && !initial) return;
  const expected = {...pointer, threadId:initial?.threadId ?? pointer.threadId};
  let confirmed: ReturnType<typeof matchSource>;
  const readConfirmed = () => {
    const mirror = readNativeSource(expected, allow);
    return mirror && confirmed && mirror.threadId === confirmed.threadId ? mirror : undefined;
  };
  const result = await resolveSourceWhileCurrent({
    source:expected, isCurrent:current, read:()=>readConfirmed()?.message,
    refresh:()=>nativeSourceGate.run(current, async() => {
      const reply = await rootScope.managers.appMessagesManager.requestHistory({
        peerId, threadId:expected.threadId, offsetId:mid, addOffset:-1, limit:3
      }, true);
      if(!current()) return false;
      for(const message of reply.messages) {
        const match = matchSource(expected, message, allow);
        if(match) {confirmed=match;return true;}
      }
      return false;
    })
  });
  return result === 'ready' && current() ? readConfirmed() : undefined;
}
