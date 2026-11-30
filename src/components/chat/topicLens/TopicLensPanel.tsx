import {forgetTopicPosition, previousTopicPosition, trackTopicNavigation, type TopicPosition} from './returnPosition';
import {committedInput, composingKey} from './composedInput';
import {topicSearchText} from '../documentSearchText';
import {topicGroupAllowsContent, topicMessageAllowsContent} from './contentProtection';
/*
 * Topic Lens — original optional Telegram Web K client contribution
 * SPDX-License-Identifier: GPL-3.0-only
 * Deliberately local-only, opt-in, and platform-branded.
 */
import type Chat from '@components/chat/chat';
import ResultFollowUpButton from './ResultFollowUpButton';
import rootScope from '@lib/rootScope';
import apiManagerProxy from '@lib/apiManagerProxy';
import {createEffect, createMemo, createSignal, For, onCleanup, Show} from 'solid-js';
import {subscribeOn} from '@helpers/solid/subscribeOn';
import {replayTopicAnalysis, type TopicAnalysis, type TopicResult, type ClassifiedMessage, type TopicId, type IndexedMessage} from './model';
import CrossChatRadarPanel from './CrossChatRadarPanel';
import {topicCopy, topicLabel, type CopyKey} from './locale';
import {sampleTopicHistory, type HistorySampleScope} from './historySampling';
import {verifyTopicAnalysis} from './topicReportGuard';
import {awaitScopedOperation, nativeHistoryBudget} from './crossChatController';
import {filterTopicResults, MAX_RESULT_QUERY, MAX_PERSONAL_QUERY, parsePersonalPreviewFilter, type PersonalPreviewFilter, type PersonalMatchMode, addPersonalView, removePersonalView, MAX_PERSONAL_NAME, MAX_PERSONAL_VIEWS, type NamedPersonalView} from './resultView';
import {hotReloadGuard} from '@lib/solidjs/hotReloadGuardProvider';
import {allowTopicSource, verifyTopicSource} from './verifyTopicSource';
import {readNativeSource} from '../sourcebound/nativeSource';
import getServerMessageId from '@appManagers/utils/messageId/getServerMessageId';
import {nativeSourceGate} from '../sourcebound/sourceRef';
import './topicLens.scss';

type Props = {peerId: PeerId, chat: Chat};
type State = 'idle' | 'loading' | 'complete' | 'empty' | 'error' | 'stale' | 'returnEnded';
const MAX_MESSAGES = 500;
let topicPanelCounter = 0;

// Keep the desktop popover beside group search even when the launcher is at a viewport edge.
function fitSearchPanel(element: HTMLElement) {
  const fit = () => {
    const host = element.offsetParent;
    if(!(host instanceof HTMLElement) || getComputedStyle(element).position !== 'absolute') return;
    const rtl = getComputedStyle(element).direction === 'rtl';
    const anchor = host.getBoundingClientRect();
    const width = element.offsetWidth;
    const viewport = document.documentElement.clientWidth;
    const margin = 8;
    const preferred = rtl ? anchor.right - width - 4 : anchor.left + 4;
    const left = Math.max(margin, Math.min(preferred, viewport - width - margin));
    const offset = rtl ? anchor.right - width - left : left - anchor.left;
    element.style.setProperty('--topic-lens-anchor-offset', offset + 'px');
  };
  const observer = new ResizeObserver(fit);
  observer.observe(element);
  if(element.parentElement) observer.observe(element.parentElement);
  window.addEventListener('resize', fit);
  queueMicrotask(fit);
  onCleanup(() => {observer.disconnect();window.removeEventListener('resize', fit);});
}

