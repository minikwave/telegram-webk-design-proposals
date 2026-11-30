/* Cross-Chat Radar — opt-in, ephemeral, explicit peer selection only.
 * SPDX-License-Identifier: GPL-3.0-only
 */
import {analyzeSharedTerms, buildSharedTermDetails, type SharedTermDetail, type SharedTermReport, type TermMessage} from './sharedTerms';

export type ChatPage = {
  messages: readonly TermMessage[];
  /** Raw history IDs observed in this page, including unreadable/non-text records. */
  observedCount?: number;
  /** When supplied, these are the exact history IDs for de-duplication and integrity checks. */
  observedIds?: readonly number[];
  nextCursor?: number | null;
  isEnd?: boolean;
};
export type CrossChatCallbacks = {
  /** Must use the authenticated client manager; NEVER fetch an arbitrary peer. */
  loadPage: (args:{peerId:string, cursor:number|null, limit:number, signal:AbortSignal}) => Promise<ChatPage>;
  /** Optional async Worker classifier; NEVER a remote service. */
  classify?: (messages:readonly TermMessage[], selected:readonly string[], signal:AbortSignal) => Promise<SharedTermReport>;
  /** Bounded local wait; only our UI wait is cancelled, not the underlying Telegram request. */
  operationTimeoutMs?: number;
  /** Total history + classification UI wait, measured by a monotonic clock. */
  totalTimeoutMs?: number;
};
export type RadarProgress = Readonly<{phase:'history'|'classify';completedChats:number;totalChats:number;observedMessages:number;pages:number}>;
export type CrossChatState = 'IDLE'|'LOADING'|'COMPLETE'|'CANCELLED'|'ERROR'|'DISPOSED';
const validPeer=(v:unknown):v is string=>typeof v==='string' && /^-?\d{1,24}$/.test(v);
const validMid=(v:unknown):v is number=>typeof v==='number' && Number.isSafeInteger(v) && v>0;
const nonNegativeInteger=(v:unknown):v is number=>typeof v==='number' && Number.isSafeInteger(v) && v>=0;
const exactFields=(v:unknown, keys:readonly string[]):v is Record<string, unknown>=>
  !!v && typeof v==='object' && !Array.isArray(v) && Object.keys(v).length===keys.length &&
  keys.every(k=>Object.prototype.hasOwnProperty.call(v, k));
/** A Worker result is derived data, not a source of permission or navigation rights.
 * Reject extra fields (particularly message bodies) and foreign source pointers.
 */
