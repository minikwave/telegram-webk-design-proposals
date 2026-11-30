// Loopback test host. Data, account lifecycle, membership and navigation replies are synthetic.
import {clearLoggedOutFollowUps} from '@lib/followUpLogout';
import {peer, mid} from '../follow/host';
type Phase = 'history' | 'open' | 'mount';
type Listener = (event: any) => void;
const listeners = new Map<string, Set<Listener>>();
const outstanding = new Map<Phase, () => void>();
const waiting = new Set<Phase>();
let readable = true;
let exists = true;
let mounted = true;
let opens = 0;
const message = {_: 'message', pFlags:{}, date:1795651200, peerId:peer, mid};
const emit = (name:string, event:unknown) => { for(const fn of [...(listeners.get(name) ?? [])]) fn(event); };
async function pause(phase:Phase) {
  if(waiting.delete(phase)) await new Promise<void>(resolve => outstanding.set(phase, resolve));
}
export const apiManagerProxy = {
  getPeer: (id:number) => id === peer ? (readable ? {_: 'chat', pFlags:{}} : {_: 'chatForbidden'}) : undefined,
  getMessageByPeer: (id:number, n:number) => exists && id === peer && n === mid ? message : undefined
};
const scope = {
  myId:101,
  managers:{appMessagesManager:{async requestHistory({peerId,offsetId}:{peerId:number,offsetId:number}) {
    // A late reply may contain a valid-looking message captured before access was withdrawn.
    const result = {messages:apiManagerProxy.getMessageByPeer(peerId,offsetId) && readable ? [message] : []};
    await pause('history');
    return result;
  }}},
  addEventListener(name:string, listener:Listener) {
    if(!listeners.has(name)) listeners.set(name,new Set());
    listeners.get(name)!.add(listener);
  },
  removeEventListener(name:string, listener:Listener) { listeners.get(name)?.delete(listener); }
};
export const hotReloadGuard = {appImManager:{
  chat:{peerId:peer, setPeerPromise:undefined as Promise<void> | undefined, bubbles:{
    getBubble:(id:number,n:number) => mounted && id === peer && n === mid ? document.querySelector('#source') : undefined
  }},
  async open() {
    ++opens;
    await pause('open');
    hotReloadGuard.appImManager.chat.setPeerPromise = pause('mount');
  }
}};
scope.addEventListener('logging_out',event => clearLoggedOutFollowUps(window,event));
Object.assign(window, {accountQA:{
  switchTo(id:number) {
    const from = scope.myId;
    emit('account_switched',{from,to:id});
    scope.myId=id;
    emit('user_auth',{id});
  },
  logout(id?:number, test=false) {
    emit('logging_out',id === undefined ? {} : {accountNumber:1,followUpUserId:id,followUpTest:test});
    if(id === undefined || (id === scope.myId && !test)) scope.myId=0;
  },
  hold:(phase:Phase)=>waiting.add(phase),
  pending:(phase:Phase)=>outstanding.has(phase),
  release(phase:Phase) {const resume=outstanding.get(phase);outstanding.delete(phase);resume?.();},
  revoke(notify=true) {readable=false;if(notify) emit('history_forbidden',peer);},
  erase(notify=true) {exists=false;if(notify) emit('history_delete',{peerId:peer,msgs:new Set([mid])});},
  restore() {exists=readable=mounted=true;},
  unmount() {mounted=false;},
  opens:()=>opens
}});
export default scope;

const userPicker = document.querySelector<HTMLSelectElement>('#qa-account')!;
const accessToggle = document.querySelector<HTMLButtonElement>('#qa-access')!;
const qa = (window as any).accountQA;
userPicker.addEventListener('change',()=>qa.switchTo(Number(userPicker.value)));
accessToggle.addEventListener('click',()=>{
  if(readable) qa.revoke();
  else qa.restore();
  document.querySelector<HTMLElement>('#source')!.hidden=!readable;
  accessToggle.textContent=readable?'원문 접근 철회':'원문 접근 복구';
  accessToggle.setAttribute('aria-pressed',String(!readable));
});
