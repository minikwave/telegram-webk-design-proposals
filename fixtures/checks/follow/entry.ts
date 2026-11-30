import {openFollowUpList,openFollowUpTask} from '@feature/FollowUpUI';
import {peer,mid} from './host';
const menu=document.querySelector<HTMLElement>('#menu')!;
const msg=document.querySelector<HTMLButtonElement>('#msg-actions')!;
const chat=document.querySelector<HTMLButtonElement>('#chat-actions')!;
let anchor:HTMLElement|null=null;
function hide(restore=false){menu.hidden=true;menu.replaceChildren();anchor?.setAttribute('aria-expanded','false');if(restore)anchor?.focus();anchor=null;}
function open(button:HTMLElement,label:string,act:()=>void){
  if(anchor===button){hide(true);return;}
  hide();anchor=button;button.setAttribute('aria-expanded','true');menu.hidden=false;
  const target=document.createElement('button');target.textContent=label;
  target.addEventListener('click',()=>{hide(true);act();});
  menu.append(target);menu.style.top=(button.getBoundingClientRect().bottom-document.querySelector('main')!.getBoundingClientRect().top)+'px';
  target.focus();
}
document.querySelector('#source')!.addEventListener('contextmenu',event=>{event.preventDefault();msg.click();});
document.addEventListener('click',event=>{if(!menu.hidden&&!menu.contains(event.target as Node)&&!anchor?.contains(event.target as Node))hide();});
document.addEventListener('keydown',event=>{if(event.key==='Escape'&&!menu.hidden)hide(true);});
const sampleCopy = {
  group: ['Weekend hike','주말 등산 모임'],
  sample: ['Sample conversation · Web K demo','예시 대화 · Web K 데모'],
  date: ['Thu, Nov 26','11월 26일 목요일'],
  friday: ['Fri, Nov 27','11월 27일 금요일'],
  map: ['I downloaded the trail map.','등산로 지도를 내려받았어요.'],
  rain: ['Great. Looks clear for tomorrow.','좋아요. 내일은 날이 맑겠네요.'],
  water: ['I’ll bring extra water.','물은 제가 넉넉히 챙길게요.'],
  train: ['We can catch the same train back.','돌아올 때 같은 기차를 타면 되겠어요.'],
  trail: ['The lakeside trail is open again.','호숫가 등산로가 다시 열렸어요.'],
  request: ['Could you confirm the meeting point by Friday? North Gate at 9:00?', '금요일까지 집결 장소 확인해 줄래요? 9시에 북문 맞죠?'],
  thanks: ['Thanks for organizing!', '준비해 줘서 고마워요!'],
  try: ['Try the message menu','메시지 메뉴 열어보기']
} as const;
const languageButton = document.querySelector<HTMLButtonElement>('#language')!;
const guide = document.querySelector<HTMLButtonElement>('#try-message')!;
function setLanguage(korean:boolean) {
  hide();
  const index = korean ? 1 : 0;
  document.documentElement.lang = korean ? 'ko' : 'en';
  for(const element of document.querySelectorAll<HTMLElement>('[data-copy]')) {
    element.textContent = sampleCopy[element.dataset.copy as keyof typeof sampleCopy][index];
  }
  languageButton.textContent = korean ? 'English' : '한국어';
  languageButton.lang = korean ? 'en' : 'ko';
  msg.setAttribute('aria-label', korean ? '메시지 메뉴' : 'Message actions');
  chat.setAttribute('aria-label', korean ? '대화 메뉴' : 'Chat actions');
  document.querySelector('.chat-log')!.setAttribute('aria-label',korean ? '예시 메시지' : 'Sample messages');
  msg.onclick = () => open(msg, korean ? '후속 작업 만들기' : 'Add follow-up', () => openFollowUpTask({peerId:peer,mid}));
  chat.onclick = () => open(chat, korean ? '이 대화의 후속 작업' : 'Follow-ups in this chat', () => openFollowUpList(peer));
}
const parameters = new URLSearchParams(location.search);
const friday = document.querySelector<HTMLElement>('#friday')!;
friday.hidden = parameters.get('day') !== 'friday';
const requested = parameters.get('lang');
setLanguage(requested ? requested === 'ko' : navigator.language.toLowerCase().startsWith('ko'));
guide.onclick = event => {event.stopPropagation();msg.scrollIntoView({block:'center'});msg.click();};
languageButton.onclick = () => setLanguage(document.documentElement.lang !== 'ko');

if(!friday.hidden) requestAnimationFrame(() => window.scrollTo(0, document.documentElement.scrollHeight));
