const account=101;
export const peer=-1001;
export const mid=77;
export const message={_:'message',pFlags:{},date:1795651200,peerId:peer,mid,get message(){return document.querySelector('#source .message-row p')?.textContent || '';}};
const listeners=new Map<string,Set<Function>>();
const managers={appMessagesManager:{requestHistory:async({peerId,offsetId}:{peerId:number,offsetId:number})=>({messages:apiManagerProxy.getMessageByPeer(peerId,offsetId)?[message]:[]})}};
const scope={myId:account,managers,
  addEventListener(name:string,fn:Function){if(!listeners.has(name))listeners.set(name,new Set());listeners.get(name)!.add(fn);},
  removeEventListener(name:string,fn:Function){listeners.get(name)?.delete(fn);}};
export const apiManagerProxy={getPeer:(p:number)=>p===peer?{_:'chat',pFlags:{}}:undefined,getMessageByPeer:(p:number,m:number)=>p===peer&&m===mid&&document.querySelector('#source')?message:undefined};
export const hotReloadGuard={appImManager:{chat:{peerId:peer,bubbles:{getBubble:(p:number,m:number)=>p===peer&&m===mid?document.querySelector('#source'):undefined}},open:async({peerId,lastMsgId}:{peerId:number,lastMsgId:number})=>{
  if(!apiManagerProxy.getMessageByPeer(peerId,lastMsgId))throw Error('Source unavailable');
  const bubble=document.querySelector<HTMLElement>('#source')!;
  bubble.focus({preventScroll:true});bubble.scrollIntoView({block:'center'});bubble.setAttribute('data-focus','');
  setTimeout(()=>bubble.removeAttribute('data-focus'),1700);
}}};
export default scope;
