import {bindTaskDayRefresh} from '@components/chat/sourcebound/taskDayRefresh';
import {bindTaskSearch, guardTitleSave} from './titleComposition';
/* Sourcebound — client-only task sheet and list; no Bot API or finance execution. GPL-3.0-only. */
import Modes from '@config/modes';
import {followUpStorageKey} from '@lib/followUpLogout';
import rootScope from '@lib/rootScope';
import apiManagerProxy from '@lib/apiManagerProxy';
import {hotReloadGuard} from '@lib/solidjs/hotReloadGuardProvider';
import {createFollowUp, listFollowUps, updateFollowUp, editFollowUp, removeFollowUp, clearFollowUps, accountKey, sameTaskRevision, validDate} from './followUpStore';
import {createFollowUpStoragePolicy, projectFollowUps, runDeviceMutation, localTaskDay} from './followUpStoragePolicy';
import type {FollowUpStorageMode, FollowUpView} from './followUpStoragePolicy';
import {createBrowserStorageAccess} from './browserStorage';
import type {FollowUpTask} from './followUpStore';
import {nativeCopy} from '@components/nativeFeatureLocale';
import type {NativeCopyKey} from '@components/nativeFeatureLocale';
import {bindAccountDialogLifetime} from '@components/accountBoundDialog';
import {nativeSourceGate, waitForSourceOperation} from './sourceRef';
import {readNativeSource, verifyNativeSource, sourcePeerAllowsRead, type SourcePolicy} from './nativeSource';
import './sourcebound.scss';
const t=nativeCopy;
const TASKS_PER_PAGE = 30;
const storageAccess=createBrowserStorageAccess(window, Modes.test);
const storagePolicy=createFollowUpStoragePolicy({session:storageAccess.session.storage, device:storageAccess.device.storage, sessionAvailable:storageAccess.session.available, deviceAvailable:storageAccess.device.available, operations:{
  create:createFollowUp, list:listFollowUps, update:updateFollowUp, edit:editFollowUp, remove:removeFollowUp, clear:clearFollowUps
}});

// Access may be denied by browser policy. Do not silently downgrade durable writes.
const deviceLocks=(()=>{try {return window.navigator.locks;} catch{return undefined;}})();
const deviceWritable=storageAccess.device.available&&!!deviceLocks&&typeof deviceLocks.request==='function';
function mutateLocal(account:string, mode:'session'|'device', isCurrent:()=>boolean, work:()=>void, failed:(error:unknown)=>void) {
  if(!isCurrent()) return;
  if(mode==='session') {try {work();} catch(error) {if(isCurrent())failed(error);} return;}
  void runDeviceMutation(deviceLocks, followUpStorageKey(accountKey(account), Modes.test), isCurrent, work).catch(error=>{if(isCurrent())failed(error);});
}
let current: HTMLDialogElement | undefined;
const node = <K extends keyof HTMLElementTagNameMap>(tag:K, label?:string, className?:string) => {
  const el=document.createElement(tag);if(label!==undefined) el.textContent=label;
  if(className)el.className=className;return el;
};
// Bind to this composer only; Telegram can replace a dialog on an account change.
function fitFollowUpComposer(dialog: HTMLDialogElement) {
  const view = dialog.ownerDocument.defaultView ?? window;
  const viewport = view.visualViewport;
  let pending = 0;
  function fit() {
    pending = 0;
    const atNormalScale = !!viewport && Math.abs(viewport.scale - 1) <= .01;
    const available = atNormalScale && viewport.height > 0 ? viewport.height : view.innerHeight;
    const raised = atNormalScale && available < view.innerHeight - 2;
    dialog.classList.toggle('sourcebound-compose-compact', available <= 600);
    dialog.classList.toggle('sourcebound-compose-raised', raised);
    if(raised) {
      dialog.style.setProperty('--sourcebound-visible-height', available + 'px');
      dialog.style.setProperty('--sourcebound-occluded-bottom',
        Math.max(0, view.innerHeight - available - viewport.offsetTop) + 'px');
    } else {
      dialog.style.removeProperty('--sourcebound-visible-height');
      dialog.style.removeProperty('--sourcebound-occluded-bottom');
    }
  }
  function schedule() {
    if(!pending) pending = view.requestAnimationFrame(fit);
  }
  view.addEventListener('resize', schedule);
  viewport?.addEventListener('resize', schedule);
  viewport?.addEventListener('scroll', schedule);
  dialog.addEventListener('close', () => {
    view.removeEventListener('resize', schedule);
    viewport?.removeEventListener('resize', schedule);
    viewport?.removeEventListener('scroll', schedule);
    view.cancelAnimationFrame(pending);
  }, {once:true});
  fit();
}

