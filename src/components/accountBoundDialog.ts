/* Account-bound local dialogs: tear down private UI on sign-out/account change.
 * SPDX-License-Identifier: GPL-3.0-only
 */
export type AccountScopeEvent = 'user_auth' | 'account_switched' | 'state_cleared' | 'logging_out';
export type AccountScopeLifecycle = {
  expectedAccount: string;
  readAccount: () => string;
  subscribe: (event: AccountScopeEvent, listener: () => void) => void;
  unsubscribe: (event: AccountScopeEvent, listener: () => void) => void;
  close: () => void;
  pageTarget?: Pick<EventTarget, 'addEventListener'|'removeEventListener'>;
};

/** Does not persist user state or infer account identity from a Telegram message.
 * Native business logic must independently verify ownership before mutations.
 */
export function bindAccountDialogLifetime(options: AccountScopeLifecycle): () => void {
  let active = true;
  const pageTarget=options.pageTarget??(typeof window==='undefined'?undefined:window);
  const onAuth = () => {
    if(options.readAccount() !== options.expectedAccount) invalidate();
  };
  const dispose = () => {
    if(!active) return;
    active = false;
    options.unsubscribe('user_auth', onAuth);
    options.unsubscribe('account_switched', invalidate);
    options.unsubscribe('state_cleared', invalidate);
    options.unsubscribe('logging_out', invalidate);
    pageTarget?.removeEventListener('pagehide', invalidate);
  };
  function invalidate() {
    if(!active) return;
    dispose();
    options.close();
  }
  options.subscribe('user_auth', onAuth);
  // This is the upstream tab-local event for switching account/mirrors.
  // Close immediately; rootScope.myId may still be the old identity in a callback.
  options.subscribe('account_switched', invalidate);
  options.subscribe('state_cleared', invalidate);
  options.subscribe('logging_out', invalidate);
  pageTarget?.addEventListener('pagehide', invalidate);
  // An account change between opening and registering must not leave stale UI.
  onAuth();
  return dispose;
}

/** Guard lazy entrypoints before a private dialog exists. The loader itself
 * cannot be cancelled, but its result must never activate UI after an account
 * switch (including A→B→A), state clear, timeout, or rejected load. */
export function deferAccountAction<T>(scope: Omit<AccountScopeLifecycle, 'close'>,
  load: () => Promise<T>, apply: (value:T) => boolean|void, timeoutMs=8000): Promise<boolean> {
  if(!Number.isSafeInteger(timeoutMs)||timeoutMs<10||timeoutMs>60000||
     !/^[1-9]\d{0,23}$/.test(scope.expectedAccount)) return Promise.resolve(false);
  return new Promise(resolve=>{
    let settled=false;
    let dispose=()=>{};
    const finish=(ok:boolean)=>{
      if(settled) return;
      settled=true;
      clearTimeout(timer);
      dispose();resolve(ok);
    };
    const timer=setTimeout(()=>finish(false), timeoutMs);
    dispose=bindAccountDialogLifetime({...scope, close:()=>finish(false)});
    if(settled) {dispose();return;}
    Promise.resolve().then(()=>{
      if(settled||scope.readAccount()!==scope.expectedAccount) {finish(false);return;}
      return load().then(value=>{
        if(settled||scope.readAccount()!==scope.expectedAccount) {finish(false);return;}
        finish(apply(value)!==false);
      });
    }).catch(()=>finish(false));
  });
}
