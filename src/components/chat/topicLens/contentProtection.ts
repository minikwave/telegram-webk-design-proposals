/** Only ordinary, copyable group history may enter a local topic analysis. */
import type {ChatBannedRights, Message} from '@layer';
import {excludesLocalIndex} from '../documentSearchText';
import {ChatType, isHistoryMessage} from '../chatType';

export function topicGroupAllowsContent(peer: {_?: string, pFlags?: object, banned_rights?: ChatBannedRights} | undefined) {
  return !!peer && (peer._ === 'chat' || peer._ === 'channel') && !!peer.pFlags &&
    !peer.banned_rights?.pFlags.view_messages && !('noforwards' in peer.pFlags && peer.pFlags.noforwards);
}
export function topicMessageAllowsContent(message: Message.message) {
  return !excludesLocalIndex(message) && isHistoryMessage(ChatType.Chat, message);
}
