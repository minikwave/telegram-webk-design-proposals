/* Topic Lens — opt-in cross-chat vocabulary experiment, local only.
 * SPDX-License-Identifier: GPL-3.0-only
 * No Telegram APIs, network, storage, ML provider or remote export.
 */
export type TermMessage = {
  peerId: string;
  mid: number;
  text: string;
  date?: number; // Unix seconds; optional, used for local aggregate details only.
};
export type SharedTerm = {
  term: string;
  distinctChatCount: number;
  messageCount: number;
  uniqueContentCount: number;
  /** Local navigation pointers, never the message bodies or member identities. */
  evidence: {peerId: string, mid: number}[];
};
export type SharedTermReport = {
  terms: SharedTerm[];
  coverage: {
    selectedChatCount: number;
    processedMessages: number;
    skippedOutsideSelection: number;
    skippedInvalid: number;
    skippedOverLimit: number;
    duplicateContents: number;
    truncatedBodies: number;
    partial: boolean;
  };
};

const STOPWORDS = new Set([
  '그리고', '하지만', '그래서', '저는', '제가', '우리', '여기', '이것', '저것', '오늘', '어제',
  '그냥', '정말', '감사합니다', '안녕하세요', '합니다', '있습니다', '합니다', '이제',
  'there', 'this', 'that', 'with', 'from', 'have', 'just', 'your', 'they',
  'some', 'will', 'would', 'thanks', 'hello', 'about', 'what', 'when', 'where',
  'the', 'and', 'for', 'are', 'you', 'not', 'can', 'how', 'all'
]);
const normalize = (text: string): string => text.normalize('NFKC').toLowerCase()
  .replace(/https?:\/\/\S+/gu, ' ').replace(/@[\p{L}\p{N}_]+/gu, ' ')
  .replace(/\s+/gu, ' ').trim();
const stripKoreanParticle = (word: string): string => {
  if(!/^[가-힣]{3,}$/u.test(word)) return word;
  return word.replace(/(?:에서|으로|에게|부터|까지|에게서|은|는|이|가|을|를|과|와|도|만)$/u, '') || word;
};
const tokenize = (text: string): Set<string> => {
  const words = normalize(text).match(/[가-힣]{2,}|[a-z0-9]{2,}/gu) || [];
  return new Set(words.map(stripKoreanParticle).filter(word => word.length >= 2 && word.length <= 48 && !STOPWORDS.has(word) && !/^\d+$/u.test(word)));
};

/**
 * Caller must provide an explicitly selected list of already-accessible peers.
 * No allowlist means no processing. Counts are observations, not independent source claims.
 */
export function analyzeSharedTerms(
  messages: readonly TermMessage[],
  selectedPeerIds: readonly string[],
  {minChatCount = 2, maxPerChat = 500, maxTerms = 50}: {
    minChatCount?: number, maxPerChat?: number, maxTerms?: number
  } = {}
): SharedTermReport {
  if(!Array.isArray(messages) || !Array.isArray(selectedPeerIds)
    || selectedPeerIds.length > 30 || messages.length > 20000 || !Number.isInteger(minChatCount) || minChatCount < 2
    || !Number.isInteger(maxPerChat) || maxPerChat < 1 || maxPerChat > 500
    || !Number.isInteger(maxTerms) || maxTerms < 1 || maxTerms > 100) {
    throw new Error('invalid_shared_term_scope');
  }
  const selected = new Set(selectedPeerIds.filter(peer => typeof peer === 'string' && !!peer && peer.length <= 128));
  const seenIds = new Set<string>();
  const perChat = new Map<string, number>();
  const contentSet = new Set<string>();
  const summary = new Map<string, {
    chatIds: Set<string>, messageCount:number, uniqueContent:Set<string>, evidence:{peerId:string, mid:number}[]
  }>();
  let processedMessages=0, skippedOutsideSelection=0, skippedInvalid=0, skippedOverLimit=0, duplicateContents=0, truncatedBodies=0;
  for(const message of messages) {
    if(!selected.has(message?.peerId)) {skippedOutsideSelection++;continue;}
    if(!Number.isSafeInteger(message?.mid) || message.mid <= 0 || typeof message.text !== 'string') {
      skippedInvalid++;continue;
    }
    const key = JSON.stringify([message.peerId, message.mid]);
    if(seenIds.has(key)) continue;
    seenIds.add(key);
    if((perChat.get(message.peerId)||0) >= maxPerChat) {skippedOverLimit++;continue;}
    perChat.set(message.peerId, (perChat.get(message.peerId)||0)+1);
    if(message.text.length > 8000) truncatedBodies++;
    const normalized = normalize(message.text.slice(0, 8000));
    if(!normalized) {skippedInvalid++;continue;}
    if(contentSet.has(normalized)) duplicateContents++;
    contentSet.add(normalized);
    processedMessages++;
    for(const term of tokenize(normalized)) {
      let item=summary.get(term);
      if(!item) {item={chatIds:new Set(), messageCount:0, uniqueContent:new Set(), evidence:[]};summary.set(term, item);}
      item.chatIds.add(message.peerId);
      item.messageCount++;
      item.uniqueContent.add(normalized);
      if(item.evidence.length < 12 && !item.evidence.some(ref => ref.peerId === message.peerId)) {
        item.evidence.push({peerId:message.peerId, mid:message.mid});
      }
    }
  }
  const terms=[...summary.entries()].filter(([_, row])=>row.chatIds.size>=minChatCount).map(([term, row])=>({
    term, distinctChatCount:row.chatIds.size, messageCount:row.messageCount,
    uniqueContentCount:row.uniqueContent.size, evidence:row.evidence
  })).sort((a, b)=>b.distinctChatCount-a.distinctChatCount || b.uniqueContentCount-a.uniqueContentCount
    || b.messageCount-a.messageCount || a.term.localeCompare(b.term)).slice(0, maxTerms);
  return {terms, coverage:{selectedChatCount:selected.size, processedMessages,
    skippedOutsideSelection, skippedInvalid, skippedOverLimit, duplicateContents, truncatedBodies,
    partial:skippedInvalid>0 || skippedOverLimit>0 || truncatedBodies>0}};
}

