import {committedInput} from './composedInput';
import {topicSearchText} from '../documentSearchText';
import {topicGroupAllowsContent, topicMessageAllowsContent} from './contentProtection';
/* Cross-Chat Radar — opt-in private local shared terms. GPL-3.0-only. */
import type Chat from '@components/chat/chat';
import ResultFollowUpButton from './ResultFollowUpButton';
import rootScope from '@lib/rootScope';
import apiManagerProxy from '@lib/apiManagerProxy';
import AppSelectPeers from '@components/appSelectPeers';
import {hotReloadGuard} from '@lib/solidjs/hotReloadGuardProvider';
import {getMiddleware} from '@helpers/middleware';
import {subscribeOn} from '@helpers/solid/subscribeOn';
import {createSignal, createMemo, For, Show, onCleanup, onMount} from 'solid-js';
import {createCrossChatController, nativeHistoryBudget, type RadarProgress} from './crossChatController';
import type {TermMessage, SharedTermReport, SharedTerm, SharedTermDetail} from './sharedTerms';
import {topicCopy, type CopyKey} from './locale';
import {verifyTopicSource} from './verifyTopicSource';
import {nativeSourceGate} from '../sourcebound/sourceRef';
import {filterRadarResults, radarChatLabels, MAX_RESULT_QUERY, type RadarOrder} from './resultView';

type Props={initialPeerId:PeerId, chat:Chat, onBack:()=>void, onSourceOpened:()=>void};
type View='select'|'loading'|'complete'|'error'|'cancelled';

