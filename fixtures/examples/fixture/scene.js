import contrastRows from '../../checks/corpora/mixed-review.tsv?raw';
import contextRows from '../../checks/corpora/ko-context-pairs.tsv?raw';
const contextMessages = contextRows.trim().split('\n').map(line => line.split('\t')[2]);
const mixedSentences=contrastRows.trim().split('\n').map(row=>row.split('\t')[2]);
const params=new URLSearchParams(location.search);
export const ko=params.get('lang')!=='en';
export const sampleKind=params.get('sample') || 'default';
export const busySample=['500','mixed500','links500','long500'].includes(sampleKind);
export const contextSample = sampleKind === 'ko-context';
export const messageCount = contextSample ? contextMessages.length : busySample ? 500 : 8;
export const say=(english,korean)=>ko?korean:english;
export const forumSample=params.get('sample')==='forum';
const everyday=sampleKind==='everyday';
export const room=contextSample ? say('Korean conversation examples','한국어 대화 예시') : ['mixed500','links500','long500'].includes(sampleKind)?say('Product team','제품팀 대화'):everyday?say('Design team chat','디자인 팀 대화'):forumSample?say('Weekend meeting forum','주말 모임 포럼'):say('Weekend photo walk','주말 사진 산책');
const everydayMessages=[
  ['Mina','미나','See you at the north gate after lunch.','토요일 두 시에 정문 앞에서 보자.','09:58'],
  ['Jin','진','The deck is in the shared folder.','발표 슬라이드는 여기 두었어요.','09:51'],
  ['Noah','노아','The build broke after the merge.','컴파일이 실패해서 로그를 봤어요.','09:42'],
  ['Dana','다나','Our deck looks out over the river.','정문 앞에서 고양이를 봤어요.','09:34'],
  ['Jin','진',"I'll see you outside at noon.",'내일 저녁에 역 앞에서 봐요.','09:25'],
  ['Noah','노아','The updated slides are in the team folder.','교육 슬라이드를 메일로 보냈어요.','09:20'],
  ['Mina','미나','The nightly build failed on CI.','클린 빌드가 통과했어요.','09:12'],
  ['Dana','다나','See you!','내일 다시 생각해 보자.','09:07']
];
export const samples=everyday?everydayMessages:[
  ['Mina','미나','I uploaded the bridge photos to our folder.','다리 사진을 폴더에 올렸어요.','09:58'],
  ['Jin','진','Saturday meeting point: East Gate at 10:30.','토요일 집합 장소는 동문이에요. 오전 10시 30분에 만나요.','09:51'],
  ['Noah','노아','Does anyone have a spare battery?','여분 배터리 있는 분 계세요?','09:42'],
  ['Mina','미나','The walking map is attached as a PDF.','산책 지도는 PDF 파일로 첨부했어요.','09:34'],
  ['Jin','진','Our lunch reservation is for noon.','점심 예약은 정오예요.','09:25'],
  ['Dana','다나','Thanks for bringing the tripod.','삼각대 가져와 줘서 고마워요.','09:20'],
  ['Noah','노아','The community poll closes tonight.','참여 투표는 오늘 밤 마감이에요.','09:12'],
  ['Dana','다나','The light by the river looks great today.','오늘 강가 쪽 빛이 좋아요.','09:07']
];
export const author=i=>samples[i%samples.length][ko?1:0];
function mixedText(i) {
  const url='https://example.invalid/item/'+i;
  if(sampleKind==='links500'||i%20===0) return url;
  if(i%20===1) return '  ';
  let value=mixedSentences[i%mixedSentences.length]+' · 묶음 '+(i+1);
  if(sampleKind==='long500') value+=' 평범한 이야기'.repeat(1000);
  return value;
}
export const text=i=>sampleKind==='document' && i===3 ? '' : contextSample ? contextMessages[i] : ['mixed500','links500','long500'].includes(sampleKind) ? mixedText(i) : forumSample && i<2 ? say('Meeting point: East Gate at 10:30.','집합 장소는 동문, 오전 10시 30분입니다.') : samples[i%samples.length][ko?3:2]+(busySample?' · '+(i+1):'');
export const forumLabel=id=>({13:say('Photo walk','사진 산책'),24:say('Running club','달리기 모임')})[id] || say('General','일반');
export const firstMid=busySample?1000:77;
