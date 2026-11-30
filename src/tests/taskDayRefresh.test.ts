import {afterEach, beforeEach, describe, expect, it, vi} from 'vitest';
import {bindTaskDayRefresh} from '@components/chat/sourcebound/taskDayRefresh';
import {validDate} from '@components/chat/sourcebound/followUpStore';

describe('calendar dates accepted by both follow-up editors', ()=>{
  it.each(['2028-02-29','0001-01-01','0099-12-31'])('accepts %s', value=>expect(validDate(value)).toBe(true));
  it.each(['2027-02-29','0000-01-01','2026-02-30','10000-01-01'])('rejects %s', value=>expect(validDate(value)).toBe(false));
});

describe('open task sheets across local midnight', ()=>{
  let dialog:HTMLDialogElement;
  beforeEach(()=>{
    vi.useFakeTimers();
    vi.setSystemTime(new Date(2026, 10, 29, 23, 59, 59));
    vi.spyOn(document, 'visibilityState', 'get').mockReturnValue('visible');
    dialog=document.createElement('dialog');dialog.open=true;document.body.append(dialog);
  });
  afterEach(()=>{dialog.dispatchEvent(new Event('close'));dialog.remove();vi.restoreAllMocks();vi.useRealTimers();});
  it('refreshes once at midnight, without minute polling', ()=>{
    const refresh=vi.fn();bindTaskDayRefresh(dialog, refresh);
    vi.advanceTimersByTime(900);expect(refresh).not.toHaveBeenCalled();
    vi.advanceTimersByTime(200);expect(refresh).toHaveBeenCalledTimes(1);
    vi.advanceTimersByTime(3600000);expect(refresh).toHaveBeenCalledTimes(1);
    expect(vi.getTimerCount()).toBe(1);
  });
  it('refreshes on focus after sleep, but not on same-day focus', ()=>{
    const refresh=vi.fn();bindTaskDayRefresh(dialog, refresh);
    window.dispatchEvent(new Event('focus'));expect(refresh).not.toHaveBeenCalled();
    vi.setSystemTime(new Date(2026, 10, 30, 8));
    window.dispatchEvent(new Event('focus'));window.dispatchEvent(new Event('focus'));
    expect(refresh).toHaveBeenCalledTimes(1);
  });
  it('pauses while hidden and catches up on return', ()=>{
    const refresh=vi.fn();bindTaskDayRefresh(dialog, refresh);
    vi.spyOn(document, 'visibilityState', 'get').mockReturnValue('hidden');
    document.dispatchEvent(new Event('visibilitychange'));expect(vi.getTimerCount()).toBe(0);
    vi.setSystemTime(new Date(2026, 11, 1));
    vi.spyOn(document, 'visibilityState', 'get').mockReturnValue('visible');
    document.dispatchEvent(new Event('visibilitychange'));expect(refresh).toHaveBeenCalledTimes(1);
  });
  it('stops callbacks and timers on close', ()=>{
    const refresh=vi.fn();bindTaskDayRefresh(dialog, refresh);
    dialog.dispatchEvent(new Event('close'));vi.advanceTimersByTime(10000);
    window.dispatchEvent(new Event('focus'));expect(refresh).not.toHaveBeenCalled();expect(vi.getTimerCount()).toBe(0);
  });
  it('updates shortcut states after the list refresh', ()=>{
    dialog.innerHTML='<div class="sourcebound-date-shortcuts"></div>';
    const changed=vi.fn();dialog.firstElementChild.addEventListener('sourcebound-day-change', changed);
    bindTaskDayRefresh(dialog, ()=>{});vi.advanceTimersByTime(1100);expect(changed).toHaveBeenCalledTimes(1);
  });
  it('preserves the focused action and expanded menu on the same task', ()=>{
    const markup='<article data-task-id="a" data-storage-mode="session"><button>Open source</button><details open><summary>More</summary><button>Edit</button></details></article>';
    dialog.innerHTML=markup;dialog.querySelectorAll('button')[1].focus();
    bindTaskDayRefresh(dialog, ()=>{dialog.innerHTML=markup.replace('details open', 'details');});
    vi.advanceTimersByTime(1100);
    expect(document.activeElement?.textContent).toBe('Edit');expect(dialog.querySelector('details').open).toBe(true);
  });
  it('restores a stable filter entry if a filtered task disappears', ()=>{
    const filter='<details class="sourcebound-filter-panel"><summary>Filter</summary></details>';
    dialog.innerHTML=filter+'<article data-task-id="a"><button>Open</button></article>';dialog.querySelector('button').focus();
    bindTaskDayRefresh(dialog, ()=>{dialog.innerHTML=filter;});vi.advanceTimersByTime(1100);
    expect(document.activeElement?.textContent).toBe('Filter');
  });
  it('leaves a mounted draft and its caret unchanged', ()=>{
    dialog.innerHTML='<input value="draft title">';const field=dialog.querySelector('input');field.focus();field.setSelectionRange(2, 5);
    bindTaskDayRefresh(dialog, ()=>{});vi.advanceTimersByTime(1100);
    expect(document.activeElement).toBe(field);expect(field.value).toBe('draft title');expect(field.selectionStart).toBe(2);expect(field.selectionEnd).toBe(5);
  });
  it.runIf(process.env.TZ==='America/New_York')('uses 23 hours on the spring clock-change day', ()=>{
    vi.setSystemTime(new Date(2026, 2, 8, 0, 0, 0));
    const refresh=vi.fn();bindTaskDayRefresh(dialog, refresh);
    vi.advanceTimersByTime(23*3600000+30);expect(refresh).toHaveBeenCalledTimes(1);
  });
  it.runIf(process.env.TZ==='America/New_York')('waits 25 hours on the autumn clock-change day', ()=>{
    vi.setSystemTime(new Date(2026, 10, 1, 0, 0, 0));
    const refresh=vi.fn();bindTaskDayRefresh(dialog, refresh);
    vi.advanceTimersByTime(24*3600000+30);expect(refresh).not.toHaveBeenCalled();
    vi.advanceTimersByTime(3600000);expect(refresh).toHaveBeenCalledTimes(1);
  });
});
