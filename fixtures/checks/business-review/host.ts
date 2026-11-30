// Synthetic Telegram manager for the local sample. Live Web K does not import this file.
import english from '@auditLang';
type Subject = {bot_id:number, rights:{pFlags:Record<string, boolean>}, recipients:{pFlags:Record<string, boolean>, users:number[], exclude_users:number[]}};
const base = ():Subject => ({bot_id:31001, rights:{pFlags:{reply:true}}, recipients:{pFlags:{contacts:true}, users:[21,22], exclude_users:[31]}});
const shared = location.protocol !== 'file:' && new URLSearchParams(location.search).has('shared');
const key = 'tdl-synthetic-business-review-v1';
let local:Subject|null = base();
const value = () => shared ? JSON.parse(localStorage.getItem(key) || 'null') as Subject|null : local;
function save(bot:Subject|null) {
  if(shared) localStorage.setItem(key,JSON.stringify(bot)); else local=bot;
}
if(shared && localStorage.getItem(key)===null) save(base());
let scenario='ordinary';
export const counts={reads:0,writes:0,forced:true};
export function change(how:string) {
  const b=value(); if(!b) return;
  if(how==='removed') {save(null);return;}
  if(how==='replacement') b.bot_id=31002;
  if(how==='permission') b.rights.pFlags.transfer_stars=true;
  if(how==='revoke-reply') delete b.rights.pFlags.reply;
  if(how==='members') b.recipients.users=[21,23];
  if(how==='excluded') b.recipients.exclude_users=[32];
  if(how==='order') b.recipients.users.reverse();
  save(b);
}
export function reset(mode:string) {
  scenario=mode;save(base());counts.reads=0;counts.writes=0;counts.forced=true;
}
const manager={
  async getConnectedBot(force:boolean) {
    counts.reads++;counts.forced &&= force===true;
    if(counts.reads===2 && scenario==='guided') {
      change('permission');
      change('revoke-reply');
      change('members');
    }
    if(counts.reads===3 && scenario==='offline') throw Error('Synthetic offline');
    return value() ?? undefined;
  },
  async updateConnectedBot() {
    counts.writes++;
    if(scenario!=='lost-kept') save(null);
    if(['lost','lost-kept','offline'].includes(scenario)) throw Error('Synthetic acknowledgement lost');
  }
};
const events=new EventTarget();
const managers={appBusinessManager:manager};
export default {myId:101,managers,addEventListener:events.addEventListener.bind(events),removeEventListener:events.removeEventListener.bind(events)};
export const bindManagersToSession=(m:typeof managers)=>m;
// These five sample labels stand in for the real active Telegram language pack.
const sampleKo:Record<string,string>={'ChatAutomation.ManageMessages':'메시지 관리','ChatAutomation.ReadMessages':'메시지 읽기',
  'ChatAutomation.Reply':'메시지 답장','ChatAutomation.ManageGifts':'선물 및 Stars 관리','ChatAutomation.TransferStars':'Stars 전송'};
export const i18n=(key:keyof typeof english)=>document.createTextNode(String((document.documentElement.lang==='ko' && sampleKo[key]) || english[key] || key));
Object.assign(window,{audit:{change,reset,counts,connected:()=>!!value()}});