function openDialog(title:string, ownerAccount:string):{dialog:HTMLDialogElement, body:HTMLElement, close:()=>void} {
  current?.close();current?.remove();
  const dialog=node('dialog', undefined, 'sourcebound-dialog');current=dialog;
  dialog.setAttribute('aria-label', title);
  const header=node('header', undefined, 'sourcebound-header');
  const heading=node('h2', title);
  const closeBtn=node('button', '×', 'sourcebound-close');closeBtn.type='button';closeBtn.setAttribute('aria-label', t('close'));
  const close=()=>{dialog.close();dialog.remove();if(current===dialog)current=undefined;};
  closeBtn.addEventListener('click', close);header.append(heading, closeBtn);
  const body=node('div', undefined, 'sourcebound-body');dialog.append(header, body);
  document.body.append(dialog);dialog.showModal();
  bindTaskDayRefresh(dialog, ()=>dialog.dispatchEvent(new Event('sourcebound-day-change')));
  const unbind=bindAccountDialogLifetime({
    expectedAccount:ownerAccount,
    readAccount:()=>String(rootScope.myId),
    subscribe:(event, listener)=>rootScope.addEventListener(event, listener),
    unsubscribe:(event, listener)=>rootScope.removeEventListener(event, listener),
    close
  });
  dialog.addEventListener('close', ()=>{unbind();dialog.remove();if(current===dialog)current=undefined;});
  return {dialog, body, close};
}
const rowButton=(text:string, onClick:()=>void)=>{const btn=node('button', text, 'sourcebound-action');btn.type='button';btn.addEventListener('click', onClick);return btn;};

let dateHintId = 0;
function checkDueDate(field:HTMLInputElement) {
  if(field.validity.valid && (!field.value || validDate(field.value))) return true;
  field.setAttribute('aria-invalid', 'true');
  const hint = field.ownerDocument.getElementById(field.getAttribute('aria-describedby') || '');
  if(hint) hint.hidden = false;
  field.focus();
  return false;
}
function dateShortcuts(field:HTMLInputElement) {
  const group=node('div', undefined, 'sourcebound-date-shortcuts');
  group.setAttribute('role', 'group');
  group.setAttribute('aria-label', t('dueDate'));
  field.max='9999-12-31';
  const hint=node('p', t('taskDateInvalid'), 'sourcebound-error');
  hint.id='sourcebound-date-hint-'+(++dateHintId);
  hint.hidden=true;
  field.setAttribute('aria-describedby', hint.id);
  field.addEventListener('input', ()=>{
    if(field.validity.valid && (!field.value || validDate(field.value))) {
      field.removeAttribute('aria-invalid');
      hint.hidden=true;
    }
  });
  for(const [offset, key] of [[0, 'taskToday'], [1, 'taskTomorrow'], [null, 'taskNoDueDate']] as const) {
    const button=rowButton(t(key), ()=>{
      if(field.readOnly || field.disabled) return;
      field.value=offset===null ? '' : localTaskDay(offset);
      field.dispatchEvent(new Event('input', {bubbles:true}));
    });
    const synchronize = () => button.setAttribute('aria-pressed', String(field.validity.valid && field.value === (offset===null ? '' : localTaskDay(offset))));
    field.addEventListener('input', synchronize);
    group.addEventListener('sourcebound-day-change', synchronize);
    synchronize();
    group.append(button);
  }
  group.append(hint);
  return group;
}

