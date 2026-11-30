import {localTaskDay} from '@components/chat/sourcebound/followUpStoragePolicy';

/** One local-midnight timer per open sheet; no polling or storage writes. */
export function bindTaskDayRefresh(dialog: HTMLDialogElement, refresh: () => void) {
  const doc=dialog.ownerDocument;
  const view=doc.defaultView;
  let day=localTaskDay();
  let timer:number;
  let stopped=false;
  const focusable='button, summary, [tabindex]';
  function update() {
    const active=doc.activeElement as HTMLElement;
    const row=active?.closest<HTMLElement>('[data-task-id]');
    const ownsRow=!!row && dialog.contains(row);
    const identity=ownsRow ? {id:row.dataset.taskId, mode:row.dataset.storageMode,
      index:Array.from(row.querySelectorAll(focusable)).indexOf(active),
      expanded:Array.from(row.querySelectorAll('details')).map(details=>details.open)} : undefined;
    refresh();
    for(const group of dialog.querySelectorAll('.sourcebound-date-shortcuts')) {
      group.dispatchEvent(new Event('sourcebound-day-change'));
    }
    // An editor's fields remain mounted, so its caret and composition stay untouched.
    if(!identity || active.isConnected) return;
    const replacement=Array.from(dialog.querySelectorAll<HTMLElement>('[data-task-id]')).find(item=>
      item.dataset.taskId===identity.id && item.dataset.storageMode===identity.mode);
    if(replacement) {
      replacement.querySelectorAll('details').forEach((details, index)=>{details.open=identity.expanded[index] ?? false;});
      const target=replacement.querySelectorAll<HTMLElement>(focusable)[identity.index];
      if(target && !target.hasAttribute('disabled')) {target.focus({preventScroll:true});return;}
    }
    dialog.querySelector<HTMLElement>('.sourcebound-filter-panel summary')?.focus({preventScroll:true});
  }
  function schedule() {
    view.clearTimeout(timer);
    if(stopped || doc.visibilityState==='hidden') return;
    const now=new Date();
    const next=new Date(now);
    next.setHours(24, 0, 0, 20);
    timer=view.setTimeout(check, Math.max(1, next.getTime()-now.getTime()));
  }
  function check() {
    if(stopped) return;
    if(!dialog.isConnected || !dialog.open) {stop();return;}
    if(doc.visibilityState!=='hidden') {
      const current=localTaskDay();
      if(current!==day) {day=current;update();}
    }
    schedule();
  }
  function stop() {
    stopped=true;
    view.clearTimeout(timer);
    view.removeEventListener('focus', check);
    doc.removeEventListener('visibilitychange', check);
    dialog.removeEventListener('close', stop);
  }
  view.addEventListener('focus', check);
  doc.addEventListener('visibilitychange', check);
  dialog.addEventListener('close', stop, {once:true});
  schedule();
  return stop;
}