export default function CrossChatRadarPanel(props:Props) {
  let holder:HTMLDivElement|undefined;
  let picker:AppSelectPeers|undefined;
  let worker:Worker|undefined;
  const [view, setView]=createSignal<View>('select');
  const [locale, setLocale]=createSignal(document.documentElement.lang||navigator.language||'en');
  const t=(key:CopyKey, vars:Record<string, string|number>={})=>topicCopy(locale(), key, vars);
  subscribeOn(rootScope)('language_change', (code)=>setLocale(code));
  subscribeOn(rootScope)('language_apply', ()=>setLocale(document.documentElement.lang||navigator.language||'en'));
  const [count, setCount]=createSignal(1);
  const [report, setReport]=createSignal<SharedTermReport|null>(null);
  const [query, setQuery]=createSignal('');
  let queryRevision = 0;
  const editingQuery = () => { queryRevision++; };
  const commitQuery = (value: string) => {
    if(value !== query()) editingQuery();
    setExpandedTerm(null);
    setQuery(value.slice(0, MAX_RESULT_QUERY));
  };
  let queryInput:HTMLInputElement|undefined;
  const clearQuery=()=>{commitQuery('');queryInput?.focus();};
  const [order, setOrder]=createSignal<RadarOrder>('coverage');
  const visibleTerms=createMemo(()=>filterRadarResults(report()?.terms||[], query(), order()));
  const [progress, setProgress]=createSignal<RadarProgress|null>(null);
  const [errorKey, setErrorKey]=createSignal<CopyKey|null>(null);
  const errorText=()=>{const key=errorKey();return key?t(key):'';};
  const [sourceBusy, setSourceBusy]=createSignal(false);
  const account=String(rootScope.myId);
  let generation=0;
  // Guards against late analysis results after cancel, re-selection, or unmount.
  let runEpoch=0;
  let scopeInvalidated=false;
  const analyzedPeers=new Set<string>();
  const [titleRevision, setTitleRevision]=createSignal(0);
  const chatLabels=createMemo(()=>{
    titleRevision();
    if(!report()||view()!=='complete'||scopeInvalidated||account!==String(rootScope.myId)) return new Map();
    const labels=radarChatLabels([...analyzedPeers], peer=>apiManagerProxy.getPeer(peer as PeerId));
    return !scopeInvalidated&&account===String(rootScope.myId)?labels:new Map();
  });
  function chatLabel(peerId:string) {
    if(scopeInvalidated||account!==String(rootScope.myId)||!analyzedPeers.has(peerId)) return t('chatUnavailable');
    const label=chatLabels().get(peerId);
    if(!label) return t('chatUnavailable');
    return label.title?t('chatNamed', {ordinal:label.ordinal, title:label.title}):t('chatNumber', {ordinal:label.ordinal});
  }
  subscribeOn(rootScope)('peer_title_edit', ({peerId})=>{
    if(!scopeInvalidated&&account===String(rootScope.myId)&&analyzedPeers.has(String(peerId)))setTitleRevision(n=>n+1);
  });


  const classify = (messages:readonly TermMessage[], selected:readonly string[], signal:AbortSignal)=>new Promise<SharedTermReport>((resolve, reject)=>{
    if(signal.aborted) {reject(new Error('radar_cancelled'));return;}
    const current=new Worker(new URL('./sharedTerms.worker.ts', import.meta.url), {type:'module'});
    worker=current;
    const id=++generation;
    let timer:ReturnType<typeof setTimeout>|undefined;
    let settled=false;
    const release=()=>{
      if(settled) return false;settled=true;
      if(timer!==undefined) {clearTimeout(timer);timer=undefined;}
      signal.removeEventListener('abort', cancel);
      if(worker===current)worker=undefined;
      current.onmessage=null;current.onerror=null;current.onmessageerror=null;current.terminate();return true;
    };
    const cancel=()=>{if(release())reject(new Error('radar_cancelled'))};
    signal.addEventListener('abort', cancel, {once:true});
    timer=setTimeout(()=>{if(release())reject(new Error('radar_worker_timeout'))}, 15000);
    current.onmessage=(event:MessageEvent<{id:number, ok:boolean, report?:SharedTermReport}>)=>{
      if(event.data?.id!==id) return;
      const value=event.data;if(!release()) return;
      if(value.ok&&value.report)resolve(value.report);
      else reject(new Error('radar_worker_failed'));
    };
    current.onerror=current.onmessageerror=()=>{if(release())reject(new Error('radar_worker_failed'))};
    try {current.postMessage({id, messages, peers:selected})}
    catch{if(release())reject(new Error('radar_worker_post_failed'))}
  });

  const controller=createCrossChatController({
    loadPage:async({peerId, cursor, limit, signal})=>{
      if(signal.aborted||account!==String(rootScope.myId)) throw new Error('radar_cancelled');
      const peerNumber=Number(peerId);
      if(!Number.isSafeInteger(peerNumber)||peerNumber===0) throw new Error('invalid_peer');
      const peer=peerNumber as PeerId;
      // The account-scoped manager owns all Telegram authorization and caching.
      // Web K cache slicing is already exclusive of offsetId, while a
      // network page can include that boundary. Never add another offset: raw
      // observed IDs are de-duplicated by the controller on either path.
      if(!topicGroupAllowsContent(apiManagerProxy.getPeer(peer))) throw new Error('protected_chat');
      const history=await nativeHistoryBudget.run(()=>rootScope.managers.appMessagesManager.getHistory({
        peerId:peer, offsetId:cursor||0, addOffset:0, limit
      }));
      if(signal.aborted||account!==String(rootScope.myId)) throw new Error('radar_cancelled');
      if(!topicGroupAllowsContent(apiManagerProxy.getPeer(peer))) throw new Error('protected_chat');
      const messageIds=history.history||[];
      const messages:TermMessage[]=[];
      for(const mid of messageIds) {
        const raw=apiManagerProxy.getMessageByPeer(peer, mid);
        if(raw?._!=='message'||!topicMessageAllowsContent(raw)||raw.mid!==mid||String(raw.peerId)!==peerId) continue;
        const text=topicSearchText(raw);
        if(text.trim()) messages.push({peerId, mid:raw.mid, text, date:raw.date});
      }
      const nextCursor=messageIds.length?messageIds[messageIds.length-1]:null;
      // A message ID may be unavailable from the cache, media-only, or deleted.
      // Include every observed ID in the denominator; do not fake complete coverage.
      return {messages, observedIds:messageIds, observedCount:messageIds.length,
        nextCursor, isEnd:!!history.isEnd.top};
    },
    classify
  });
  // Detail is derived only from the accepted sample, never fetches more messages.
  const [expandedTerm, setExpandedTerm]=createSignal<string|null>(null);
  const detail=createMemo(()=>{const term=expandedTerm();return term&&view()==='complete'&&report()&&account===String(rootScope.myId)?controller.getTermDetail(term, account):null;});
  function selectRelated(term:string) {commitQuery(term);queryInput?.focus();}
  const cancel=()=>{
    runEpoch++;
    analyzedPeers.clear();
    setSourceBusy(false);controller.cancel();if(worker) {worker.terminate();worker=undefined;}
    setProgress(null);setReport(null);setExpandedTerm(null);setQuery('');setOrder('coverage');setView('cancelled');
  };
  onMount(()=>{
    if(!holder) return;
    const helper=getMiddleware();
    picker=new AppSelectPeers({
      appendTo:holder,
      managers:rootScope.managers,
      middleware:helper.get(),
      peerType:['dialogs'],
      multiSelect:'enabled',
      filterPeerTypeBy:['isAnyChat'],
      onChange:(length)=>{
        setCount(length);setErrorKey(null);
        if(view()==='loading')cancel();
        else if(view()==='complete') {cancel();setReport(null);setView('select')}
      }
    });
    picker.setLimit(12, ()=>setErrorKey('tooMany'));
    picker.addInitial([props.initialPeerId]);
    // AppSelectPeers owns listeners/DOM independent of the middleware helper.
    // Dispose both when the Radar panel is closed or the current chat changes.
    onCleanup(()=>{picker?.destroy();picker=undefined;helper.destroy()});
  });
  const invalidateForPeer=(peerId:unknown)=>{
    if(analyzedPeers.has(String(peerId))) {
      cancel();setErrorKey('radarStale');
    }
  };
  subscribeOn(rootScope)('message_edit', ({peerId})=>invalidateForPeer(peerId));
  subscribeOn(rootScope)('history_delete', ({peerId})=>invalidateForPeer(peerId));
  subscribeOn(rootScope)('peer_history_flush', ({peerId})=>invalidateForPeer(peerId));
  subscribeOn(rootScope)('chat_update', id=>{
    const peer=id.toPeerId(true);
    if(analyzedPeers.has(String(peer)) && !topicGroupAllowsContent(apiManagerProxy.getPeer(peer))) invalidateForPeer(peer);
  });
  subscribeOn(rootScope)('history_forbidden', (peerId)=>invalidateForPeer(peerId));
  const leaveAccountScope=()=>{
    if(scopeInvalidated) return;
    scopeInvalidated=true;
    cancel();
    props.onBack();
  };
  // The account identity property is not a reactive Solid signal. A tab-local
  // account_switched event must invalidate the entire selected-chat analysis,
  // even before the new account ID has propagated to rootScope.myId.
  subscribeOn(rootScope)('account_switched', leaveAccountScope);
  subscribeOn(rootScope)('user_auth', ()=>{
    if(account!==String(rootScope.myId))leaveAccountScope();
  });
  subscribeOn(rootScope)('state_cleared', leaveAccountScope);
  subscribeOn(rootScope)('logging_out', leaveAccountScope);
  window.addEventListener('pagehide', leaveAccountScope);
  onCleanup(()=>window.removeEventListener('pagehide', leaveAccountScope));
  onCleanup(()=>{
    runEpoch++;
    generation++;controller.dispose();
    if(worker)worker.terminate();
    setReport(null);
  });

  async function run() {
    if(view()==='loading') return;
    if(scopeInvalidated||account!==String(rootScope.myId)) {
      leaveAccountScope();return;
    }
    const currentRun=++runEpoch;
    const ids=(picker?.getSelected()||[]).filter((x):x is PeerId=>typeof x==='number' && !x.isUser())
      .map(String);
    if(ids.length<2) {setErrorKey('invalidSelection');return;}
    if(ids.length>12) {setErrorKey('tooMany');return;}
    analyzedPeers.clear();ids.forEach(id=>analyzedPeers.add(id));
    setProgress(null);setErrorKey(null);setReport(null);setExpandedTerm(null);setQuery('');setOrder('coverage');setView('loading');
    try {
      const result=await controller.analyze({selectedPeerIds:ids, sessionKey:account, maxPerChat:100, onProgress:p=>{if(currentRun===runEpoch&&!scopeInvalidated&&account===String(rootScope.myId))setProgress(p);}});
      if(currentRun!==runEpoch || view()!=='loading' || scopeInvalidated) return;
      if(account!==String(rootScope.myId)) {
        leaveAccountScope();return;
      }
      if(ids.some(id=>!topicGroupAllowsContent(apiManagerProxy.getPeer(Number(id) as PeerId)))) throw new Error('protected_chat');
      const next={terms:result.terms, coverage:result.coverage} as SharedTermReport;
      setProgress(null);setReport(next);setView('complete');
    } catch(error) {
      if(currentRun!==runEpoch || scopeInvalidated || view()!=='loading') return;
      if(account!==String(rootScope.myId)) {
        leaveAccountScope();return;
      }
      setProgress(null);setView('error');setErrorKey((error as Error)?.message==='protected_chat'?'protectedChat':(error as Error)?.message==='radar_history_busy'?'historyBusy':(error as Error)?.message==='radar_timeout'?'analysisTimeout':'radarFailure');
    }
  }
  async function openEvidence(peerId:string, mid:number) {
    if(sourceBusy()||view()!=='complete'||scopeInvalidated) return;
    if(nativeSourceGate.isPending()) {setErrorKey('sourcePending');return;}
    const token=runEpoch;
    const revision=queryRevision;
    setSourceBusy(true);setErrorKey(null);
    let active=true;
    const current=()=>active && revision===queryRevision && token===runEpoch && !scopeInvalidated && account===String(rootScope.myId);
    const ok=await controller.navigateToSource({peerId, mid}, async(pointer)=>{
      const peer=Number(pointer.peerId) as PeerId;
      const source=await verifyTopicSource(peer, pointer.mid, current);
      if(!source || !current()) return false;
      await nativeSourceGate.run(current, async()=>{
        await hotReloadGuard.appImManager.open({peerId:peer, lastMsgId:pointer.mid, threadId:source.threadId});
      });
      return current() && String(hotReloadGuard.appImManager.chat?.peerId)===pointer.peerId;
    }, String(rootScope.myId));
    active=false;
    if(token!==runEpoch||scopeInvalidated||account!==String(rootScope.myId)) return;
    setSourceBusy(false);
    if(ok) props.onSourceOpened();
    else if(revision===queryRevision)setErrorKey(nativeSourceGate.isPending()?'sourcePending':'sourceUnavailable');
  }
  return <div class="topic-radar">
    <div class="topic-radar-header">
      <strong>{t('shared')}</strong>
      <button type="button" class="topic-lens-secondary" onClick={()=>{cancel();props.onBack()}}>{t('radarBack')}</button>
    </div>
    <p class="topic-lens-disclosure">{t('radarDisclosure')}</p>
    <div class="topic-radar-selector" ref={holder} aria-label={t('choose')}/>
    <div class="topic-radar-toolbar">
      <span role="status">{t('radarSelected', {count:count()})}</span>
      <Show when={view()!=='loading'}><button type="button" class="topic-lens-primary" onClick={run}>{t('radarAnalyze')}</button></Show>
      <Show when={view()==='loading'}><button type="button" class="topic-lens-secondary" onClick={cancel}>{t('cancel')}</button></Show>
    </div>
    <Show when={view()==='loading'}><p role="status" class="topic-lens-info">{progress()?.phase==='classify'?t('classifying'):progress()?t('radarProgress', {done:progress()!.completedChats, total:progress()!.totalChats, count:progress()!.observedMessages}):t('radarLoading')}</p></Show>
    <Show when={sourceBusy()}><p role="status" class="topic-lens-info">{t('sourceOpening')}</p></Show>
    <Show when={errorText()}><p role="alert" class="topic-lens-info">{errorText()}</p></Show>
    <Show when={view()==='complete'&&report()}>
      <div class="topic-lens-coverage" role="status">{t('radarCoverage', {chats:report()!.coverage.selectedChatCount, messages:report()!.coverage.processedMessages, duplicates:report()!.coverage.duplicateContents, partial:report()!.coverage.partial?t('radarPartial'):''})}
        <Show when={report()!.coverage.skippedInvalid>0}><span class="topic-radar-skipped">{t('radarSkipped', {count:report()!.coverage.skippedInvalid})}</span></Show>
      </div>
      <div class="topic-lens-search-tools">
        <label>{t('termSearch')}<input ref={queryInput} type="search" maxlength={MAX_RESULT_QUERY} autocomplete="off" value={query()} {...committedInput(commitQuery, editingQuery)}/></label>
        <button type="button" class="topic-lens-secondary" disabled={!query()} onClick={clearQuery}>{t('clearQuery')}</button>
        <label>{t('sortResults')}<select value={order()} onChange={(event:Event)=>{const value=(event.currentTarget as HTMLSelectElement).value;if(value==='coverage'||value==='messages'||value==='name')setOrder(value)}}><option value="coverage">{t('sortCoverage')}</option><option value="messages">{t('sortMessages')}</option><option value="name">{t('sortName')}</option></select></label>
      </div>
      <p role="status" class="topic-lens-muted">{t('visibleTerms', {shown:visibleTerms().length, total:report()!.terms.length})}</p>
      <Show when={report()!.terms.length>0&&!visibleTerms().length}><p class="topic-lens-info">{t('noMatches')}</p></Show>
      <div class="topic-radar-list" role="list" aria-label={t('radarResults')}>
        <For each={visibleTerms()}>{(term:SharedTerm)=><details class="topic-radar-term" role="listitem" open={expandedTerm()===term.term}>
          <summary class="topic-radar-summary" onClick={(event:MouseEvent)=>{event.preventDefault();setExpandedTerm(expandedTerm()===term.term?null:term.term)}}>
            <strong>{term.term}</strong>
            <small>{t('termStats', {chats:term.distinctChatCount, messages:term.messageCount, unique:term.uniqueContentCount})}</small>
            <span class="topic-radar-sources">{t('radarSources', {count:term.evidence.length})}</span>
          </summary>
          <Show when={expandedTerm()===term.term&&detail()}>
            <div class="topic-radar-detail">
              <h4>{t('detailChats')}</h4>
              <For each={detail()?.chats||[]}>{(row:SharedTermDetail['chats'][number])=><div class="topic-radar-distribution"><bdi class="topic-radar-chat-label">{chatLabel(row.peerId)}</bdi><small>{row.sampled?t('detailRatio', {matched:row.matched, sampled:row.sampled}):t('detailNoSample')}</small><Show when={row.sampled>0}><meter min={0} max={row.sampled} value={row.matched} aria-label={t('detailRatio', {matched:row.matched, sampled:row.sampled})}/></Show></div>}</For>
              <h4>{t('detailTimeline')}</h4><p class="topic-lens-muted">{t('detailObserved')}</p>
              <For each={detail()?.days||[]}>{(day:SharedTermDetail['days'][number])=><div class="topic-radar-day"><time datetime={day.day}>{day.day}</time><span>{day.count}</span></div>}</For>
              <Show when={!detail()?.days.length}><p class="topic-lens-muted">{t('detailNoDates')}</p></Show>
              <Show when={!!detail()?.missingDates}><p class="topic-lens-muted">{t('detailMissing', {count:detail()!.missingDates})}</p></Show>
              <Show when={!!detail()?.omittedDays}><p class="topic-lens-muted">{t('detailOmitted', {days:detail()!.omittedDays, count:detail()!.omittedMessages})}</p></Show>
              <h4>{t('detailRelated')}</h4><p class="topic-lens-muted">{t('detailRelatedNote')}</p>
              <div class="topic-radar-related"><For each={detail()?.related||[]}>{(item:SharedTermDetail['related'][number])=><button type="button" class="topic-lens-chip" onClick={()=>selectRelated(item.term)}>{item.term} · {item.count}</button>}</For></div>
              <Show when={!detail()?.related.length}><p class="topic-lens-muted">{t('detailNoRelated')}</p></Show>
            </div>
          </Show>
          <div class="topic-radar-evidence">
            <For each={term.evidence}>{(ref:{peerId:string, mid:number})=><div class="topic-lens-source-actions"><button type="button" class="topic-lens-chip" disabled={sourceBusy()} onClick={()=>openEvidence(ref.peerId, ref.mid)} aria-label={t('sourceNamedAria', {chat:chatLabel(ref.peerId), id:ref.mid})}><bdi>{t('sourceNamedLabel', {chat:chatLabel(ref.peerId), id:ref.mid})}</bdi></button>
              <ResultFollowUpButton peerId={Number(ref.peerId) as PeerId} mid={ref.mid} locale={locale()} disabled={sourceBusy()} chatLabel={chatLabel(ref.peerId)} onSourceOpened={props.onSourceOpened}/>
            </div>}</For>
          </div>
        </details>}</For>
      </div>
      <Show when={!report()!.terms.length}><p class="topic-lens-muted">{t('radarEmpty')}</p></Show>
    </Show>
  </div>;
}
