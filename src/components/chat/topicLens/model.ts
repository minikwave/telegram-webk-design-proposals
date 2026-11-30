/*
 * Topic Lens — original optional Telegram Web K client contribution
 * SPDX-License-Identifier: GPL-3.0-only
 * Offline heuristic only; never network or automated finance execution.
 */
export type IndexedMessage = {
  mid: number;
  peerId: string;
  text: string;
  date: number;
  truncated?: boolean;
};

export type TopicId = 'development' | 'wallet' | 'market' | 'staking' | 'payments' |
  'planning' | 'questions' | 'files' | 'games' | 'community';

export type TopicDef = {id: TopicId, label: string, terms: readonly string[]};
export const TOPIC_DEFS: readonly TopicDef[] = [
  {id:'development', label:'개발 · API', terms:['api', 'sdk', 'github', 'rpc', '개발', '배포', '오류', '버그', '테스트', '컴파일']},
  {id:'wallet', label:'지갑 · 계정', terms:['wallet', 'tonconnect', '지갑', '서명', '로그인', '계정']},
  {id:'market', label:'시장 · 거래', terms:['trading', 'swap', 'liquidity', '가격', '매수', '매도', '거래', '시세']},
  {id:'staking', label:'스테이킹 · 대출', terms:['staking', 'lending', 'collateral', '담보', '상환', '대출', '스테이킹']},
  {id:'payments', label:'결제 · 정산', terms:['payment', 'invoice', 'refund', 'escrow', '결제', '영수증', '환불', '정산']},
  {id:'planning', label:'일정 · 약속', terms:['meeting', 'deadline', 'schedule', '회의', '일정', '마감', '약속', '예약', '만나자', '모이자', 'appointment', 'reservation', 'meet']},
  {id:'questions', label:'질문 · 답변', terms:['faq', 'question', 'help', '질문', '어떻게', '문의', '궁금']},
  {id:'files', label:'자료 · 콘텐츠', terms:['document', 'documents', 'attachment', 'attachments', 'file', 'files', 'photo', 'photos', 'video', 'videos', '사진', '영상', '파일', '자료', '첨부', '캡처', 'pdf', 'slides', 'spreadsheet']},
  {id:'games', label:'게임 · 플레이', terms:['gaming', 'game', 'ranked', '게임', '플레이', '랭크']},
  {id:'community', label:'공지 · 행사', terms:['announcement', 'event', 'poll', '공지', '투표', '이벤트', '행사']}
];
export type TopicResult = {id: TopicId | 'other', label: string, count: number};
export type ClassifiedMessage = IndexedMessage & {topicId: TopicId | 'other', duplicate: boolean};
export type TopicAnalysis = {
  results: TopicResult[];
  messages: ClassifiedMessage[];
  scope: {processed: number, unique: number, truncatedBodies: number, fromDate: number | null, throughDate: number | null};
};

export function normalizeTopicText(value: string): string {
  return value.normalize('NFKC').toLowerCase().replace(/https?:\/\/\S+/giu, ' ').replace(/\s+/gu, ' ').trim();
}
// Capture whole Latin tokens, including a Korean postposition attached to a loanword.
// Keep the original normalized body for duplicate detection and phrase matching.
const latinToken = /(?:^|[^\p{L}\p{N}])([a-z][a-z0-9]*)(?:(?:에서|에게|으로|로|까지|부터|보다|처럼|하고|이랑|랑|은|는|이|가|을|를|와|과|에|의|도|만)(?:는|도|만)?)?(?![\p{L}\p{N}])/gu;
// Match the noun even if a different occurrence in the same message is a lookalike.
const marketNounModifiers = new Set(['현물', '선물', '실물', '현찰', '수출', '일괄', '개별', '분할', '장외', '물물']);
const reportedFuture = /(^|[^가-힣])([가-힣]+)\s+거래요(?=$|[^\p{L}\p{N}])/gu;

