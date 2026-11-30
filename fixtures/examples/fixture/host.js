import {room, text, messageCount, forumSample, firstMid, say, forumLabel, sampleKind} from './scene.js';
// Synthetic Telegram adapters for component tests. There is no login, network client or persistent account.
import {mapFileName, mapBytes} from './sampleMap.js';
const rows = new Map([
  [-11, Array.from({length:messageCount}, (_,i)=>text(i))],
  [-22, [say('Saturday meeting at the bridge before lunch.','토요일에는 점심 전에 다리에서 만나요.'),say('Please bring a spare battery and the walking map.','여분 배터리와 산책 지도를 챙겨 주세요.'),say('The bridge photos are ready.','다리 사진을 정리했어요.')]],
  [-33, [say('The river walk is tomorrow.','강가 산책은 내일이에요.'),say('Can someone share the map?','지도가 있는 분 계세요?')]]
]);
const listeners = new Map();
const unavailable = new Set();
const reads = [], jumps = [], proofs = [];
let nextHistoryError;
let sourceReply = 'present';
let holding = false;
const waiting = [];
let finishNavigation;
let navigationResponse;
const keyMid = index => firstMid - index;
const memberRights = new Map();
const topicOverrides = new Map();
function forumHeader(peer,mid) {
  const id=topicOverrides.get(peer+'/'+mid) ??
    (forumSample && peer===-11 ? ({77:13,76:24})[mid] : (peer===-22 && mid===77 ? 13 : undefined));
  return id ? {reply_to:{_:'messageReplyHeader',pFlags:{forum_topic:true},reply_to_msg_id:id+1,reply_to_top_id:id}} : {};
}
let restrictedGroup=false;
let restrictedMessage=0;
export const scope = {
  myId: 101,
  addEventListener(name, callback) {
    if (!listeners.has(name)) listeners.set(name, new Set());
    listeners.get(name).add(callback);
  },
  removeEventListener(name, callback) { listeners.get(name)?.delete(callback); },
  managers: {dialogsStorage:{async getForumTopic(peer,id) {
    return forumSample && peer===-11 && [13,24].includes(id) ? {_: 'forumTopic',title:forumLabel(id)} : undefined;
  }},appMessagesManager: {async requestHistory({peerId, offsetId, threadId}, overwrite) {
    proofs.push({peerId,offsetId,threadId,overwrite});
    if (holding) await new Promise(resolve => waiting.push(resolve));
    if (sourceReply === 'denied') throw Error('fixture access denied');
    const message = cache.getMessageByPeer(peerId, offsetId);
    if (!message || sourceReply === 'deleted') return {messages: []};
    if(sourceReply==='otherTopic') return {messages:[{...message,reply_to:{_:'messageReplyHeader',pFlags:{forum_topic:true},reply_to_msg_id:808,reply_to_top_id:807}}]};
    if(sourceReply==='otherMid') return {messages:[{...message,mid:offsetId-1}]};
    return {messages: [sourceReply === 'other' ? {...message, peerId:-33} : sourceReply === 'protected' ? {...message,pFlags:{noforwards:true}} : message]};
  }, async getHistory({peerId,offsetId,limit}) {
    reads.push(peerId);
    if (nextHistoryError) {
      const type=nextHistoryError;
      nextHistoryError=undefined;
      window.dispatchEvent(new Event('review-history-failure-consumed'));
      throw Object.assign(new Error(type), {type});
    }
    if (holding) await new Promise(resolve => waiting.push(resolve));
    const all=rows.get(peerId).map((_,i)=>keyMid(i));
    const start=offsetId?all.indexOf(offsetId)+1:0;
    return {history:all.slice(start,start+limit),isEnd:{top:start+limit>=all.length}};
  }}}
};
export const cache = {
  getMessageByPeer(peerId, mid) {
    const message = !unavailable.has(peerId + "/" + mid) && rows.get(peerId)?.[firstMid - mid];
    if(typeof message!=='string') return;
    const map = peerId===-11 && mid===74 && (sampleKind==='default' || sampleKind==='document');
    return {...(map ? {media:{_:'messageMediaDocument',pFlags:{},document:{_:'document',
      mime_type:'application/pdf',size:mapBytes,attributes:[{_:'documentAttributeFilename',file_name:mapFileName}]}}} : {}),_: 'message', pFlags:mid===restrictedMessage?{noforwards:true}:{}, peerId, mid, message, date:1795687200-(firstMid-mid)*120,
      ...forumHeader(peerId,mid)};
  },
  getPeer(peer) { return {_: 'channel', banned_rights:memberRights.get(scope.myId + "/" + peer), pFlags:{forum:peer === -22 || (forumSample && peer === -11),noforwards:restrictedGroup}, id: Math.abs(peer), title: ({'-11':room,'-22':say('Camera club','카메라 동아리'),'-33':say('Riverside neighbors','강가 이웃')})[peer]}; }
};
export const navigation = {appImManager: {
  addEventListener:scope.addEventListener,
  removeEventListener:scope.removeEventListener,
  chat:{peerId:-11,bubbles:{getBubble(peer,mid){
  const last=jumps.at(-1);
  return last?.peerId===peer && last.lastMsgId===mid ? document.querySelector('#original') : undefined;
}}}, async open(opts) {
  jumps.push(opts);window.dispatchEvent(new CustomEvent("review-source",{detail:opts})); this.chat.peerId = opts.peerId;
  await navigationResponse;
}}};
export const chat = {peerId: -11, async setMessageId(opts) { jumps.push(opts);window.dispatchEvent(new CustomEvent("review-source",{detail:opts})); await navigationResponse; }};
export const testHost = {
  reads, jumps, proofs,
  setText(index, value) { rows.get(-11)[index]=value; },
  failNextHistory(type) {nextHistoryError=type;},
  holdNavigation() {navigationResponse = new Promise(resolve => {finishNavigation = resolve;});},
  releaseNavigation() {finishNavigation?.(); navigationResponse = undefined; finishNavigation = undefined;},
  updateRights(peer, flag) {
    if (flag) memberRights.set(scope.myId + "/" + peer, {_: 'chatBannedRights', pFlags:{[flag]:true}, until_date:0});
    else memberRights.delete(scope.myId + "/" + peer);
    this.event('chat_update', Math.abs(peer));
  },
  moveToTopic(peer,mid,id){topicOverrides.set(peer+'/'+mid,id);},
  protectGroup(on){restrictedGroup=on;},
  protectMessage(mid){restrictedMessage=mid;},
  hide(peer, mid) {unavailable.add(peer + '/' + mid);},
  reply(state) {sourceReply = state;},
  account(id) {for (const callback of [...(listeners.get('account_switched') || [])]) callback(); scope.myId=id;},
  hold() { holding = true; },
  release() { holding = false; waiting.splice(0).forEach(resolve => resolve()); },
  event(name, payload) { for (const callback of [...(listeners.get(name) || [])]) callback(payload); }
};
