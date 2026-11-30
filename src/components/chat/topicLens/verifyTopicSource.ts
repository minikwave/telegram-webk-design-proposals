import {readNativeSource, verifyNativeSource} from '../sourcebound/nativeSource';
import {topicGroupAllowsContent, topicMessageAllowsContent} from './contentProtection';
import type {Chat, Message, User} from '@layer';

export const allowTopicSource = (peer: Chat | User | undefined, message: Message.message) =>
  topicGroupAllowsContent(peer) && topicMessageAllowsContent(message);

/** Only open an eligible sampled message when both history and the mirror still agree. */
export async function verifyTopicSource(peerId: PeerId, mid: number, isCurrent: () => boolean) {
  const pointer = {peerId, mid};
  if(!readNativeSource(pointer, allowTopicSource)) return;
  return verifyNativeSource(pointer, isCurrent, allowTopicSource);
}
