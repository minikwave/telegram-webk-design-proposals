/* Source snippets never leave the client Worker; GPL-3.0-only. */
import {analyzeSharedTerms, type TermMessage} from './sharedTerms';
self.addEventListener('message', (event:MessageEvent<{id:number, messages:TermMessage[], peers:string[]}>)=>{
  const {id, messages, peers}=event.data||{};
  if(!Number.isSafeInteger(id)||!Array.isArray(messages)||!Array.isArray(peers)) {
    self.postMessage({id, ok:false, error:'INVALID_REQUEST'});return;
  }
  try {
    const report=analyzeSharedTerms(messages, peers, {maxPerChat:200});
    self.postMessage({id, ok:true, report});
  } catch{self.postMessage({id, ok:false, error:'ANALYSIS_FAILED'})}
});
