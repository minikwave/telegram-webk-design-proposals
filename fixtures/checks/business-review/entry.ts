import {showAuthorityLens} from '@components/authorityLens/AuthorityLensUI';
import {change,reset} from './host';
const scenario=document.querySelector<HTMLSelectElement>('#mode')!;
const params=new URLSearchParams(location.search);
const korean=(params.get('lang') || navigator.language).toLowerCase().startsWith('ko');
document.documentElement.lang=korean?'ko':'en';
if(korean) {
  document.querySelector('summary')!.textContent='데모 설정';
  document.querySelector('h1')!.textContent='비즈니스 봇 권한';
  document.querySelector('main > p')!.textContent='봇 연결을 해제하기 전에 대상 채팅과 허용된 작업을 확인하세요.';
  document.querySelector('label')!.firstChild!.textContent='검수 시나리오';
  const labels=['검토 중 권한 변경','연결 해제 후 응답 유실','응답 유실 후 연결 유지','일반 연결 해제','결과 조회 실패'];
  Array.from(scenario.options).forEach((option,i)=>option.textContent=labels[i]);
  document.querySelector('#open')!.textContent='봇 권한 확인';
  document.querySelector('small')!.textContent='로컬 시뮬레이션 · 예시 계정 및 채팅';
}
document.querySelector<HTMLButtonElement>('#open')!.onclick=()=>{reset(scenario.value);showAuthorityLens(31001 as UserId);};
if(new URLSearchParams(location.search).has('peer')) {
  document.querySelector('main')!.innerHTML='<div class="eyebrow">LOCAL TEST · SECOND TAB</div><h1>Edit bot access</h1><p>Each change updates the synthetic connection shared with the first tab.</p>';
  for(const [key,title] of [['removed','Remove connected bot'],['replacement','Replace connected bot'],['permission','Allow Stars transfers'],['members','Replace an included chat'],['excluded','Replace an excluded chat'],['order','Reorder selected chats']]) {
    const b=document.createElement('button');b.textContent=title;b.id=key;b.onclick=()=>change(key);document.querySelector('main')!.append(b);
  }
}