function hasKoreanTerm(text: string, term: string): boolean {
  if(!text.includes(term)) return false;
  switch(term) {
    case '파일':
      return text.replace(/(?:컴|프로)파일|파일(?:럿|롯|링)/gu, ' ').includes(term);
    case '사진':
      return text.replace(/사진기(?!록)/gu, ' ').includes(term);
    case '회의':
      return /회의(?!록)/u.test(text);
    case '거래':
      if(!text.includes('거래요')) return true;
      return text.replace(reportedFuture, (phrase: string, prefix: string, word: string) => {
        // A final ㄹ (including 을) can introduce the reported future, e.g. 추울 거래요.
        const finalConsonant = (word.charCodeAt(word.length - 1) - 0xac00) % 28;
        return finalConsonant === 8 && !marketNounModifiers.has(word) ? prefix + word : phrase;
      }).includes(term);
    default:
      return true;
  }
}

const topicWords = TOPIC_DEFS.map(({id, terms}) => ({
  id,
  korean: terms.filter(term => /[가-힣]/u.test(term)),
  latin: terms.filter(term => /^[a-z]/u.test(term))
}));

const calendarTime = /\b(?:monday|tuesday|wednesday|thursday|friday|saturday|sunday|today|tonight|tomorrow|noon|midnight|\d{1,2}(?::\d{2})?\s*(?:am|pm))\b|[월화수목금토일]요일|오늘|내일|모레|(?:\d{1,2}|한|두|세|네|다섯|여섯|일곱|여덟|아홉|열)\s*시/u;
const relativeMeal = /\b(?:after|before|over) (?:lunch|dinner|breakfast|class|practice)\b|(?:점심|저녁|아침|수업)\s*(?:후|전|끝나고|먹고)/u;
const rendezvous = /(?:^|[.!]\s+|\b(?:i|we)(?:['’]ll| will) )see you\b|\blet['’]s catch up (?:at|by|near|outside|after|before|over)\b|에서\s*(?:다시\s*)?(?:보자|봐요|뵙|뵈)|만납시다/u;
const scheduledActivity = /\b(?:lunch|dinner|breakfast|practice|rehearsal|class|picnic)\b|점심|저녁|연습|수업|소풍|집합\s*장소|집결\s*장소|만나요/u;
const presentation = /\b(?:slide|presentation|pitch) deck\b|발표(?:용)?\s*(?:슬라이드|덱)|(?:교육|강의|발표|프레젠테이션)\s*슬라이드/u;
const deckOrSlide = /\bdeck\b|슬라이드|발표\s*덱/u;
const sharedDocument = /\b(?:uploaded|attached|emailed|shared folder|team folder)\b|공유\s*폴더|메일로\s*(?:보냈|보내)|업로드/u;
const softwareBuild = /\b(?:build|compiler)\s+(?:(?:has|is|was|keeps)\s+)?(?:failed|failing|passed|passing|broke|broken)\b|(?:빌드|컴파일)(?:가|이|를|을)?\s*(?:계속\s*)?(?:깨|실패|성공|통과|돌리|돌렸)/u;

function everydayTopic(text: string): TopicId | 'other' {
  if(/[?？]$/u.test(text)) return 'questions';
  if(softwareBuild.test(text) ||
     /\b(?:ci|(?:build |test )?pipeline) (?:is |went )?red\b|\bci(?:가|는)\s*(?:빨간불|빨갛)/u.test(text)) return 'development';
  if(/\bhandouts?\b/u.test(text) && /\b(?:drive|shared|attached|emailed)\b/u.test(text) ||
     /(?:기획안|회의록|유인물)/u.test(text) && /(?:드라이브|공유 폴더|첨부|메일)/u.test(text)) return 'files';
  if(presentation.test(text) || (deckOrSlide.test(text) && sharedDocument.test(text))) return 'files';
  if(/(?:에서|앞에)\s*(?:합류하|합류해|합류할|기다릴게)/u.test(text) ||
     /\bcatch you (?:at|by|near|outside)\b/u.test(text) && /\b(?:noon|midnight|half past|quarter (?:past|to))\b/u.test(text)) return 'planning';
  if(/\b(?:swing|stop|come) by (?:my|our|your|the) (?:office|desk|place) (?:at|around|after|before) (?:noon|midnight|one|two|three|four|five|six|seven|eight|nine|ten|eleven|twelve|\d{1,2})\b(?!\s+(?:miles?|kilomet(?:er|re)s?|blocks?)\b)/u.test(text)) return 'planning';
  if(rendezvous.test(text) && (calendarTime.test(text) || relativeMeal.test(text))) return 'planning';
  const pastActivity = /\b(?:was|were) (?:delicious|wonderful|great|lovely)\b|(?:맛있었|즐거웠|재미있었)/u;
  return scheduledActivity.test(text) && calendarTime.test(text) && !pastActivity.test(text) ? 'planning' : 'other';
}

/** Input messages must already be authorized and belong to the selected peer. */
function* analyzeBatches(messages: readonly IndexedMessage[], selectedPeer: string, limit: number): Generator<void, TopicAnalysis> {
  if(!selectedPeer || !Number.isInteger(limit) || limit < 1 || limit > 500) throw new Error('invalid_scope_or_limit');
  const seenMids = new Set<number>();
  const seenBodies = new Set<string>();
  const classified: ClassifiedMessage[] = [];
  for(const msg of messages) {
    if(msg.peerId !== selectedPeer || !Number.isSafeInteger(msg.mid) || msg.mid <= 0 || typeof msg.text !== 'string') continue;
    if(seenMids.has(msg.mid)) continue;
    if(classified.length >= limit) break;
    seenMids.add(msg.mid);
    const normalized = normalizeTopicText(msg.text);
    // Do not retain an empty message or a message without readable text.
    if(!normalized) continue;
    const duplicate = seenBodies.has(normalized);
    seenBodies.add(normalized);
    const words = new Set(Array.from(normalized.matchAll(latinToken), match => match[1]));
    const scores = topicWords.map(({id, korean, latin}) => ({
      id, score:korean.filter(term => hasKoreanTerm(normalized, term)).length + latin.filter(term => words.has(term)).length
    }));
    scores.sort((a, b)=>b.score-a.score || a.id.localeCompare(b.id));
    const best = scores[0];
    classified.push({...msg, text:msg.text.slice(0, 200), topicId:best?.score ? best.id : everydayTopic(normalized), duplicate});
    if(classified.length % 8 === 0) yield;
  }
  const counts = new Map<string, number>();
  for(const msg of classified) counts.set(msg.topicId, (counts.get(msg.topicId)||0)+1);
  const results = [...counts].map(([id, count])=>({
    id:id as TopicResult['id'], label:TOPIC_DEFS.find(t=>t.id===id)?.label||'기타 · 미분류', count
  })).sort((a, b)=>b.count-a.count||a.id.localeCompare(b.id));
  const dates = classified.map(m=>m.date).filter(t=>Number.isFinite(t) && t>0);
  return {results, messages:classified, scope:{
    processed:classified.length, unique:classified.filter(m=>!m.duplicate).length,
    truncatedBodies: classified.filter(m=>m.truncated).length,
    fromDate:dates.length?Math.min(...dates):null, throughDate:dates.length?Math.max(...dates):null
  }};
}

export function analyzeLocal(messages: readonly IndexedMessage[], selectedPeer: string, limit = 500): TopicAnalysis {
  const batches = analyzeBatches(messages, selectedPeer, limit);
  let result = batches.next();
  while(!result.done) result = batches.next();
  return result.value;
}

// The worker uses the synchronous entry point. The UI replay of the same
// classifier yields to input and account changes between bounded batches.
export async function replayTopicAnalysis(messages: readonly IndexedMessage[], peer: string, signal: AbortSignal): Promise<TopicAnalysis> {
  let started = performance.now();
  const batches = analyzeBatches(messages, peer, 500);
  while(!signal.aborted) {
    const result = batches.next();
    if(result.done) return result.value;
    if(performance.now() - started >= 8) {
      await new Promise<void>(resolve => setTimeout(resolve, 0));
      started = performance.now();
    }
  }
  throw new Error('topic_cancelled');
}