/** Called ONLY for a source message that the current authenticated client can see. */
export function openFollowUpTask({peerId, mid, threadId}:{peerId:PeerId, mid:number, threadId?:number}, allow?:SourcePolicy, onSourceOpened?:()=>void) {
  const account=String(rootScope.myId);
  if(!/^[1-9]\d{0,15}$/.test(account)||!Number.isSafeInteger(Number(account))) return;
  if(!Number.isSafeInteger(mid)||mid<=0||!peerId) return;
  const original = readNativeSource({peerId, mid, threadId}, allow);
  if(!original) return;
  const pointer = {peerId, mid, threadId:original.threadId};
  const {dialog, body, close}=openDialog(t('sourceTitle'), account);
  const isCurrent=()=>current===dialog&&dialog.open&&dialog.isConnected&&account===String(rootScope.myId);
  let sourceChanged=false;
  const onPeerLoss=(peer:PeerId)=>{
    if(peer!==peerId || !isCurrent()) return;
    sourceChanged=true;
    submit.disabled=true;
    error.textContent=t('draftSourceChanged');
  };
  const onChatUpdate=(id:ChatId)=>{
    if(id.toPeerId(true)===peerId && !readNativeSource(pointer, allow)) onPeerLoss(peerId);
  };
  const onFlush=(event:{peerId:PeerId})=>onPeerLoss(event.peerId);
  const onDelete=(event:{peerId:PeerId, msgs:Set<number>})=>{if(event.msgs.has(mid)) onPeerLoss(event.peerId);};
  const onEdit=(event:{peerId:PeerId, mid:number})=>{if(event.mid===mid) onPeerLoss(event.peerId);};
  const explanation=node('p', t('sourceDisclosure'), 'sourcebound-subtitle');
  if(!storageAccess.session.available)explanation.textContent+=' '+t('sourceMemoryOnly');
  const label=node('label', t('taskTitle'));const input=node('input');input.maxLength=140;input.value='';input.placeholder=t('taskTitlePlaceholder');input.required=true;
  const dateLabel=node('label', t('dueDateHint'));const due=node('input');due.type='date';
  const storageLabel=node('label', undefined, 'sourcebound-storage-choice');
  const storageCopy=node('span', undefined, 'sourcebound-storage-copy');storageCopy.append(node('span', t('rememberOnDevice')));
  const remember=node('input');remember.type='checkbox';remember.checked=false;
  const retentionHint = node('small', t('tabRetention'));
  retentionHint.id = 'sourcebound-retention-hint';
  retentionHint.setAttribute('aria-live', 'polite');
  remember.setAttribute('aria-describedby', retentionHint.id);
  remember.setAttribute('aria-label', t('rememberOnDevice'));
  remember.addEventListener('change', () => {
    retentionHint.textContent = t(remember.checked ? 'deviceRetention' : 'tabRetention');
  });
  storageCopy.append(retentionHint);
  storageLabel.append(remember, storageCopy);
  if(!storageAccess.device.available) {remember.disabled=true;storageCopy.append(node('small', t('sourceDeviceUnavailable')));}
  else if(!deviceWritable) {remember.disabled=true;storageCopy.append(node('small', t('sourceDeviceLockUnavailable')));}
  const error=node('p', undefined, 'sourcebound-error');error.setAttribute('role', 'alert');
  let saving=false;
  const submit=rowButton(t('saveTask'), async()=>{
    if(!isCurrent()||submit.disabled||saving) return;
    if(!checkDueDate(due)) return;
    const mode=remember.checked?'device':'session';
    if(nativeSourceGate.isPending()) {error.textContent=t('sourcePending');return;}
    const draft={peerId:String(peerId), mid, threadId:pointer.threadId, title:input.value, dueDate:due.value||null};
    saving=true;submit.disabled=true;error.textContent='';
    const stillCurrent=()=>isCurrent() && !sourceChanged;
    input.readOnly=due.readOnly=true;
    const canRemember=!remember.disabled;
    remember.disabled=true;
    const retry=(message:string)=>{
      saving=false;input.readOnly=due.readOnly=false;remember.disabled=!canRemember;
      error.textContent=message;submit.disabled=sourceChanged||!input.value.trim();
    };
    const checked=await verifyNativeSource(pointer, stillCurrent, allow);
    if(!stillCurrent()) return;
    if(!checked) {retry(t(nativeSourceGate.isPending()?'sourcePending':'sourceUnavailable'));return;}
    mutateLocal(account, mode, ()=>isCurrent()&&!sourceChanged, ()=>{
      // Revalidate after lock acquisition, not before waiting for it.
      if(!readNativeSource(pointer, allow)) {onPeerLoss(peerId);return;}
      storagePolicy.create(account, draft, mode);close();openFollowUpList(peerId, onSourceOpened);
    }, reason=>retry(t(reason instanceof Error && reason.message==='DEVICE_STORAGE_BUSY' ? 'taskDeviceBusy' : 'taskSaveFailed')));
  });
  submit.classList.add('sourcebound-save');submit.disabled=true;
  rootScope.addEventListener('chat_update', onChatUpdate);
  rootScope.addEventListener('history_forbidden', onPeerLoss);
  rootScope.addEventListener('peer_history_flush', onFlush);
  rootScope.addEventListener('history_delete', onDelete);
  rootScope.addEventListener('message_edit', onEdit);
  dialog.addEventListener('close', ()=>{
    rootScope.removeEventListener('chat_update', onChatUpdate);
    rootScope.removeEventListener('history_forbidden', onPeerLoss);
    rootScope.removeEventListener('peer_history_flush', onFlush);
    rootScope.removeEventListener('history_delete', onDelete);
    rootScope.removeEventListener('message_edit', onEdit);
  }, {once:true});
  input.addEventListener('input', ()=>{submit.disabled=sourceChanged||saving||!input.value.trim();});
  const fields = node('div', undefined, 'sourcebound-compose-fields');
  label.append(input);
  dateLabel.append(due);
  fields.append(explanation, label, dateLabel, dateShortcuts(due), storageLabel, error);
  body.append(fields, submit);
  guardTitleSave(input, [submit]);
  fitFollowUpComposer(dialog);
  input.focus();
}