const validWorkerReport=(value:unknown, selected:readonly string[], messages:readonly TermMessage[]):value is SharedTermReport=>{
  if(!exactFields(value, ['terms', 'coverage']) || !Array.isArray(value.terms) || value.terms.length>50) return false;
  const c=value.coverage;
  const countFields=['selectedChatCount', 'processedMessages', 'skippedOutsideSelection', 'skippedInvalid',
    'skippedOverLimit', 'duplicateContents', 'truncatedBodies'];
  if(!exactFields(c, [...countFields, 'partial'])||typeof c.partial!=='boolean'||
    !countFields.every(k=>nonNegativeInteger(c[k]))||c.selectedChatCount!==selected.length ||
    (c.processedMessages as number)>messages.length || (c.duplicateContents as number)>(c.processedMessages as number) ||
    (c.truncatedBodies as number)>messages.length) return false;
  const allowed=new Set(messages.map(m=>m.peerId+':'+m.mid));
  const peers=new Set(selected);
  const terms=new Set<string>();
  for(const t of value.terms) {
    if(!exactFields(t, ['term', 'distinctChatCount', 'messageCount', 'uniqueContentCount', 'evidence'])||
      typeof t.term!=='string'||!t.term||t.term.length>48||terms.has(t.term)||
      !nonNegativeInteger(t.distinctChatCount)||t.distinctChatCount<2||t.distinctChatCount>selected.length||
      !nonNegativeInteger(t.messageCount)||t.messageCount<t.distinctChatCount||t.messageCount>messages.length||
      !nonNegativeInteger(t.uniqueContentCount)||t.uniqueContentCount<1||t.uniqueContentCount>t.messageCount||
      !Array.isArray(t.evidence)||t.evidence.length<2||t.evidence.length>12) return false;
    terms.add(t.term);
    const refs=new Set<string>();const chats=new Set<string>();
    for(const ref of t.evidence) {
      if(!exactFields(ref, ['peerId', 'mid'])||!validPeer(ref.peerId)||!validMid(ref.mid)||
        !peers.has(ref.peerId)) return false;
      const key=ref.peerId+':'+ref.mid;
      if(!allowed.has(key)||refs.has(key)||chats.has(ref.peerId)) return false;
      refs.add(key);chats.add(ref.peerId);
    }
    if(chats.size!==t.distinctChatCount) return false;
  }
  // Schema and selected-peer membership alone are insufficient: a worker could
  // attach a real, but unrelated, message to a term or inflate its frequency.
  // Replay the bounded deterministic classifier to ensure counts and pointers
  // are derived from the observed source rather than merely well-formed.
  const expected=analyzeSharedTerms(messages, selected);
  if(value.terms.length!==expected.terms.length) return false;
  if(countFields.some(k=>c[k]!==expected.coverage[k as keyof SharedTermReport['coverage']]) ||
     c.partial!==expected.coverage.partial) return false;
  for(let i=0;i<expected.terms.length;i++) {
    const actual=value.terms[i], correct=expected.terms[i];
    if(actual.term!==correct.term||actual.distinctChatCount!==correct.distinctChatCount||
       actual.messageCount!==correct.messageCount||actual.uniqueContentCount!==correct.uniqueContentCount||
       actual.evidence.length!==correct.evidence.length) return false;
    for(let j=0;j<correct.evidence.length;j++) {
      if(actual.evidence[j].peerId!==correct.evidence[j].peerId ||
         actual.evidence[j].mid!==correct.evidence[j].mid) return false;
    }
  }
  return true;
};

/** Limits underlying host history calls, not the UI wait. The slot is held
 * until the actual promise settles, even when its caller has cancelled/timed out.
 * No queue, no automatic retries, no message/peer/account data in the budget.
 * Shared by native panels for this module instance (one tab/realm), not cross-tab.
 */
export function createNativeHistoryBudget(maxPending=2) {
  if(!Number.isSafeInteger(maxPending)||maxPending<1||maxPending>4) throw new RangeError('invalid_history_budget');
  let pending=0;
  return Object.freeze({
    pendingCount:()=>pending,
    async run<T>(read:()=>Promise<T>|T):Promise<T> {
      if(pending>=maxPending) throw new Error('native_history_busy');
      pending++;
      try {return await read();}
      finally {pending--;}
    }
  });
}
export const nativeHistoryBudget=createNativeHistoryBudget();

/** Never leave a cancelled panel waiting for a hung native getHistory promise.
 * The underlying Web K request is not force-cancelled; its eventual result is
 * ignored by this controller. No further selected-chat pages are loaded. */
export async function awaitScopedOperation<T>(operation:()=>Promise<T>|T, signal:AbortSignal, timeoutMs:number):Promise<T> {
  if(signal.aborted) throw new Error('radar_cancelled');
  let timeout:ReturnType<typeof setTimeout>|undefined;
  let unsubscribe:()=>void=()=>{};
  const stopped=new Promise<never>((_, reject)=>{
    const onAbort=()=>reject(new Error('radar_cancelled'));
    signal.addEventListener('abort', onAbort, {once:true});
    unsubscribe=()=>signal.removeEventListener('abort', onAbort);
  });
  const expired=new Promise<never>((_, reject)=>{
    timeout=setTimeout(()=>reject(new Error('radar_operation_timeout')), timeoutMs);
  });
  try {
    return await Promise.race([Promise.resolve().then(()=>{
      if(signal.aborted) throw new Error('radar_cancelled');
      return operation();
    }), stopped, expired]);
  } finally {
    unsubscribe();
    if(timeout!==undefined)clearTimeout(timeout);
  }
}

