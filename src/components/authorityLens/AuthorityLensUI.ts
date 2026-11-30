/* Telegram Business Bot controls; only authenticated native app manager can mutate. GPL-3.0-only. */
import {bindManagersToSession} from '@lib/accounts/bindManagersToAccount';
import {i18n} from '@lib/langPack';
import {RIGHT_GROUPS} from '@components/sidebarLeft/tabs/chatAutomationRightGroups';
import rootScope from '@lib/rootScope';
import {connectedBotAccess, connectedBotRecipients} from '../../lib/appManagers/utils/connectedBotAccess';
import {deriveBusinessBotView} from './authorityState';
import {disconnectBusinessBot, isBusinessUpdatePending, withBusinessDeadline} from './businessControl';
import {nativeCopy} from '@components/nativeFeatureLocale';
import {bindAccountDialogLifetime} from '@components/accountBoundDialog';
import './authorityLens.scss';
const t=nativeCopy;
const knownRights=RIGHT_GROUPS.flatMap(group=>group.rights);
const make = <K extends keyof HTMLElementTagNameMap>(tag:K, text?:string, className?:string)=>{
  const el=document.createElement(tag);if(text!==undefined)el.textContent=text;if(className)el.className=className;return el;
};
let shown:HTMLDialogElement|undefined;
export function showAuthorityLens(expectedBotId?:UserId) {
  shown?.close();shown?.remove();
  const identity=String(rootScope.myId);
  if(!/^[1-9]\d{0,15}$/.test(identity)||!Number.isSafeInteger(Number(identity))) return;
  const manager=bindManagersToSession(rootScope.managers).appBusinessManager;
  const dialog=make('dialog', undefined, 'authority-lens-dialog');shown=dialog;
  dialog.setAttribute('aria-label', t('authTitle'));
  const title=make('h2', t('authTitle'));
  const close=make('button', '×', 'authority-lens-close');close.setAttribute('aria-label', t('close'));close.type='button';
  close.addEventListener('click', ()=>dialog.close());
  const head=make('header', undefined, 'authority-lens-header');head.append(title, close);
  const body=make('section', undefined, 'authority-lens-body');
  const status=make('div', t('authChecking'), 'authority-lens-status');status.setAttribute('role', 'status');
  const error=make('p', undefined, 'authority-lens-error');error.setAttribute('role', 'alert');
  const controls=make('div', undefined, 'authority-lens-controls');
  const refresh=make('button', t('authRefresh'));refresh.type='button';
  const disconnect=make('button', t('authDisconnect'));disconnect.type='button';disconnect.disabled=true;
  const confirm=make('button', t('authConfirm'));confirm.type='button';confirm.hidden=true;
  const cancel=make('button', t('authCancel'));cancel.type='button';cancel.hidden=true;
  controls.append(refresh, disconnect, confirm, cancel);
  body.append(status, error, controls);dialog.append(head, body);
  let connectedBotId:number|null=null, flight=false;
  let reviewedAccess: string | undefined;
  let previousReview: {botId: string, rights: Set<string>, recipients: string} | undefined;
  const sameAccount=()=>String(rootScope.myId)===identity;
  const clearConfirmation=()=>{confirm.hidden=true;cancel.hidden=true;disconnect.hidden=false;};
  const display=(message:string)=>{
    delete status.dataset.review;
    status.textContent=message;
  };
  const load=async()=>{
    if(flight||!dialog.open) return;
    flight=true;connectedBotId=null;reviewedAccess=undefined;
    refresh.disabled=true;disconnect.disabled=true;clearConfirmation();error.textContent='';
    display(t('authChecking'));
    try {
      if(!sameAccount()) throw Error('ACCOUNT_CHANGED');
      const bot=await withBusinessDeadline(manager.getConnectedBot(true));
      if(!sameAccount()||!dialog.open) throw Error('ACCOUNT_CHANGED');
      const view=deriveBusinessBotView(bot, {verified:true, checkedAt:new Date().toISOString()});
      connectedBotId=view.status==='CONNECTED' && Number.isSafeInteger(Number(view.botId))
        ? Number(view.botId) : null;
      if(view.status==='CONNECTED' && expectedBotId && connectedBotId!==Number(expectedBotId)) {
        connectedBotId=null;
        previousReview=undefined;
        display(t('authBotChanged'));
        return;
      }
      if(view.status==='DISCONNECTED') {
        previousReview=undefined;
        display(t('authNone'));
      }
      else if(view.status==='CONNECTED') {
        reviewedAccess=connectedBotAccess(bot);
        const baseline=reviewedAccess!==undefined && previousReview?.botId===view.botId ? previousReview : undefined;
        const rights=document.createDocumentFragment();
        for(const group of RIGHT_GROUPS) {
          const enabled=group.rights.filter(right=>view.rights.includes(right.key));
          if(!enabled.length && !group.fixedRights?.length) continue;
          const section=make('div', undefined, 'authority-lens-group');
          const heading=make('strong');heading.append(i18n(group.title));
          const list=make('ul');
          for(const key of group.fixedRights || []) {
            const entry=make('li');entry.append(i18n(key));list.append(entry);
          }
          for(const right of enabled) {
            const entry=make('li');
            entry.append(i18n(right.title));
            if(baseline && !baseline.rights.has(right.key)) {
              entry.append(' ', make('span', t('authAddedSinceReview'), 'authority-lens-added'));
            }
            list.append(entry);
          }
          section.append(heading, list);rights.append(section);
        }
        if(view.rights.some(right=>!knownRights.some(known=>known.key===right))) rights.append(make('p', t('authOtherRight')));
        const scopeLabels = {
          ALL: 'authScopeAll', SELECTED: 'authScopeSelected', EXCEPT_SELECTED: 'authScopeExcept',
          NONE: 'authScopeNone', UNKNOWN: 'authScopeUnknown'
        } as const;
        const recipients = connectedBotRecipients(bot);
        const scope = document.createDocumentFragment();
        scope.append(t(scopeLabels[view.recipientScope]));
        if(baseline && recipients !== undefined && recipients !== baseline.recipients) {
          scope.append(' ', make('strong', t('authRecipientsChanged'), 'authority-lens-scope-change'));
        }
        const detail = (label:string, value:string|DocumentFragment) => {
          const row=make('div', undefined, 'authority-lens-detail');
          const content=make('div');content.append(value);
          row.append(make('span', label, 'authority-lens-label'), content);
          return row;
        };
        status.replaceChildren(
          make('strong', `${t('authConnected')} #${view.botId}`),
          detail(t('authAccess'), scope),
          detail(t('authPermissions'), rights)
        );
        const removedRights = knownRights.filter(right =>
          baseline?.rights.has(right.key) && !view.rights.includes(right.key));
        if(removedRights.length) {
          const removed = make('section', undefined, 'authority-lens-removed');
          removed.append(make('strong', t('authRemovedSinceReview')));
          const list = make('ul');
          for(const right of removedRights) {
            const entry = make('li');
            entry.append(i18n(right.title));
            list.append(entry);
          }
          removed.append(list);
          status.append(removed);
        }
        status.append(make('small', t('authCheckedNow'), 'authority-lens-label'));
        previousReview=reviewedAccess!==undefined && view.botId && recipients!==undefined
          ? {botId:view.botId, rights:new Set(view.rights), recipients} : undefined;
        if(reviewedAccess===undefined) error.textContent=t('authReviewIncomplete');
        disconnect.disabled=reviewedAccess===undefined || connectedBotId===null || isBusinessUpdatePending(identity);
        if(isBusinessUpdatePending(identity)) error.textContent=t('authRequestPending');
        // This panel represents the connected bot across the account.
      } else display(t('authUnknownControls'));
    } catch{
      connectedBotId=null;display(t('authUnknown'));
      error.textContent=t('authTryAgain');
    } finally {flight=false;refresh.disabled=false;}
  };
  refresh.addEventListener('click', ()=>void load());
  disconnect.addEventListener('click', ()=>{
    if(connectedBotId===null||!sameAccount()||flight||!dialog.open) return;
    disconnect.hidden=true;confirm.hidden=false;cancel.hidden=false;

    error.textContent=t('authDisconnectExplain');
    cancel.focus();
  });
  cancel.addEventListener('click', ()=>{clearConfirmation();error.textContent='';disconnect.focus();});
  confirm.addEventListener('click', async()=>{
    if(flight||reviewedAccess===undefined||connectedBotId===null||!sameAccount()||!dialog.open) return;
    flight=true;refresh.disabled=true;confirm.disabled=true;cancel.disabled=true;error.textContent='';
    display(t('authDisconnecting'));
    try {
      const observed=await disconnectBusinessBot(manager, connectedBotId,
        ()=>sameAccount() && dialog.open, identity, reviewedAccess);
      if(!sameAccount()||!dialog.open) throw Error('ACCOUNT_CHANGED');
      connectedBotId=null;
      const resultCopy = {
        DISCONNECTED:'authDisconnected', VERIFIED_ABSENT:'authVerifiedAbsent',
        STILL_CONNECTED:'authStillConnected', ALREADY_ABSENT:'authNone',
        REVIEW_CHANGED:'authReviewChanged', UNKNOWN:'authDisconnectUnknown'
      } as const;
      display(t(resultCopy[observed]));
      if(observed==='REVIEW_CHANGED') {
        status.dataset.review='changed';
        status.prepend(make('strong', t('authStopped'), 'authority-lens-notice-title'));
      } else {
        previousReview=undefined;
      }
    } catch{
      connectedBotId=null;display(t('authDisconnectUnknown'));
      error.textContent=t('authRetryWarning');
    } finally {flight=false;refresh.disabled=false;confirm.disabled=false;cancel.disabled=false;disconnect.disabled=true;clearConfirmation();refresh.focus();}
  });
  document.body.append(dialog);dialog.showModal();
  const unbind=bindAccountDialogLifetime({
    expectedAccount:identity,
    readAccount:()=>String(rootScope.myId),
    subscribe:(event, listener)=>rootScope.addEventListener(event, listener),
    unsubscribe:(event, listener)=>rootScope.removeEventListener(event, listener),
    close:()=>dialog.close()
  });
  dialog.addEventListener('close', ()=>{unbind();dialog.remove();if(shown===dialog)shown=undefined;});
  if(dialog.open) void load();
}
