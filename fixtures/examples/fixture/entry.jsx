import {mapFileName,sampleMapUrl} from './sampleMap.js';
import {render} from 'solid-js/web';
import TopicLensPanel from '@components/chat/topicLens/TopicLensPanel';
import {wireFollowUpList} from '@review-followups';
import {chat, testHost} from './host.js';
Object.defineProperty(Number.prototype, 'isUser', {value() {return Number(this) > 0;}});
Object.defineProperty(Number.prototype, 'toPeerId', {value(isChat) {return isChat ? -Math.abs(Number(this)) : Number(this);}});
window.testHost = testHost;
import {ko, say, room, samples, author, text, firstMid, forumSample, forumLabel, sampleKind} from './scene.js';
document.documentElement.lang=ko?'ko':'en';
document.title=say('Personal topic view','개인 주제 보기')+' · Web K';
const labels={
  room, 'sample-label':say('Sample conversation', '예시 대화'), 'read-label':say('Sample group access','예시 그룹 읽기 권한'), subtitle:say('Sample group · 4 members','예시 그룹 · 멤버 4명'),
  'search-label':say('Group search','그룹 검색'), settings:say('Demo settings','검수 설정'),
  list:say('My follow-ups','내 후속 작업'), 'account-label':say('Sample account','예시 계정'),
  'source-label':say('Source availability','원문 상태'), 'dismiss-origin':say('Back to group','대화로 돌아가기')
};
for(const [id,value] of Object.entries(labels)) document.getElementById(id).textContent=value;
const sampleChoice=document.getElementById('sample-choice');
[say('Weekend photo walk','주말 사진 산책'),say('Forum with matching messages','같은 문장이 있는 포럼'),say('500 messages','메시지 500개'),say('Everyday expressions','일상 표현'),say('Mixed Korean and English · 500','한영 혼합 대화 500개'),say('Links only · 500','링크만 있는 대화 500개'),say('Long messages · 500','긴 본문 혼합 대화 500개')].forEach((label,i)=>{sampleChoice.options[i].textContent=label;});
sampleChoice.querySelector('[value="ko-context"]').textContent = say('Korean word context · 6 messages','헷갈리는 한국어 표현 · 6개');
sampleChoice.querySelector('[value="document"]').textContent=say('PDF without a caption','캡션 없는 PDF');
sampleChoice.value=sampleKind;
sampleChoice.onchange=()=>{
  const url=new URL(location.href);
  url.searchParams.set('sample',sampleChoice.value);
  location.assign(url.href);
};
['present','deleted','denied'].forEach((id,i)=>document.querySelector('#reply option[value="'+id+'"]').textContent=
  [say('Available','접근 가능'),say('Deleted','삭제됨'),say('Access lost','접근 상실')][i]);
for(const i of [5,2,0]) {
 const el=document.createElement('article');el.className='bubble';
 const name=document.createElement('span');name.className='who';name.textContent=author(i);
 const time=document.createElement('time');time.textContent=samples[i][4];
 const body=document.createElement('p');body.textContent=text(i);
 el.append(name,time,body);document.querySelector('#stream').append(el);
}
const mountPanel = () => render(() => <TopicLensPanel chat={chat} peerId={-11}/>, document.getElementById('root'));
let disposePanel = mountPanel();
testHost.remountPanel = () => {disposePanel(); disposePanel = mountPanel();};
wireFollowUpList(document.getElementById('list'));
import {cache, scope} from './host.js';
const readControl = document.querySelector('#read-access');
readControl.options[0].textContent = say('Allowed', '허용');
readControl.options[1].textContent = say('Revoked', '회수');
readControl.onchange = () => testHost.updateRights(chat.peerId, readControl.value === 'deny' ? 'view_messages' : null);
let originalPeer;
const attachment=document.querySelector('#map-download');
// The self-contained preview uses srcdoc. Create the download in its top document
// so browsers use the same origin for the link and the object URL.
attachment.addEventListener('click', event => {
  event.preventDefault();
  if (attachment.hidden || !attachment.hasAttribute('href')) return;
  const host = window.parent;
  const bytes = Uint8Array.from(atob(sampleMapUrl.split(',')[1]), char => char.charCodeAt(0));
  const url = host.URL.createObjectURL(new host.Blob([bytes], {type: 'application/octet-stream'}));
  const link = host.document.createElement('a');
  link.href = url;
  link.download = mapFileName;
  link.hidden = true;
  host.document.body.append(link);
  link.click();
  link.remove();
  host.setTimeout(() => host.URL.revokeObjectURL(url), 1000);
});
function hideAttachment() {attachment.hidden=true;attachment.removeAttribute('href');attachment.removeAttribute('download');attachment.textContent='';}
function clearOriginal() {
  originalPeer = undefined;
  hideAttachment();
  document.querySelector('#original').hidden = true;
  document.querySelector('#origin-text').textContent = '';
  document.querySelector('#origin-name').textContent = '';
}
scope.addEventListener('chat_update', id => {
  const peer = id.toPeerId(true);
  const denied = !!cache.getPeer(peer).banned_rights?.pFlags.view_messages;
  if (peer === chat.peerId) readControl.value = denied ? 'deny' : 'allow';
  if (peer === originalPeer && denied) clearOriginal();
});
scope.addEventListener('history_forbidden', peer => {
  if (peer === originalPeer) clearOriginal();
});
window.addEventListener('review-source', ({detail}) => {
  const peer = detail.peerId ?? detail.lastMsgPeerId ?? chat.peerId;
  const message = cache.getMessageByPeer(peer, detail.lastMsgId);
  if(!message) return;
  const card = document.querySelector('#original');
  document.querySelector('#origin-name').textContent = (peer===-11?author(firstMid-message.mid):cache.getPeer(peer).title) + ' · ' + (forumSample ? forumLabel(detail.threadId) + ' · ' : '') + say('Original message','원문 메시지');
  document.querySelector('#origin-text').textContent = message.message;
  hideAttachment();
  if(message.media?._==='messageMediaDocument' && message.media.document?.attributes?.some(attr=>attr._==='documentAttributeFilename' && attr.file_name===mapFileName)) {
    attachment.href=sampleMapUrl;attachment.download=mapFileName;
    attachment.textContent=say('Download PDF','PDF 받기')+' · '+mapFileName;attachment.hidden=false;
  }
  originalPeer = peer;
  card.hidden = false;
  queueMicrotask(()=>{card.focus();card.scrollIntoView({block:'nearest'});});
});
document.querySelector('#dismiss-origin').onclick = () => {
  clearOriginal();
  document.querySelector('.topic-lens-launch').focus();
};
const accountControl = document.querySelector('#account');
accountControl.value = '101';
accountControl.onchange = () => {
  testHost.account(Number(accountControl.value));
  clearOriginal();
  readControl.value = cache.getPeer(chat.peerId).banned_rights?.pFlags.view_messages ? 'deny' : 'allow';
};
const replyControl = document.querySelector('#reply');
replyControl.value = 'present';
replyControl.onchange = () => testHost.reply(replyControl.value);

const interruptRead=document.getElementById('interrupt-read');
interruptRead.textContent=say('Interrupt the next history read', '다음 기록 조회 한 번 중단');
interruptRead.onclick=()=>{
  const arm=interruptRead.getAttribute('aria-pressed')!=='true';
  interruptRead.setAttribute('aria-pressed',String(arm));
  testHost.failNextHistory(arm?'NETWORK_BAD_REQUEST':undefined);
};
window.addEventListener('review-history-failure-consumed',()=>interruptRead.setAttribute('aria-pressed','false'));
