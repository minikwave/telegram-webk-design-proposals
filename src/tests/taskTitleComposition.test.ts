import {afterEach, beforeEach, describe, expect, it, vi} from 'vitest';
import {bindTaskSearch, guardTitleSave} from '../components/chat/sourcebound/titleComposition';

describe('Korean input in follow-ups', () => {
  let field: HTMLInputElement;
  let save: HTMLButtonElement;
  let writes: string[];
  const start=()=>field.dispatchEvent(new CompositionEvent('compositionstart'));
  const end=(data: string)=>field.dispatchEvent(new CompositionEvent('compositionend', {data}));
  const input=(value: string, isComposing=false)=>{
    field.value=value;
    field.dispatchEvent(new InputEvent('input', {isComposing}));
  };
  beforeEach(()=>{
    vi.useFakeTimers();
    field=document.createElement('input');
    save=document.createElement('button');
    document.body.append(field, save);
    writes=[];
    save.onclick=()=>{writes.push(field.value);};
  });
  afterEach(()=>{document.body.replaceChildren();vi.useRealTimers();});

  it('coalesces activation before and after compositionend and reads the final input', ()=>{
    guardTitleSave(field, [save]);
    start(); input('경로 확ㅇ', true); save.click(); save.click();
    end('인'); save.click(); input('경로 확인');
    expect(writes).toEqual([]);
    vi.runAllTimers();
    expect(writes).toEqual(['경로 확인']);
  });
  it('performs an ordinary click synchronously', ()=>{
    guardTitleSave(field, [save]);input('지도');save.click();expect(writes).toEqual(['지도']);
  });
  it('drops a save requested during cancelled composition', ()=>{
    guardTitleSave(field, [save]);input('지도');start();input('지도ㅎ', true);
    save.click();end('');input('지도');vi.runAllTimers();expect(writes).toEqual([]);
  });
  it('keeps an explicit save clicked after composition was cancelled', ()=>{
    guardTitleSave(field, [save]);input('지도');start();input('지도ㅎ', true);
    end('');input('지도');save.click();vi.runAllTimers();expect(writes).toEqual(['지도']);
  });
  it('drops activation when a new composition starts before the queued save', ()=>{
    guardTitleSave(field, [save]); start(); input('한', true); save.click();
    end('한');start();input('한ㄱ', true);end('글');input('한글');vi.runAllTimers();expect(writes).toEqual([]);
  });
  it.each(['removed', 'disabled', 'hidden', 'revision changed'])('requires the original action on replay when %s', reason=>{
    let stamp=1;
    guardTitleSave(field, [save], ()=>{
      const reviewed=stamp;
      return ()=>reviewed===stamp;
    });
    start();input('한', true);save.click();end('한');
    if(reason==='removed') field.remove();
    if(reason==='disabled') save.disabled=true;
    if(reason==='hidden') save.hidden=true;
    if(reason==='revision changed') stamp++;
    vi.runAllTimers();expect(writes).toEqual([]);
  });
  it('leaves results stable during composition and filters once on final input', ()=>{
    bindTaskSearch(field, query=>writes.push(query));
    start();input('ㅎ', true);input('하', true);expect(writes).toEqual([]);
    end('한');input('한');vi.runAllTimers();expect(writes).toEqual(['한']);
  });
  it('applies the committed value even when there is no following input event', ()=>{
    bindTaskSearch(field, query=>writes.push(query));start();input('한', true);end('한');
    vi.runAllTimers();expect(writes).toEqual(['한']);
  });
});