export default function TopicLensPanel(props: Props) {
  const panelId = `topic-lens-panel-${++topicPanelCounter}`;
  let launchButton: HTMLButtonElement | undefined;
  const [open, setOpen] = createSignal(false);
  const [radarOpen, setRadarOpen] = createSignal(false);
  const [locale, setLocale]=createSignal(document.documentElement.lang||navigator.language||'en');
  const t=(key:CopyKey, vars:Record<string, string|number>={})=>topicCopy(locale(), key, vars);
  subscribeOn(rootScope)('language_change', (code)=>setLocale(code));
  subscribeOn(rootScope)('language_apply', ()=>setLocale(document.documentElement.lang||navigator.language||'en'));
  const [state, setState] = createSignal<State>('idle');
  const [analysis, setAnalysis] = createSignal<TopicAnalysis>();
  const [selected, setSelected] = createSignal<TopicId | 'other' | 'all'>('all');
  const [query, setQuery]=createSignal('');
  let queryRevision = 0;
  const editingQuery = () => { queryRevision++; };
  const commitQuery = (value: string) => {
    if(value !== query()) editingQuery();
    setQuery(value.slice(0, MAX_RESULT_QUERY));
  };
  let queryInput:HTMLInputElement|undefined;
  const clearQuery=()=>{commitQuery('');queryInput?.focus();};
  const [personalDraft, setPersonalDraft]=createSignal('');
  const [personalMode, setPersonalMode]=createSignal<PersonalMatchMode>('any');
  const [personal, setPersonal]=createSignal<PersonalPreviewFilter|null>(null);
  const [personalError, setPersonalError]=createSignal(false);
  let personalInput:HTMLInputElement|undefined;
  const applyPersonal=()=>{try {setPersonal(parsePersonalPreviewFilter(personalDraft(), personalMode()));setPersonalError(false);} catch{setPersonalError(true);personalInput?.focus();}};
  const [personalViews, setPersonalViews]=createSignal<readonly NamedPersonalView[]>([]);
  const [viewName, setViewName]=createSignal('');
  const [viewError, setViewError]=createSignal(false);
  let viewNameInput:HTMLInputElement|undefined;
  const clearPersonal=()=>{setPersonal(null);setPersonalDraft('');setPersonalMode('any');setPersonalError(false);};
  const clearViews=()=>{setPersonalViews([]);setViewName('');setViewError(false);};
  const saveView=()=>{try {setPersonalViews(addPersonalView(personalViews(), viewName(), personalDraft(), personalMode()));setViewName('');setViewError(false);} catch{setViewError(true);viewNameInput?.focus();}};
  const selectView=(view:NamedPersonalView)=>{setPersonal(view.filter);setPersonalDraft(view.filter.terms.join(','));setPersonalMode(view.filter.mode);setPersonalError(false);};
  const deleteView=(view:NamedPersonalView)=>{setPersonalViews(removePersonalView(personalViews(), view.key));viewNameInput?.focus();};
  const visibleResults=createMemo(()=>filterTopicResults(analysis()?.messages||[], selected(), query(), personal()));
  const matchesAcrossTopics = () => selected() !== 'all' && !!query().trim()
    && filterTopicResults(analysis()?.messages || [], 'all', query(), personal()).length > 0;
  const pageSize = 30;
  const [page, setPage] = createSignal(0);
  const pageCount = () => Math.ceil(visibleResults().length / pageSize);
  const pageResults = () => visibleResults().slice(page() * pageSize, (page() + 1) * pageSize);
  createEffect(() => { visibleResults(); setPage(0); });
  let resultList: HTMLDivElement | undefined;
  let cancelScanButton: HTMLButtonElement | undefined;
  let missingNotice: HTMLParagraphElement | undefined;
  let panel: HTMLElement | undefined;
  const [lastOpenedMid, setLastOpenedMid] = createSignal<number>();
  const [missingOriginal, setMissingOriginal] = createSignal(false);
  const previousPosition = () => previousTopicPosition(props.peerId);
  // A fold or rotation can move a focused row outside one of the nested scroll areas.
  createEffect(() => {
    const mid = lastOpenedMid();
    if(mid === undefined) return;
    const row = resultList?.querySelector<HTMLButtonElement>(`[data-topic-mid="${mid}"]`);
    if(!row) return;
    const events = new AbortController();
    const options = {signal:events.signal, passive:true};
    let frame = 0;
    const stop = () => {
      events.abort();
      cancelAnimationFrame(frame);
    };
    const align = () => {
      cancelAnimationFrame(frame);
      frame = requestAnimationFrame(() => {
        if(document.activeElement === row) row.scrollIntoView({block:'nearest', inline:'nearest', behavior:'instant'});
      });
    };
    window.addEventListener('resize', align, options);
    window.visualViewport?.addEventListener('resize', align, options);
    panel?.addEventListener('wheel', stop, options);
    panel?.addEventListener('touchmove', stop, options);
    onCleanup(stop);
  });
  const focusInitialAction = () => panel?.querySelector<HTMLButtonElement>('.topic-lens-resume, .topic-lens-primary')?.focus();
  function togglePanel(event: MouseEvent) {
    if(open()) {dismiss();return;}
    setOpen(true);
    if(event.detail === 0) queueMicrotask(() => {
      if(!open() || document.activeElement !== launchButton) return;
      focusInitialAction();
    });
  }
  function changePage(next: number) {
    if(next < 0 || next >= pageCount()) return;
    setPage(next);
    resultList?.querySelector<HTMLButtonElement>('.topic-lens-result')?.focus();
  }
  const [classifying, setClassifying]=createSignal(false);
  const [timedOut, setTimedOut]=createSignal(false);
  const [protectedChat, setProtectedChat]=createSignal(false);
  const [historyBusy, setHistoryBusy]=createSignal(false);
  const [loaded, setLoaded] = createSignal(0);
  const [historyScope, setHistoryScope] = createSignal<HistorySampleScope|null>(null);
  let generation = 0;
  let inFlightReturn: TopicPosition | undefined;
  const [networkUnavailable, setNetworkUnavailable] = createSignal(false);
  let dataPeer = String(props.peerId);
  let dataAccount = String(rootScope.myId);
  let worker: Worker | undefined;
  let pendingHistory: AbortController | undefined;
  let pendingNavigation: AbortController | undefined;
  const [sourceGone, setSourceGone]=createSignal(false);
  const [sourceBusy, setSourceBusy]=createSignal(false);
  const [sourcePending, setSourcePending]=createSignal(false);
  let rejectPending: ((reason?: unknown)=>void) | undefined;
  let workerTimeout: ReturnType<typeof setTimeout> | undefined;

  const closeWorker = () => {
    if(workerTimeout !== undefined) clearTimeout(workerTimeout);
    workerTimeout = undefined;
    const current=worker;worker=undefined;
    if(current) {current.onmessage=null;current.onerror=null;current.onmessageerror=null;current.terminate();}
    const reject = rejectPending; rejectPending = undefined;
    reject?.(new Error('topic_cancelled'));
  };
  const classifyOffThread = (items: IndexedMessage[], peerId: string, token: number): Promise<TopicAnalysis> => {
    return new Promise<TopicAnalysis>((resolve, reject) => {
      const instance = new Worker(new URL('./topicLens.worker.ts', import.meta.url), {type: 'module'});
      worker = instance;
      rejectPending = reject;
      const settle = (error?: Error, value?: TopicAnalysis) => {
        if(instance !== worker) return;
        if(workerTimeout !== undefined) clearTimeout(workerTimeout);
        workerTimeout = undefined;
        worker = undefined; rejectPending = undefined;
        instance.onmessage=null;instance.onerror=null;instance.onmessageerror=null;instance.terminate();
        if(error) reject(error);
        else if(value) resolve(value);
        else reject(new Error('topic_classification_failed'));
      };
      workerTimeout = setTimeout(() => settle(new Error('topic_classification_timeout')), 15000);
      instance.onmessage = (event: MessageEvent<{id: number, ok: boolean, analysis?: TopicAnalysis}>) => {
        if(event.data?.id !== token || instance !== worker) return;
        settle(event.data.ok && event.data.analysis ? undefined : new Error('topic_classification_failed'), event.data.analysis);
      };
      instance.onerror = () => settle(new Error('topic_worker_unavailable'));
      instance.onmessageerror = () => settle(new Error('topic_classification_failed'));
      try { instance.postMessage({id:token, messages:items, peerId}); }
      catch{ settle(new Error('topic_worker_post_failed')); }
    });
  };

  const clear = () => {
    inFlightReturn = undefined;
    setNetworkUnavailable(false);
    generation++;
    pendingNavigation?.abort();pendingNavigation=undefined;setSourceBusy(false);
    pendingHistory?.abort();pendingHistory=undefined;
    closeWorker();
    setSourcePending(false);setSourceGone(false);
    setAnalysis(undefined);setMissingOriginal(false);setLastOpenedMid(undefined);
    setLoaded(0);setClassifying(false);setProtectedChat(false);setTimedOut(false);setHistoryBusy(false);
    setHistoryScope(null);
    setSelected('all');setQuery('');clearPersonal();clearViews();
    setState('idle');
  };
  const hidePanel = () => {clear();setRadarOpen(false);setOpen(false);};
  const dismiss = () => {forgetTopicPosition(props.peerId);hidePanel();};
  const invalidate = () => {
    if(!open() || state() === 'idle' || state() === 'stale') return;
    clear();
    setState('stale');
  };
  const endReturn = () => {
    clear();
    setState('returnEnded');
    queueMicrotask(() => {
      if(open() && state() === 'returnEnded') panel?.querySelector<HTMLElement>('.topic-lens-outcome')?.focus();
    });
  };
  createEffect(() => {
    const available = previousPosition();
    if(inFlightReturn && inFlightReturn !== available) endReturn();
  });
  window.addEventListener('pagehide', dismiss);
  onCleanup(()=>window.removeEventListener('pagehide', dismiss));
  let mounted = true;
  onCleanup(() => {mounted = false; clear();});
  // Upstream typed events: no server polling or third-party message collection.
  // A source mutation invalidates stale UI and clears the worker's message copy.
  subscribeOn(rootScope)('message_edit', ({peerId}) => {
    if(String(peerId) === dataPeer) invalidate();
  });
  subscribeOn(rootScope)('history_delete', ({peerId}) => {
    if(String(peerId) === dataPeer) invalidate();
  });
  subscribeOn(rootScope)('peer_history_flush', ({peerId}) => {
    if(String(peerId) === dataPeer) invalidate();
  });
  subscribeOn(rootScope)('chat_update', id=>{
    const peer=id.toPeerId(true);
    if(String(peer) === dataPeer && !topicGroupAllowsContent(apiManagerProxy.getPeer(peer))) invalidate();
  });
  subscribeOn(rootScope)('history_forbidden', (peerId) => {
    if(String(peerId) === dataPeer) invalidate();
  });
  // `rootScope.myId` is a mutable property, not a Solid signal. A createEffect
  // that reads it alone is insufficient for cross-account privacy isolation.
  // Upstream emits account_switched before the new account's mirrors may be read.
  subscribeOn(rootScope)('account_switched', () => dismiss());
  subscribeOn(rootScope)('user_auth', () => {
    if(String(rootScope.myId) !== dataAccount) dismiss();
  });
  subscribeOn(rootScope)('state_cleared', () => dismiss());
  subscribeOn(rootScope)('logging_out', () => dismiss());
  createEffect(() => {
    const currentPeer = String(props.peerId);
    const currentAccount = String(rootScope.myId);
    if(currentPeer !== dataPeer || currentAccount !== dataAccount) {
      dataPeer = currentPeer;
      dataAccount = currentAccount;
      dismiss();
    }
  });

  const [forumLabels, setForumLabels] = createSignal<ReadonlyMap<number, string>>(new Map());
  createEffect(() => {
    const peerId = props.peerId;
    const group = apiManagerProxy.getPeer(peerId);
    const byMessage = new Map<number, number>();
    if(open() && !radarOpen() && state() === 'complete' && group?._ === 'channel' && group.pFlags.forum) {
      for(const {mid} of pageResults()) {
        const source = readNativeSource({peerId, mid}, allowTopicSource);
        if(source?.threadId) byMessage.set(mid, source.threadId);
      }
    }
    const prefix = (threadId: number) => t('forumTopicNumber', {id:getServerMessageId(threadId)});
    const labels = new Map([...byMessage].map(([mid, id]) => [mid, prefix(id)]));
    setForumLabels(labels);
    if(!byMessage.size) return;
    let active = true;
    onCleanup(() => {active=false;});
    // getForumTopic reads the local dialogs cache. It does not reload missing topics.
    const ids = [...new Set(byMessage.values())];
    const lookups = ids.map(async(id) => {
      try {
        const topic = await rootScope.managers.dialogsStorage.getForumTopic(peerId, id);
        if(topic?._ === 'forumTopic') return [id, topic.title] as const;
      } catch{
        // A cache miss leaves the numeric topic label available.
      }
      return [id, ''] as const;
    });
    void Promise.all(lookups).then(entries => {
      if(!active || !open() || dataAccount!==String(rootScope.myId) || !topicGroupAllowsContent(apiManagerProxy.getPeer(peerId))) return;
      const titles=new Map(entries);
      const named=new Map(labels);
      for(const [mid, id] of byMessage) {
        const title=titles.get(id)?.trim();
        if(title) named.set(mid, title);
      }
      setForumLabels(named);
    });
  });

  async function scan(position?: TopicPosition) {
    if(state() === 'loading') return;
    if(position && previousPosition() !== position) {endReturn();return;}
    if(!position) forgetTopicPosition(props.peerId);
    const fromKeyboard = panel?.contains(document.activeElement) && document.activeElement?.matches(':focus-visible');
    clear();
    inFlightReturn = position;
    setState('loading');
    if(fromKeyboard) cancelScanButton?.focus();
    const token = ++generation;
    const historyController = new AbortController();
    pendingHistory = historyController;
    dataPeer = String(props.peerId);
    const currentAccount = String(rootScope.myId);
    dataAccount = currentAccount;
    try {
      // Limit by distinct observed history IDs, rather than readable text count.
      // This discloses media-only/cache-miss messages and avoids 500-text-item bias.
      const sampled=await sampleTopicHistory({
        peerId:dataPeer,
        signal:historyController.signal,
        sampleLimit:MAX_MESSAGES,
        assertActive:()=>{
          if(!topicGroupAllowsContent(apiManagerProxy.getPeer(props.peerId))) throw new Error('protected_chat');
          if(token!==generation || dataPeer!==String(props.peerId) ||
             currentAccount!==String(rootScope.myId)) throw new Error('topic_cancelled');
        },
        onProgress:setLoaded,
        loadPage:({offsetId, addOffset, limit})=>nativeHistoryBudget.run(()=>rootScope.managers.appMessagesManager.getHistory({
          peerId:props.peerId, offsetId, addOffset, limit
        })),
        getCachedMessage:(mid)=>{
          const raw=apiManagerProxy.getMessageByPeer(props.peerId, mid);
          if(!raw || raw._!=='message' || raw.peerId!==props.peerId || !topicMessageAllowsContent(raw)) return undefined;
          return {mid:raw.mid, peerId:String(raw.peerId), message:topicSearchText(raw), date:raw.date};
        }
      });
      if(token!==generation || dataPeer!==String(props.peerId) ||
         currentAccount!==String(rootScope.myId)) return;
      setHistoryScope(sampled.scope);
      const items=sampled.messages;
      setClassifying(true);
      // History has passed the current chat's access checks. A missing worker file need
      // not invalidate it. Replay uses the same classifier and yields between batches.
      const workerReport = navigator.onLine === false ? undefined : await classifyOffThread(items, dataPeer, token).catch((error: Error): undefined => {
        if(error.message !== 'topic_worker_unavailable') throw error;
        return undefined;
      });
      if(token !== generation || dataPeer!==String(props.peerId) ||
         dataAccount!==currentAccount || currentAccount !== String(rootScope.myId)) return;
      if(!topicGroupAllowsContent(apiManagerProxy.getPeer(props.peerId))) throw new Error('protected_chat');
      const result = workerReport ?? await replayTopicAnalysis(items, dataPeer, historyController.signal);
      if(workerReport && !await verifyTopicAnalysis(workerReport, items, dataPeer, historyController.signal)) throw new Error('invalid_topic_worker_report');
      if(token !== generation || dataPeer !== String(props.peerId) || currentAccount !== String(rootScope.myId)) return;
      if(!topicGroupAllowsContent(apiManagerProxy.getPeer(props.peerId))) throw new Error('protected_chat');
      if(position && previousPosition() !== position) {endReturn();return;}
      inFlightReturn = undefined;
      if(position) forgetTopicPosition(props.peerId);
      const stayedOnCancel = fromKeyboard && document.activeElement === cancelScanButton;
      setClassifying(false);setAnalysis(result);
      setState(result.messages.length ? 'complete' : 'empty');
      if(!result.messages.length && (position || stayedOnCancel)) panel?.querySelector<HTMLElement>('.topic-lens-outcome')?.focus();
      if(!position && result.messages.length && stayedOnCancel) panel?.querySelector<HTMLElement>('.topic-lens-scope summary')?.focus();
      if(position && result.messages.length) {
        setSelected(position.topic);
        setQuery(position.query);
        setPersonal(position.personal);
        setPersonalDraft(position.personal?.terms.join(', ') || '');
        setPersonalMode(position.personal?.mode || 'any');
        queueMicrotask(() => {
          if(token !== generation || !open() || state() !== 'complete') return;
          const index = visibleResults().findIndex(row => row.mid === position.mid);
          const lastPage = Math.max(0, pageCount() - 1);
          setPage(index >= 0 ? Math.floor(index / pageSize) : Math.min(position.page, lastPage));
          if(index < 0) {
            setMissingOriginal(true);
            missingNotice?.focus();
          } else {
            setLastOpenedMid(position.mid);
            resultList?.querySelector<HTMLButtonElement>(`[data-topic-mid="${position.mid}"]`)?.focus();
          }
        });
      }
    } catch(error) {
      if(token === generation) {
        inFlightReturn = undefined;
        const message = (error as Error)?.message;
        const type = (error as {type?: string})?.type;
        const network = type === 'NETWORK_BAD_REQUEST' || type === 'NETWORK_BAD_RESPONSE';
        const timeout = message === 'topic_history_timeout' || message === 'topic_classification_timeout';
        const busy = message === 'native_history_busy';
        if(position && !(network || timeout || busy)) forgetTopicPosition(props.peerId);
        setNetworkUnavailable(network);setTimedOut(timeout);setHistoryBusy(busy);
        setClassifying(false);setProtectedChat(message==='protected_chat');
        setHistoryScope(null);setLoaded(0);setAnalysis(undefined);
        const stayedOnCancel = fromKeyboard && document.activeElement === cancelScanButton;
        setState('error');
        if(position || stayedOnCancel) panel?.querySelector<HTMLElement>('.topic-lens-outcome')?.focus();
      }
    } finally {
      if(pendingHistory === historyController)pendingHistory = undefined;
    }
    // Text stays in this short-lived view/Worker; nothing is sent to BWL or other servers.
  }

  async function jumpToMessage(mid: number) {
    if(sourceBusy()||state()!=='complete') return;
    if(nativeSourceGate.isPending()) {setSourcePending(true);return;}
    setSourcePending(false);
    const revision = queryRevision;
    const peerAtClick=props.peerId;
    const accountAtClick=String(rootScope.myId);
    const token=generation;
    if(dataPeer !== String(peerAtClick) || dataAccount !== accountAtClick) {dismiss();return;}
    if(!analysis()?.messages.some((item) => item.mid === mid)) return;
    const request=new AbortController();pendingNavigation=request;setSourceBusy(true);
    const deadline = performance.now() + 8000;
    let pendingReturn: ReturnType<typeof trackTopicNavigation> | undefined;
    const current = () => !request.signal.aborted && revision === queryRevision && token === generation &&
      accountAtClick === String(rootScope.myId) && dataPeer === String(props.peerId) && pageResults().some(row => row.mid === mid);
    try {
      await awaitScopedOperation(async() => {
        const source = await verifyTopicSource(peerAtClick, mid, current);
        if(!source || !current()) throw new Error('topic_source_unavailable');
        await nativeSourceGate.run(current, async() => {
          const navigation = trackTopicNavigation({peerId:peerAtClick, account:accountAtClick,
            mid, page:page(), topic:selected(), query:query(), personal:personal()});
          pendingReturn = navigation;
          try {
            if(source.threadId && source.threadId !== props.chat.threadId) {
              await hotReloadGuard.appImManager.open({peerId:peerAtClick, lastMsgId:mid, threadId:source.threadId});
            } else {
              await props.chat.setMessageId({lastMsgId:mid, lastMsgPeerId:peerAtClick});
            }
            if(performance.now() < deadline && (!mounted || current())) navigation.confirm();
            else navigation.cancel();
          } catch(error) {
            navigation.cancel();
            throw error;
          }
        });
      }, request.signal, 8000);
      // Navigation can finish after the selection, account or chat changed.
      if(revision!==queryRevision || token!==generation || dataPeer!==String(props.peerId) ||
         accountAtClick!==String(rootScope.myId)) return;
      hidePanel();
    } catch{
      if(mounted) pendingReturn?.cancel();
      if(revision===queryRevision && token===generation && accountAtClick===String(rootScope.myId) &&
         dataPeer===String(props.peerId)) {
        if(!pageResults().some(row => row.mid === mid)) return;
        const pending=nativeSourceGate.isPending();clear();setSourcePending(pending);setSourceGone(!pending);setState('error');
      }
    } finally {if(pendingNavigation===request) {pendingNavigation=undefined;setSourceBusy(false);}}
  }

  const coverageText = () => {
    const result=analysis(); if(!result) return '';
    const from=result.scope.fromDate?new Date(result.scope.fromDate*1000).toLocaleString(locale()):t('missingStart');
    const through=result.scope.throughDate?new Date(result.scope.throughDate*1000).toLocaleString(locale()):t('missingEnd');
    const scope=historyScope();
    const clipped=result.scope.truncatedBodies?t('truncated', {count:result.scope.truncatedBodies}):'';
    const coverage=t('coverage', {count:result.scope.processed, unique:result.scope.unique, from, through, partial:clipped});
    return coverage+(scope?t('topicObserved', {observed:scope.observedMessages,
      excluded:scope.excludedMessages,
      status:scope.partial?t('topicPartial'):t('topicReachedEnd')}):'');
  };

  return <div class="topic-lens-root">
    <button type="button" class="topic-lens-launch"
      ref={launchButton} aria-expanded={open()} aria-controls={panelId} aria-label={t('topicsAria')}
      onClick={togglePanel}>
      {t('topics')}
    </button>
    <Show when={open()}>
      <section ref={(element) => {panel=element;fitSearchPanel(element);}} id={panelId} class="topic-lens-panel" aria-label={t('topicsAria')}
        onKeyDown={(event: KeyboardEvent) => {
          if(event.key !== 'Escape') return;
          event.stopPropagation();
          if(composingKey(event)) return;
          event.preventDefault();
          dismiss();
          launchButton?.focus();
        }}>
        <header class="topic-lens-head">
          <div><strong>{t('topics')}</strong><small>{t('chatPrivate')}</small></div>
          <button type="button" class="topic-lens-close" aria-label={t('topicsClose')} onClick={()=>{dismiss();launchButton?.focus();}}>×</button>
        </header>
        <p class="topic-lens-disclosure">{t('disclosure')}</p>
        <Show when={radarOpen()}><CrossChatRadarPanel initialPeerId={props.peerId} chat={props.chat} onBack={()=>setRadarOpen(false)} onSourceOpened={dismiss}/></Show>
        <Show when={!radarOpen()}>
        <Show when={state() === 'idle'}>
          <Show when={previousPosition()}>
            <button type="button" class="topic-lens-secondary topic-lens-resume" onClick={() => {
              const position=previousPosition();
              if(position) void scan(position);
            }}>{t('returnResults')}</button>
          </Show>
          <button type="button" class="topic-lens-primary" onClick={()=>void scan()}>{t(previousPosition()?'newSearch':'analyze')}</button>
          <small class="topic-lens-muted">{t('limit')}</small>
        </Show>
        <Show when={state() === 'loading'}>
          <div role="status" class="topic-lens-info">{classifying()?t('classifying'):t('loading', {count:loaded()})}</div>
          <button type="button" ref={cancelScanButton} class="topic-lens-secondary" onClick={()=>{clear();focusInitialAction();}}>{t('cancel')}</button>
        </Show>
        <Show when={state() === 'returnEnded'}>
          <p tabindex="-1" role="status" class="topic-lens-info topic-lens-outcome">{t('returnEnded')}</p>
          <button type="button" class="topic-lens-secondary" onClick={()=>void scan()}>{t('newSearch')}</button>
        </Show>
        <Show when={state() === 'stale'}>
          <p role="status" class="topic-lens-info">{t('stale')}</p>
          <button type="button" class="topic-lens-secondary" onClick={()=>void scan(previousPosition())}>{t(previousPosition()?'retryReturn':'retry')}</button>
        </Show>
        <Show when={state() === 'error'}>
          <p tabindex="-1" role="alert" class="topic-lens-info topic-lens-outcome">{t(protectedChat()?'protectedChat':sourcePending()?'sourcePending':sourceGone()?'sourceUnavailable':networkUnavailable()?'returnNetwork':historyBusy()?'historyBusy':timedOut()?'analysisTimeout':'error')}</p>
          <button type="button" class="topic-lens-secondary" onClick={()=>void scan(previousPosition())}>{t(previousPosition()?'retryReturn':'restart')}</button>
        </Show>
        <Show when={(state() === 'error' || state() === 'stale') && previousPosition()}>
          <button type="button" class="topic-lens-secondary" onClick={()=>void scan()}>{t('newSearch')}</button>
        </Show>
        <Show when={state() === 'empty'}>
          <p tabindex="-1" role="status" class="topic-lens-info topic-lens-outcome">{t('empty')}
            <Show when={historyScope()?.observedMessages}>{' '}{t('emptyObserved', {
              observed:historyScope()!.observedMessages, excluded:historyScope()!.excludedMessages
            })}</Show>
          </p>
          <button type="button" class="topic-lens-secondary" onClick={clear}>{t('reset')}</button>
        </Show>
        <Show when={state() === 'complete' && analysis()}>
          <Show when={sourcePending()}><p role="status" class="topic-lens-info">{t('sourcePending')}</p></Show>
          <details class="topic-lens-scope"><summary>{t('scopeSummary', {count:analysis()!.scope.processed})}</summary>
            <div class="topic-lens-coverage">{coverageText()}</div>
          </details>
          <div class="topic-lens-chips" role="group" aria-label={t('filter')}>
            <button class="topic-lens-chip" aria-pressed={selected()==='all'} onClick={() => setSelected('all')}>{t('all')} {analysis()?.scope.processed}</button>
            <For each={analysis()?.results}>{(item: TopicResult) =>
              <button class="topic-lens-chip" aria-pressed={selected()===item.id} onClick={()=>setSelected(item.id)}>{topicLabel(locale(), item.id, item.label)} {item.count}</button>
            }</For>
          </div>
          <div class="topic-lens-search-tools">
            <label>{t('previewSearch')}<input ref={queryInput} type="search" maxlength={MAX_RESULT_QUERY} autocomplete="off" value={query()} {...committedInput(commitQuery, editingQuery)}/></label>
            <button type="button" class="topic-lens-secondary" disabled={!query()} onClick={clearQuery}>{t('clearQuery')}</button>
          </div>
          <details class="topic-lens-personal">
            <summary>{t('personalFilter')}<Show when={personal()}><small> · {t('personalActive')}</small></Show></summary>
            <p class="topic-lens-muted">{t('personalDisclosure')}</p>
            <div class="topic-lens-search-tools">
              <label>{t('personalPhrases')}<input ref={personalInput} type="text" maxlength={MAX_PERSONAL_QUERY} autocomplete="off" value={personalDraft()} {...committedInput(value => {setPersonalDraft(value);setPersonalError(false);})}/></label>
              <label>{t('personalMode')}<select value={personalMode()} onChange={(event:Event)=>{setPersonalMode((event.currentTarget as HTMLSelectElement).value as PersonalMatchMode);setPersonalError(false);}}><option value="any">{t('personalAny')}</option><option value="all">{t('personalAll')}</option></select></label>
              <button type="button" class="topic-lens-secondary" onClick={applyPersonal}>{t('personalApply')}</button>
              <button type="button" class="topic-lens-secondary" onClick={()=>{clearPersonal();personalInput?.focus();}}>{t('personalClear')}</button>
            </div>
            <Show when={personalError()}><p role="alert" class="topic-lens-info">{t('personalInvalid')}</p></Show>
            <Show when={personal()}><p class="topic-lens-muted">{t('personalApplied', {mode:t(personal()!.mode==='all'?'personalAll':'personalAny'), count:personal()!.terms.length})}</p></Show>
            <div class="topic-lens-saved-views">
              <strong>{t('viewTitle', {count:personalViews().length, max:MAX_PERSONAL_VIEWS})}</strong>
              <p class="topic-lens-muted">{t('viewDisclosure')}</p>
              <div class="topic-lens-search-tools">
                <label>{t('viewName')}<input ref={viewNameInput} maxlength={MAX_PERSONAL_NAME} autocomplete="off" value={viewName()} {...committedInput(value => {setViewName(value);setViewError(false);})}/></label>
                <button type="button" class="topic-lens-secondary" disabled={personalViews().length>=MAX_PERSONAL_VIEWS} onClick={saveView}>{t('viewSave')}</button>
              </div>
              <Show when={viewError()}><p role="alert" class="topic-lens-info">{t('viewInvalid')}</p></Show>
              <For each={personalViews()}>{(view:NamedPersonalView)=><div class="topic-lens-saved-row">
                <button type="button" class="topic-lens-secondary" onClick={()=>selectView(view)}>{view.name}</button>
                <button type="button" class="topic-lens-secondary" aria-label={t('viewDeleteName', {name:view.name})} onClick={()=>deleteView(view)}>{t('viewDelete')}</button>
              </div>}</For>
            </div>
          </details>
          <p role="status" class="topic-lens-muted">{t('visibleMessages', {shown:visibleResults().length, total:analysis()!.scope.processed})}</p>
          <Show when={!visibleResults().length}>
            <Show when={matchesAcrossTopics()} fallback={<>
              <p class="topic-lens-info">{t('noMatches')}</p>
              <button type="button" class="topic-lens-secondary" onClick={()=>{
                setSelected('all');clearPersonal();clearQuery();
              }}>{t('showSample')}</button>
            </>}>
              <p class="topic-lens-info">{t('otherTopicMatches')}</p>
              <button type="button" class="topic-lens-secondary" onClick={()=>{
                setSelected('all');queryInput?.focus();
              }}>{t('searchAcrossTopics')}</button>
            </Show>
          </Show>
          <Show when={sourceBusy()}><p role="status" class="topic-lens-info">{t('sourceOpening')}</p></Show>
          <Show when={missingOriginal()}><p ref={missingNotice} tabindex="-1" role="status" class="topic-lens-info">{t('returnMissing')}</p></Show>
          <div class="topic-lens-results" ref={resultList} role="list" aria-busy={sourceBusy()} aria-label={t('resultAria')}>
            <For each={pageResults()}>{(item: ClassifiedMessage) =>
              <div role="listitem" class="topic-lens-source-actions">
                <button type="button" class="topic-lens-result" data-topic-mid={item.mid} disabled={sourceBusy()} onClick={()=>void jumpToMessage(item.mid)}>
                  <span class="topic-lens-result-title">{item.text}</span>
                  <small><Show when={lastOpenedMid()===item.mid}><strong class="topic-lens-last-opened">{t('lastOpened')}</strong> · </Show><Show when={forumLabels().get(item.mid)}>{label=><><bdi>{label()}</bdi> · </>}</Show>{t('messageId', {id:item.mid})} · {item.duplicate?t('duplicate'):t('sourceJump')}</small>
                </button>
                <ResultFollowUpButton peerId={props.peerId} mid={item.mid} locale={locale()} disabled={sourceBusy()} onSourceOpened={dismiss}/>
              </div>
            }</For>
          </div>
          <Show when={pageCount() > 1}>
            <nav class="topic-lens-pages" aria-label={t('resultPages')}>
              <button type="button" class="topic-lens-secondary" disabled={page()===0} onClick={()=>changePage(page()-1)}>{t('prevPage')}</button>
              <span role="status">{t('pageNumber', {page:page()+1, total:pageCount()})}</span>
              <button type="button" class="topic-lens-secondary" disabled={page()+1===pageCount()} onClick={()=>changePage(page()+1)}>{t('nextPage')}</button>
            </nav>
          </Show>
          <button type="button" class="topic-lens-secondary" onClick={clear}>{t('clear')}</button>
        </Show>
        </Show>
        <Show when={!radarOpen()}><button type="button" class="topic-lens-secondary" onClick={()=>{forgetTopicPosition(props.peerId);clear();setRadarOpen(true)}}>{t('shared')}</button></Show>
      </section>
    </Show>
  </div>;
}