export function createCrossChatController({loadPage, classify, operationTimeoutMs=20000, totalTimeoutMs=90000}:CrossChatCallbacks) {
  if(typeof loadPage!=='function') throw new TypeError('native_loader_required');
  if(!Number.isSafeInteger(operationTimeoutMs)||operationTimeoutMs<10||operationTimeoutMs>120000)
    throw new RangeError('invalid_radar_timeout');
  if(!Number.isSafeInteger(totalTimeoutMs)||totalTimeoutMs<10||totalTimeoutMs>300000) throw new RangeError('invalid_radar_total_timeout');
  let state:CrossChatState='IDLE', abort:AbortController|null=null;
  let active=false, last:SharedTermReport|null=null, accountKey:string|null=null;
  let navigation:AbortController|null=null;
  let details=new Map<string, SharedTermDetail>();
  const stopNavigation=()=>{navigation?.abort();navigation=null;};
  const isDisposed=()=>state==='DISPOSED';
  const alive=()=>{if(isDisposed()) throw new Error('radar_disposed')};
  const failed=(error:unknown)=>{if((error as Error)?.message==='native_history_busy') return new Error('radar_history_busy');if((error as Error)?.message==='radar_cancelled') return new Error('radar_cancelled');if((error as Error)?.message==='radar_operation_timeout'||(error as Error)?.message==='radar_total_timeout'||(error as Error)?.message==='radar_worker_timeout') return new Error('radar_timeout');return new Error('radar_analysis_failed')};
  // Derived Worker reports are not authorization objects. Never leak the same
  // nested evidence arrays used by navigateToSource to callers (UI included).
  // A consumer must not be able to add a fabricated evidence MID by mutating
  // an analyze() result, a getState() result, or a retained Worker output.
  const copyReport=(value:SharedTermReport):SharedTermReport=>({
    terms:value.terms.map(term=>({
      term:term.term, distinctChatCount:term.distinctChatCount,
      messageCount:term.messageCount, uniqueContentCount:term.uniqueContentCount,
      evidence:term.evidence.map(ref=>({peerId:ref.peerId, mid:ref.mid}))
    })), coverage:{...value.coverage}
  });
  const report=()=>({status:state, coverage:last?{...last.coverage}:null,
    terms:last?copyReport(last).terms:[], canNavigate:state==='COMPLETE'});
  return {
    getState:report,
    getTermDetail(term:string, sessionKey:string):SharedTermDetail|null {
      if(state!=='COMPLETE'||sessionKey!==accountKey) return null;
      const detail=details.get(term);return detail?structuredClone(detail):null;
    },
    /** No collection on construction. Explicit chat IDs are provided by the user-facing chooser. */
    async analyze({selectedPeerIds, sessionKey, maxPerChat=100, onProgress=()=>{}}:{selectedPeerIds:readonly string[], sessionKey:string, maxPerChat?:number, onProgress?:(progress:RadarProgress)=>void}) {
      alive();
      if(active) throw new Error('radar_already_running');
      if(!Array.isArray(selectedPeerIds)||selectedPeerIds.length<2||selectedPeerIds.length>12 ||
         new Set(selectedPeerIds).size!==selectedPeerIds.length || !selectedPeerIds.every(validPeer) ||
         !validPeer(sessionKey)|| !Number.isInteger(maxPerChat) || maxPerChat<1 || maxPerChat>200)
        throw new Error('invalid_radar_selection');
      const selected=Object.freeze([...selectedPeerIds]);
      const runAbort=new AbortController();abort=runAbort; const signal=runAbort.signal;
      const deadline=performance.now()+totalTimeoutMs;
      const remaining=()=>{const left=deadline-performance.now();if(left<=0) throw new Error('radar_total_timeout');return Math.min(operationTimeoutMs, left);};
      stopNavigation();accountKey=sessionKey;state='LOADING';active=true;last=null;details.clear();
      const records:TermMessage[]=[];
      const seen=new Set<string>();
      const rawSeen=new Set<string>();
      let pages=0, sourceHoles=0, sourceTruncations=0, limited=false, completedChats=0, observedMessages=0;
      const progress=(phase:RadarProgress['phase'])=>{
        if(signal.aborted||abort!==runAbort) throw new Error('radar_cancelled');
        remaining();
        onProgress(Object.freeze({phase, completedChats, totalChats:selected.length, observedMessages, pages}));
        if(signal.aborted||abort!==runAbort) throw new Error('radar_cancelled');
      };
      try {
        progress('history');
        for(const peerId of selected) {
          let cursor:number|null=null;
          let scanned=0;
          const seenCursors=new Set<number>();
          while(scanned<maxPerChat) {
            if(signal.aborted) throw new Error('radar_cancelled');
            // Cached Web K history slices already exclude the offset, but a
            // network history response may repeat that boundary MID. Reserve
            // one extra slot on subsequent pages so a one-item remainder is
            // not consumed solely by a repeated boundary. Count only *fresh*
            // MIDs toward maxPerChat regardless of provider behavior.
            const requested=Math.min(50, maxPerChat-scanned);
            const providerLimit:number=requested+(cursor!==null?1:0);
            const result:ChatPage=await awaitScopedOperation<ChatPage>(()=>loadPage({peerId, cursor, limit:providerLimit, signal}), signal, remaining());
            if(signal.aborted) throw new Error('radar_cancelled');
            const observed=result?.observedCount ?? result?.observedIds?.length ?? result?.messages?.length;
            if(!result || !Array.isArray(result.messages) || !nonNegativeInteger(observed) ||
               observed<result.messages.length || observed>providerLimit) throw new Error('invalid_radar_page');
            const hasRawIds=result.observedIds!==undefined;
            const rawIds=result.observedIds;
            if(hasRawIds && (!Array.isArray(rawIds) || rawIds.length!==observed ||
               !rawIds.every(validMid))) throw new Error('invalid_radar_page');
            const rawInPage=hasRawIds ? new Set(rawIds) : null;
            if(rawInPage && result.messages.some(m=>!validMid(m?.mid)||!rawInPage.has(m.mid)))
              throw new Error('invalid_radar_page');
            pages++;
            // The native loader provides *raw* history IDs. A repeated boundary
            // ID is not a new observation, a missing body, or a reason to stop.
            // Legacy synthetic adapters may still supply only observedCount.
            let newlyObserved=Math.min(observed, requested);
            const freshRawKeys=new Set<string>();
            if(rawIds) {
              newlyObserved=0;
              for(const mid of rawIds) {
                const key=peerId+':'+mid;
                if(rawSeen.has(key)) continue;
                // If the cache excludes the boundary, an extra requested
                // slot can contain one more *new* MID. Never let that extra
                // slot bypass the explicit per-chat observation limit.
                if(newlyObserved>=requested) {limited=true;continue;}
                rawSeen.add(key);freshRawKeys.add(key);newlyObserved++;
              }
            } else if(observed>requested) {
              // Legacy adapters without raw IDs cannot tell a repeated
              // boundary from one extra observation; never imply full scope.
              limited=true;
            }
            scanned+=newlyObserved;observedMessages+=newlyObserved;
            let acceptedOnPage=0;
            for(const m of result.messages) {
              if(m?.peerId!==peerId || !validMid(m?.mid) || typeof m?.text!=='string' || !m.text.trim()) continue;
              const key=peerId+':'+m.mid;
              if(seen.has(key)) continue;
              // A cached message must have been observed in the selected native
              // history, not invented by a loader or returned from another peer.
              if(rawIds && !freshRawKeys.has(key)) continue;
              if(!rawIds && acceptedOnPage>=requested) {limited=true;continue;}
              seen.add(key);
              if(m.text.length>8000)sourceTruncations++;
              records.push({peerId, mid:m.mid, text:m.text.slice(0, 8000), date:m.date});
              acceptedOnPage++;
            }
            // A duplicate page boundary must not inflate excluded-media counts.
            sourceHoles+=Math.max(0, newlyObserved-acceptedOnPage);
            progress('history');
            if(result.isEnd) break;
            if(result.nextCursor==null) {limited=true;break;}
            // An empty/stalled response cannot establish new coverage.
            if(newlyObserved===0 || !validMid(result.nextCursor) || seenCursors.has(result.nextCursor))
              throw new Error('invalid_radar_cursor');
            seenCursors.add(result.nextCursor);cursor=result.nextCursor;
            if(scanned>=maxPerChat) {limited=true;break;}
          }
          completedChats++;progress('history');
        }
        if(signal.aborted) throw new Error('radar_cancelled');
        const classifier=classify ?? (async(messages:readonly TermMessage[], selectedIds:readonly string[])=>analyzeSharedTerms(messages, selectedIds, {maxPerChat}));
        progress('classify');
        const output=await awaitScopedOperation(()=>classifier(records, selected, signal), signal, remaining());
        if(signal.aborted) throw new Error('radar_cancelled');
        if(!validWorkerReport(output, selected, records)) throw new Error('invalid_radar_report');
        // Local model report must contain neither message bodies nor identities.
        last=copyReport({...output, coverage:{...output.coverage,
          partial:output.coverage.partial||limited||sourceHoles>0||sourceTruncations>0,
          truncatedBodies:output.coverage.truncatedBodies+sourceTruncations,
          skippedInvalid:output.coverage.skippedInvalid+sourceHoles}});
        details=buildSharedTermDetails(records, selected, last);
        remaining();
        state='COMPLETE';return {...report(), selectedChats:selected.length, pages};
      } catch(e) {
        const cancelled=signal.aborted||abort!==runAbort;
        if(abort===runAbort) {if(!isDisposed())state=cancelled?'CANCELLED':'ERROR';last=null;details.clear();}
        runAbort.abort(); // release cooperative classifier on timeout/error
        throw failed(cancelled?new Error('radar_cancelled'):e);
      } finally {
        records.length=0;if(abort===runAbort) {active=false;abort=null;}
      }
    },
    /** Caller MUST verify that the user still has access to the peer/message before navigation. */
    async navigateToSource(pointer:{peerId:string, mid:number}, openNative:(ref:{peerId:string, mid:number})=>Promise<boolean>, sessionKey:string) {
      if(navigation||state!=='COMPLETE'||sessionKey!==accountKey||!last||!validPeer(pointer?.peerId)||!validMid(pointer?.mid)) return false;
      if(typeof openNative!=='function') return false;
      const selectedPointer={peerId:pointer.peerId, mid:pointer.mid};
      if(!last.terms.some(t=>t.evidence.some(ref=>ref.peerId===selectedPointer.peerId&&ref.mid===selectedPointer.mid))) return false;
      const authorizedReport=last;
      const current=new AbortController();navigation=current;
      try {
        const opened=await awaitScopedOperation(()=>openNative({...selectedPointer}), current.signal, Math.min(8000, operationTimeoutMs))===true;
        // This bounds our wait, not a host navigation already dispatched.
        return opened && !current.signal.aborted && state==='COMPLETE' && sessionKey===accountKey && last===authorizedReport;
      } catch{return false;}
      finally {if(navigation===current)navigation=null;}
    },
    cancel() {stopNavigation();if(abort)abort.abort();abort=null;active=false;last=null;details.clear();if(state!=='DISPOSED')state='CANCELLED';},
    dispose() {stopNavigation();if(abort)abort.abort();abort=null;active=false;last=null;details.clear();accountKey=null;state='DISPOSED';}
  };
}