/** Local aggregate projections, not permissions or source pointers. No bodies retained. */
export type SharedTermDetail={
  term:string;
  chats:{peerId:string, matched:number, sampled:number}[];
  days:{day:string, count:number}[];
  missingDates:number;
  omittedDays:number;
  omittedMessages:number;
  related:{term:string, count:number}[];
};
/** Only called on the controller's bounded, already validated native sample.
 * Shares the ranking tokenizer and canonical text scope; fail closed on divergence.
 * UTC observed days only; absent dates are not zero-activity claims. */
export function buildSharedTermDetails(messages:readonly TermMessage[], selected:readonly string[], report:SharedTermReport):Map<string, SharedTermDetail> {
  if(messages.length>2400||selected.length<2||selected.length>12||report.terms.length>50) throw new Error('invalid_detail_scope');
  const peers=new Set(selected), seen=new Set<string>(), samples=new Map(selected.map(p=>[p, 0]));
  const rows=new Map(report.terms.map((t, index)=>[t.term, {index, matches:new Map<string, number>(), days:new Map<string, number>(), missing:0}]));
  // Count each unordered pair once in a bounded symmetric matrix.
  const size=report.terms.length;
  const pairs=new Uint32Array(size*size);
  for(const m of messages) {
    if(!peers.has(m.peerId)||!Number.isSafeInteger(m.mid)||m.mid<=0||typeof m.text!=='string') continue;
    const id=JSON.stringify([m.peerId, m.mid]);if(seen.has(id)) continue;seen.add(id);
    const body=normalize(m.text.slice(0, 8000));if(!body) continue;
    samples.set(m.peerId, samples.get(m.peerId)!+1);
    const found=[...tokenize(body)].flatMap(term=>{const row=rows.get(term);return row?[row]:[];});
    // Native Message.date is Unix seconds. Invalid/absent dates remain unknown.
    const seconds=m.date;
    const day=typeof seconds==='number'&&Number.isSafeInteger(seconds)&&seconds>0&&seconds<=253402300799?new Date(seconds*1000).toISOString().slice(0, 10):null;
    for(let i=0;i<found.length;i++) {
      const row=found[i];row.matches.set(m.peerId, (row.matches.get(m.peerId)||0)+1);
      if(day)row.days.set(day, (row.days.get(day)||0)+1);else row.missing++;
      for(let j=i+1;j<found.length;j++) {
        const a=Math.min(row.index, found[j].index), b=Math.max(row.index, found[j].index);
        pairs[a*size+b]++;
      }
    }
  }
  if([...samples.values()].reduce((a, b)=>a+b, 0)!==report.coverage.processedMessages) throw new Error('detail_sample_mismatch');
  const result=new Map<string, SharedTermDetail>();
  for(const t of report.terms) {
    const row=rows.get(t.term)!;
    const chats=selected.map(peerId=>({peerId, matched:row.matches.get(peerId)||0, sampled:samples.get(peerId)||0}));
    const total=chats.reduce((n, c)=>n+c.matched, 0);
    if(total!==t.messageCount||chats.filter(c=>c.matched>0).length!==t.distinctChatCount) throw new Error('detail_count_mismatch');
    const allDays=[...row.days].sort(([a], [b])=>a.localeCompare(b));
    const omitted=allDays.slice(0, Math.max(0, allDays.length-30));
    result.set(t.term, {term:t.term, chats, days:allDays.slice(-30).map(([day, count])=>({day, count})), missingDates:row.missing,
      omittedDays:omitted.length, omittedMessages:omitted.reduce((n, [,count])=>n+count, 0),
      related:report.terms.flatMap((other, index)=>{
        if(index===row.index) return [];
        const count=pairs[Math.min(index, row.index)*size+Math.max(index, row.index)];
        return count?[{term:other.term, count}]:[];
      }).sort((a, b)=>b.count-a.count||a.term.localeCompare(b.term)).slice(0, 8)});
  }
  return result;
}
