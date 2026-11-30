/* Single-chat Topic Lens history sampling — bounded, consented, local-only.
 * SPDX-License-Identifier: GPL-3.0-only
 * This pure adapter never accesses Telegram on its own. Its caller uses the
 * signed-in client's appMessagesManager and cache, and can invalidate scans.
 */
import {normalizeTopicText, type IndexedMessage} from './model';

export type NativeHistoryPage = {
  history: readonly number[];
  isEnd?: {top?: boolean};
};
export type HistorySampleScope = {
  /** Distinct raw history IDs, not just readable text messages. */
  observedMessages: number;
  /** Cache misses, media/non-text, invalid or inaccessible records. */
  excludedMessages: number;
  pages: number;
  reachedHistoryEnd: boolean;
  partial: boolean;
};
export type CachedTopicMessage = {
  mid: number;
  peerId: string;
  message: string;
  date: number;
};
export type HistorySamplerOptions = {
  peerId: string;
  loadPage: (request: {offsetId:number;addOffset:number;limit:number})=>Promise<NativeHistoryPage>|NativeHistoryPage;
  getCachedMessage: (mid:number)=>CachedTopicMessage|undefined;
  assertActive?: ()=>void;
  onProgress?: (observed:number)=>void;
  sampleLimit?: number;
  pageSize?: number;
  maxPages?: number;
  /** UI-owned abort signal: invalidates a pending native history fetch promptly. */
  signal?: AbortSignal;
  pageTimeoutMs?: number;
  totalTimeoutMs?: number;
};
async function awaitTopicPage<T>(read:()=>Promise<T>|T, signal:AbortSignal|undefined, timeoutMs:number):Promise<T> {
  if(signal?.aborted) throw new Error('topic_cancelled');
  let timer:ReturnType<typeof setTimeout>|undefined;
  let unlisten=()=>{};
  const pending:Promise<never>[]=[];
  if(signal)pending.push(new Promise((_, reject)=>{
    const stop=()=>reject(new Error('topic_cancelled'));
    signal.addEventListener('abort', stop, {once:true});
    unlisten=()=>signal.removeEventListener('abort', stop);
  }));
  pending.push(new Promise((_, reject)=>{timer=setTimeout(()=>reject(new Error('topic_history_timeout')), timeoutMs)}));
  try {return await Promise.race([Promise.resolve().then(()=>{
    if(signal?.aborted) throw new Error('topic_cancelled');
    return read();
  }), ...pending]);}
  finally {unlisten();if(timer!==undefined)clearTimeout(timer);}
}
const isMid=(x:unknown):x is number=>typeof x==='number'&&Number.isSafeInteger(x)&&x>0;
export async function sampleTopicHistory({
  peerId, loadPage, getCachedMessage, assertActive=()=>{}, onProgress=()=>{},
  sampleLimit=500, pageSize=100, maxPages=8, signal, pageTimeoutMs=20000, totalTimeoutMs=60000
}:HistorySamplerOptions):Promise<{messages:IndexedMessage[]; scope:HistorySampleScope}> {
  if(!peerId || typeof loadPage!=='function' || typeof getCachedMessage!=='function' ||
     !Number.isSafeInteger(sampleLimit)||sampleLimit<1||sampleLimit>500 ||
     !Number.isSafeInteger(pageSize)||pageSize<1||pageSize>100 ||
     !Number.isSafeInteger(maxPages)||maxPages<1||maxPages>10 ||
     !Number.isSafeInteger(pageTimeoutMs)||pageTimeoutMs<10||pageTimeoutMs>120000 || !Number.isSafeInteger(totalTimeoutMs)||totalTimeoutMs<10||totalTimeoutMs>300000)
    throw new Error('invalid_topic_sampling_scope');
  const deadline=performance.now()+totalTimeoutMs;
  const remaining=()=>{const left=deadline-performance.now();if(left<=0) throw new Error('topic_history_timeout');return Math.min(pageTimeoutMs, left);};
  const messages:IndexedMessage[]=[];
  const observedIds=new Set<number>();
  const cursors=new Set<number>();
  let excluded=0, pages=0, offsetId=0, reachedHistoryEnd=false, clippedByCap=false;
  while(observedIds.size<sampleLimit && pages<maxPages) {
    assertActive();
    // Include room for a possible repeated boundary ID. With a cached
    // exclusive page this may return one extra new ID, capped below.
    // Without this allowance a final network page containing only the
    // boundary would falsely stall just before reaching the sample limit.
    const limit=Math.min(pageSize, sampleLimit-observedIds.size+(offsetId?1:0));
    // Web K's cached SlicedArray offset lookup is already exclusive, while
    // MTProto may include the boundary ID. Use zero additional offset for
    // both paths, and deduplicate observed IDs rather than risk skipping one.
    const page=await awaitTopicPage(()=>loadPage({offsetId, addOffset:0, limit}), signal, remaining());
    assertActive();
    if(signal?.aborted) throw new Error('topic_cancelled');
    if(!page || !Array.isArray(page.history) || page.history.length>limit ||
       !page.history.every(isMid)) throw new Error('invalid_topic_history_page');
    pages++;
    let fresh=0;
    for(const mid of page.history) {
      assertActive();
      if(observedIds.has(mid)) continue;
      if(observedIds.size>=sampleLimit) {clippedByCap=true;break;}
      observedIds.add(mid);fresh++;
      const cached=getCachedMessage(mid);
      if(!cached || cached.peerId!==peerId || cached.mid!==mid ||
         typeof cached.message!=='string' || !cached.message.trim() ||
         !Number.isSafeInteger(cached.date) || cached.date<=0) {
        excluded++;continue;
      }
      const text = cached.message.slice(0, 8000);
      // The worker omits link-only bodies. Count them here so its report still
      // corresponds one-to-one to the readable inputs, including after clipping.
      if(!normalizeTopicText(text)) {
        excluded++;
        continue;
      }
      messages.push({mid, peerId, text,
        date:cached.date, truncated:cached.message.length>8000});
    }
    remaining();onProgress(observedIds.size);
    assertActive();if(signal?.aborted) throw new Error('topic_cancelled');
    if(page.isEnd?.top===true) {reachedHistoryEnd=true;break;}
    // An empty/stalled response cannot establish any more coverage. Never
    // loop forever, and never label such a sample as a full history.
    if(!page.history.length || !fresh) break;
    if(observedIds.size>=sampleLimit) break;
    const next=page.history[page.history.length-1];
    if(!isMid(next)||cursors.has(next) || (offsetId>0&&next>=offsetId)) break;
    cursors.add(next);offsetId=next;
  }
  assertActive();if(signal?.aborted) throw new Error('topic_cancelled');remaining();
  return {messages, scope:{observedMessages:observedIds.size, excludedMessages:excluded, pages,
    reachedHistoryEnd, partial:clippedByCap||!reachedHistoryEnd||excluded>0||messages.some(m=>m.truncated===true)}};
}