/** Enables actual personal task retrieval and deletion after reopening the client. */
export function openFollowUpList(chatPeerId?:PeerId, onSourceOpened?:()=>void) {
  const account=String(rootScope.myId);
  if(!/^[1-9]\d{0,15}$/.test(account)||!Number.isSafeInteger(Number(account))) return;
  const {dialog, body, close}=openDialog(t(chatPeerId === undefined ? 'sourceList' : 'chatFollowUps'), account);
  const isCurrent=()=>current===dialog&&dialog.open&&dialog.isConnected&&account===String(rootScope.myId);
  let pendingJump=false;
  const notice=node('p', t(chatPeerId === undefined ? 'sourceStored' : 'chatScopeHint'), 'sourcebound-subtitle');
  if(!storageAccess.session.available)notice.textContent+=' '+t('sourceMemoryOnly');
  if(!storageAccess.device.available||!storageAccess.session.available)notice.textContent+=' '+t('sourceStorageIncomplete');
  if(storageAccess.device.available&&!deviceWritable)notice.textContent+=' '+t('sourceDeviceLockUnavailable');
  const error=node('p', undefined, 'sourcebound-error');error.setAttribute('role', 'alert');
  const recovery=node('p', undefined, 'sourcebound-subtitle');recovery.setAttribute('role', 'status');recovery.hidden=true;
  const list=node('div', undefined, 'sourcebound-list');
  const editors=node('section', undefined, 'sourcebound-editors');
  editors.setAttribute('aria-label', t('taskEditing'));
  editors.hidden=true;
  const drafts=new Map<string, {card:HTMLElement, refresh:(saved:FollowUpTask)=>void, unreadable:()=>void, original:FollowUpTask, mode:FollowUpStorageMode}>();
  const editKey=(mode:FollowUpStorageMode, id:string)=>mode+'-'+id;
  const filters=node('div', undefined, 'sourcebound-filters');
  let page = 0;
  const pages = node('nav', undefined, 'sourcebound-pages');
  pages.setAttribute('aria-label', t('taskPages'));
  const range = node('span');
  range.setAttribute('role', 'status');
  const previous = rowButton(t('previousPage'), () => changePage(-1));
  const nextPage = rowButton(t('nextPage'), () => changePage(1));
  pages.append(previous, range, nextPage);
  function changePage(step:number) {
    if(!isCurrent()) return;
    page += step;
    render();
    const firstTitle = list.querySelector<HTMLElement>('.sourcebound-task-title');
    if(firstTitle) {
      firstTitle.focus({preventScroll:true});
      firstTitle.scrollIntoView({block:'start'});
    } else {
      (step < 0 && !previous.disabled ? previous : nextPage.disabled ? previous : nextPage).focus();
    }
  }
  const view:FollowUpView={query:'', status:'all', due:'all', order:'newest'};
  const searchLabel=node('label', t('taskSearch'));const search=node('input');search.type='search';search.maxLength=80;search.autocomplete='off';searchLabel.append(search);
  const select=(label:NativeCopyKey, options:readonly (readonly [string, NativeCopyKey])[])=>{
    const wrapper=node('label', t(label));const field=node('select');
    for(const [value, key] of options) {const option=node('option', t(key));option.value=value;field.append(option);}
    wrapper.append(field);filters.append(wrapper);return field;
  };
  filters.append(searchLabel);
  const status=select('taskStatusFilter', [['all', 'taskAll'], ['open', 'taskOpen'], ['done', 'taskCompleted']]);
  const due=select('taskDueFilter', [['all', 'taskAll'], ['overdue', 'taskOverdue'], ['today', 'taskToday'], ['future', 'taskFuture'], ['none', 'taskNoDue']]);
  const order=select('taskSort', [['newest', 'taskNewest'], ['due', 'taskDueOrder']]);
  const reset=rowButton(t('taskResetFilters'), ()=>{if(!isCurrent()) return;search.value='';view.query='';status.value='all';due.value='all';order.value='newest';readView();focusSearch();});filters.append(reset);
  const count=node('p', undefined, 'sourcebound-count');count.setAttribute('role', 'status');count.setAttribute('aria-live', 'polite');
  function focusSearch() {
    if(filterPanel.open) search.focus();
    else filterPanel.querySelector('summary')?.focus();
  }
  function readView() {if(!isCurrent()) return;page=0;view.status=status.value as FollowUpView['status'];view.due=due.value as FollowUpView['due'];view.order=order.value as FollowUpView['order'];render();}
  bindTaskSearch(search, value=>{
    if(value===view.query) return;
    view.query=value;
    readView();
  });
  for(const field of [status, due, order])field.addEventListener('change', readView);
  function beginEdit(original:FollowUpTask, mode:FollowUpStorageMode) {
    const key=editKey(mode, original.id);
    if(drafts.has(key)) return;
    let base=original;
    let shown=original;
    let busy=false;
    let conflict=false;
    const card=node('article', undefined, 'sourcebound-item');
    const heading=node('strong', original.title);
    const editForm=node('div', undefined, 'sourcebound-edit-form');
    const titleLabel=node('label', t('taskTitle'));
    const titleField=node('input');
    titleField.maxLength=140;
    titleField.value=original.title;
    titleLabel.append(titleField);
    const dateLabel=node('label', t('dueDateHint'));
    const dateField=node('input');
    dateField.type='date';
    dateField.value=original.dueDate||'';
    dateLabel.append(dateField);
    const hint=node('p', undefined, 'sourcebound-subtitle');
    hint.setAttribute('role', 'status');
    const savedValues=node('dl', undefined, 'sourcebound-saved-values');
    const actions=node('div', undefined, 'sourcebound-actions');
    const message=node('p', undefined, 'sourcebound-error');
    message.setAttribute('role', 'alert');
    const live=()=>isCurrent() && editForm.isConnected && drafts.has(key);
    function compare(saved:FollowUpTask) {
      const title=titleField.value.trim(), dueDate=dateField.value||null;
      const localTitle=title!==base.title, localDate=dueDate!==base.dueDate;
      return {
        title:localTitle?title:saved.title,
        dueDate:localDate?dueDate:saved.dueDate,
        titleConflict:localTitle && saved.title!==base.title && saved.title!==title,
        dateConflict:localDate && saved.dueDate!==base.dueDate && saved.dueDate!==dueDate
      };
    }
    function refresh(saved:FollowUpTask) {
      shown=saved;
      if(message.textContent===t('taskEditReadFailed')) message.textContent='';
      const next=compare(saved);
      const changed=!sameTaskRevision(base, saved);
      conflict=next.titleConflict || next.dateConflict;
      const copy=conflict?t('taskEditConflict'):changed?t('taskEditOtherChanges'):'';
      if(hint.textContent!==copy) hint.textContent=copy;
      hint.hidden=!copy;
      heading.textContent=saved.title;
      savedValues.replaceChildren();
      if(changed) {
        if(saved.title!==base.title) savedValues.append(node('dt', t('taskSavedTitle')), node('dd', saved.title));
        if(saved.dueDate!==base.dueDate) savedValues.append(node('dt', t('taskSavedDue')), node('dd', saved.dueDate||t('sourceUnspecified')));
        if(saved.status!==base.status) savedValues.append(node('dt', t('sourceStatus')), node('dd', t(saved.status==='done'?'taskCompleted':'taskOpen')));
      }
      savedValues.hidden=!savedValues.childElementCount;
      save.hidden=conflict;useSaved.hidden=!conflict;keep.hidden=!conflict;
      save.disabled=keep.disabled=busy || !titleField.value.trim();
      useSaved.disabled=busy;
      titleField.readOnly=dateField.readOnly=busy;
    }
    function finish() {
      drafts.delete(key);card.remove();
      render({id:original.id, mode, action:'edit'});
    }
    function submit(confirmed:boolean) {
      if(!live() || busy) return;
      if(!checkDueDate(dateField)) return;
      const reviewed=shown;
      busy=true;
      refresh(shown);
      message.textContent='';
      const started=performance.now();
      const failed=()=>{
        busy=false;
        render();
        if(live()) message.textContent=t('taskEditRetry');
      };
      const attempt=(canRetry:boolean)=>mutateLocal(account, mode, live, ()=>{
        const stamped=storagePolicy.listMode(account, mode).find(task=>task.id===original.id);
        if(!stamped || !sameSourceTask(original, stamped)) {busy=false;render();return;}
        const next=compare(stamped);
        // Re-read under the device lock. A later write requires a new review.
        if((next.titleConflict || next.dateConflict) && (!confirmed || !sameTaskRevision(reviewed, stamped))) {
          busy=false;refresh(stamped);return;
        }
        if(next.title!==stamped.title || next.dueDate!==stamped.dueDate) {
          if(!storagePolicy.edit(account, original.id, {title:next.title, dueDate:next.dueDate}, mode, stamped)) throw Error('TASK_NOT_FOUND');
        }
        finish();
      }, error=>{
        // ifAvailable rejected before any write. Retry a brief collision once while this draft is active.
        if(canRetry && error instanceof Error && error.message==='DEVICE_STORAGE_BUSY') {
          window.setTimeout(()=>{
            if(!live()) return;
            if(performance.now()-started>400) failed();
            else attempt(false);
          }, 80);
        } else failed();
      });
      attempt(true);
    }
    const save=rowButton(t('taskEditSave'), ()=>submit(false));
    const keep=rowButton(t('taskEditKeep'), ()=>submit(true));
    const useSaved=rowButton(t('taskEditUseSaved'), ()=>{
      if(!live() || busy) return;
      const next=compare(shown);
      titleField.value=next.titleConflict?shown.title:next.title;
      dateField.value=(next.dateConflict?shown.dueDate:next.dueDate)||'';
      base=shown;dateField.dispatchEvent(new Event('input'));refresh(shown);titleField.focus();
    });
    const cancel=rowButton(t('taskEditCancel'), finish);
    for(const field of [titleField, dateField]) field.addEventListener('input', ()=>{
      message.textContent='';refresh(shown);
    });
    guardTitleSave(titleField, [save, keep], ()=>{
      const reviewed=shown;
      return ()=>sameTaskRevision(reviewed, shown);
    });
    actions.append(save, useSaved, keep, cancel);
    editForm.append(titleLabel, dateLabel, dateShortcuts(dateField), hint, savedValues, actions, message);
    card.append(heading, editForm);
    const unreadable=()=>{
      message.textContent=t('taskEditReadFailed');
      // A read error cannot establish deletion. Retain the form and allow a fresh read on save.
    };
    drafts.set(key, {card, refresh, original, mode, unreadable});
    editors.append(card);
    render();titleField.focus();
  }
  function sameSourceTask(a:FollowUpTask, b:FollowUpTask) {
    return a.id===b.id && a.peerId===b.peerId && a.mid===b.mid && a.threadId===b.threadId && a.createdAt===b.createdAt;
  }
  const dateFormat = new Intl.DateTimeFormat(document.documentElement.lang?.toLowerCase().startsWith('ko') ? 'ko' : 'en', {
    year:'numeric', month:'short', day:'numeric', timeZone:'UTC'
  });
  const render=(restore?:{id:string, mode:string, action:string})=>{
    if(!isCurrent()) return;
    if(list.contains(error)) list.before(error);
    list.replaceChildren();error.textContent='';count.textContent='';let visible:ReturnType<typeof storagePolicy.list>;
    const snapshot=storagePolicy.listAvailable(account);
    const stored=chatPeerId === undefined ? snapshot.rows :
      snapshot.rows.filter(({task})=>task.peerId===String(chatPeerId));
    if(drafts.size) {
      const byKey=new Map(stored.map(({task, mode})=>[editKey(mode, task.id), task]));
      for(const [key, draft] of drafts) {
        const saved=byKey.get(key);
        if(saved && sameSourceTask(draft.original, saved)) {draft.refresh(saved);continue;}
        if(!saved && snapshot.issues.some(issue=>issue.mode===draft.mode)) {draft.unreadable();continue;}
        const hadFocus=draft.card.contains(document.activeElement);
        drafts.delete(key);draft.card.remove();
        error.textContent=t('taskEditRemoved');
        if(hadFocus) focusSearch();
      }
    }
    editors.hidden=drafts.size===0;
    recovery.hidden=!snapshot.issues.length;recovery.textContent=snapshot.issues.map(({mode, reason})=>`${t(mode==='device'?'storageDevice':'storageSession')}: ${t(reason==='UNSUPPORTED_SCHEMA'?'sourceUnsupportedSchema':reason==='UNAVAILABLE'?'sourceStorageIncomplete':'sourceCorrupted')}`).join(' ');
    const today=localTaskDay();
    try {visible=projectFollowUps(stored, view, today);} catch{error.textContent=t('sourceCorrupted');return;}
    if(restore) {
      const index = visible.findIndex(row => row.task.id === restore.id && row.mode === restore.mode);
      if(index >= 0) page = Math.floor(index / TASKS_PER_PAGE);
    }
    page = Math.max(0, Math.min(page, Math.ceil(visible.length / TASKS_PER_PAGE) - 1));
    const start = page * TASKS_PER_PAGE;
    const end = Math.min(start + TASKS_PER_PAGE, visible.length);
    pages.hidden = visible.length <= TASKS_PER_PAGE;
    previous.disabled = page === 0;
    nextPage.disabled = end >= visible.length;
    range.textContent = pages.hidden ? '' : (start+1) + '–' + end + ' / ' + visible.length;
    const openCount=stored.filter(row=>row.task.status==='open').length;
    const isFiltered=!!view.query || view.status!=='all' || view.due!=='all';
    count.textContent=isFiltered ? `${t('taskShowing')} · ${visible.length} / ${stored.length}` :
      `${t('taskOpen')} ${openCount} · ${t('taskCompleted')} ${stored.length-openCount}`;
    if(snapshot.issues.length) count.textContent+=' · '+t('sourcePartialList');
    if(!visible.length) {list.append(node('p', t(stored.length?'taskNoMatches':snapshot.issues.length?'sourcePartialList':'taskEmpty'), 'sourcebound-empty'));if(restore)focusSearch();return;}
    let restoreButton:HTMLElement|undefined;
    for(const {task, mode} of visible.slice(start, end)) {
      if(drafts.has(editKey(mode, task.id))) continue;
      const item=node('article', undefined, 'sourcebound-item');
      item.dataset.status=task.status;
      item.dataset.taskId=task.id;
      item.dataset.storageMode=mode;
      const title=node('strong', task.title, 'sourcebound-task-title');
      title.tabIndex = -1;
      const meta=node('div', undefined, 'sourcebound-task-meta');
      const state=node('span', t(task.status==='done'?'taskCompleted':'taskOpen'), 'sourcebound-state');
      meta.append(state);
      if(task.dueDate) {
        const date=node('time');
        date.dateTime=task.dueDate;
        const overdue=task.status==='open' && task.dueDate<today;
        const prefix=overdue?t('taskLate'):task.dueDate===today?t('taskToday'):t('sourceDue');
        date.textContent=prefix+' · '+dateFormat.format(new Date(task.dueDate+'T12:00:00Z'));
        if(overdue) date.className='sourcebound-overdue';
        meta.append(date);
      }
      meta.append(node('span', t(mode === 'device' ? 'storageDevice' : 'storageSession'), 'sourcebound-retention'));
      const actions=node('div', undefined, 'sourcebound-actions');
      const toggle=rowButton(task.status==='open'?t('taskDone'):t('taskReopen'), ()=>{
        mutateLocal(account, mode, ()=>isCurrent()&&item.isConnected, ()=>{if(!storagePolicy.update(account, task.id, task.status==='open'?'done':'open', mode, task)) throw Error('TASK_NOT_FOUND');render({id:task.id, mode, action:'toggle'});}, ()=>{render();error.textContent=t('taskUpdateFailed');});
      });
      const jump=rowButton(t('sourceOpen'), async()=>{
        if(pendingJump||!isCurrent()||!item.isConnected) return;
        item.append(error);
        if(nativeSourceGate.isPending()) {error.textContent=t('sourcePending');return;}
        const peer=Number(task.peerId) as PeerId;
        // A render, removal, revision, logout or modal replacement invalidates the operation.
        let invalidated=false;
        const invalidatePeer=(changed:PeerId)=>{
          if(changed!==peer) return;
          invalidated=true;
          if(isCurrent()&&item.isConnected) error.textContent=t('sourceUnavailable');
        };
        const onChatUpdate=(id:ChatId)=>{
          if(id.toPeerId(true)===peer && !sourcePeerAllowsRead(apiManagerProxy.getPeer(peer))) invalidatePeer(peer);
        };
        const onDelete=({peerId, msgs}:{peerId:PeerId, msgs:Set<number>})=>{
          if(msgs.has(task.mid)) invalidatePeer(peerId);
        };
        const onFlush=({peerId}:{peerId:PeerId})=>invalidatePeer(peerId);
        const stillCurrent=()=>{
          if(invalidated||!isCurrent()||!item.isConnected) return false;
          try {return storagePolicy.listMode(account, mode).some(x=>sameTaskRevision(x, task));} catch{return false;}
        };
        pendingJump=true;jump.disabled=true;jump.setAttribute('aria-busy', 'true');jump.textContent=t('sourceChecking');error.textContent='';
        rootScope.addEventListener('chat_update', onChatUpdate);
        rootScope.addEventListener('history_forbidden', invalidatePeer);
        rootScope.addEventListener('history_delete', onDelete);
        rootScope.addEventListener('peer_history_flush', onFlush);
        try {
          const pointer={peerId:peer, mid:task.mid, threadId:task.threadId};
          const source=await verifyNativeSource(pointer, stillCurrent);
          if(!stillCurrent()) return;
          if(!source) {error.textContent=t(nativeSourceGate.isPending()?'sourcePending':'sourceUnavailable');return;}
          const confirmed={...pointer, threadId:source.threadId};
          await waitForSourceOperation(()=>nativeSourceGate.run(stillCurrent, async()=>{
            if(!readNativeSource(confirmed)) throw new Error('native_source_stale');
            await hotReloadGuard.appImManager.open({peerId:peer, lastMsgId:task.mid, threadId:confirmed.threadId});
            if(stillCurrent()) await hotReloadGuard.appImManager.chat?.setPeerPromise;
          }));
          if(!stillCurrent()) return;
          if(!readNativeSource(confirmed)) {error.textContent=t('sourceUnavailable');return;}
          const target=hotReloadGuard.appImManager.chat;
          if(String(target?.peerId)!==String(peer)) {error.textContent=t('sourceOpenFailed');return;}
          // Focus cannot leave an open modal. Hand it to the mounted original after closing.
          const bubble=target.bubbles.getBubble(peer, task.mid);
          if(!bubble?.isConnected) {error.textContent=t('sourceOpenFailed');return;}
          close();
          onSourceOpened?.();
          if(!bubble.hasAttribute('tabindex')) {
            bubble.tabIndex=-1;
            bubble.addEventListener('blur', ()=>bubble.removeAttribute('tabindex'), {once:true});
          }
          bubble.focus({preventScroll:true});
        } catch{if(stillCurrent())error.textContent=t(nativeSourceGate.isPending()?'sourcePending':'sourceOpenFailed');}
        finally {
          rootScope.removeEventListener('chat_update', onChatUpdate);
          rootScope.removeEventListener('history_forbidden', invalidatePeer);
          rootScope.removeEventListener('history_delete', onDelete);
          rootScope.removeEventListener('peer_history_flush', onFlush);
          pendingJump=false;
          if(jump.isConnected) {jump.disabled=false;jump.removeAttribute('aria-busy');jump.textContent=t('sourceOpen');}
        }
      });
      const edit=rowButton(t('taskEdit'), ()=>{
        if(isCurrent() && item.isConnected) beginEdit(task, mode);
      });
      const remove=rowButton(t('taskDelete'), ()=>{
        if(!isCurrent()||!item.isConnected||!window.confirm(t('deleteConfirm'))||!isCurrent()||!item.isConnected) return;
        mutateLocal(account, mode, ()=>isCurrent()&&item.isConnected, ()=>{if(!storagePolicy.remove(account, task.id, mode, task)) throw Error('TASK_NOT_FOUND');render();focusSearch();}, ()=>{render();error.textContent=t('taskDeleteFailed');});
      });
      if(mode==='device'&&!deviceWritable) {toggle.disabled=true;edit.disabled=true;remove.disabled=true;}
      const more=node('details', undefined, 'sourcebound-more');
      const summary=node('summary', t('taskMore'));
      const secondary=node('div', undefined, 'sourcebound-secondary-actions');
      secondary.append(edit, remove);
      more.append(summary, secondary);
      if(restore?.id===task.id&&restore.mode===mode) restoreButton=restore.action==='edit'?summary:toggle;
      actions.append(toggle, jump);item.append(title, meta, actions, more);list.append(item);
    }
    if(restore) {
      if(restoreButton) restoreButton.focus();
      else focusSearch();
    }
  };
  const clear=rowButton(t('taskClear'), ()=>{
    if(chatPeerId!==undefined||!isCurrent()||!window.confirm(t('clearConfirm'))||!isCurrent()) return;
    if(storagePolicy.listAvailable(account).issues.length&&(!window.confirm(t('sourceStoreDeleteWarning'))||!isCurrent())) return;
    let sessionFailed=false;try {storagePolicy.clearSession(account);} catch{sessionFailed=true;}
    const incomplete=()=>{render();error.textContent=t('sourceClearFailed');};
    if(!deviceWritable) {incomplete();return;}
    mutateLocal(account, 'device', isCurrent, ()=>{storagePolicy.clearDevice(account);if(sessionFailed)incomplete();else render();}, incomplete);
  });
  clear.classList.add('sourcebound-danger');
  const onStorage=(event:StorageEvent)=>{
    if(isCurrent()&&(event.key===null||event.key===followUpStorageKey(accountKey(account), Modes.test)))render();
  };
  dialog.addEventListener('sourcebound-day-change', ()=>{if(isCurrent())render();});
  window.addEventListener('storage', onStorage);
  dialog.addEventListener('close', ()=>window.removeEventListener('storage', onStorage), {once:true});
  const filterPanel=node('details', undefined, 'sourcebound-filter-panel');
  filterPanel.append(node('summary', t('taskFilters')), filters);
  body.append(notice, recovery, filterPanel, count, error, editors, list, pages);
  if(chatPeerId===undefined) body.append(clear);
  render();
}
