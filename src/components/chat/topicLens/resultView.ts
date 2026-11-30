/* Local presentation only. SPDX-License-Identifier: GPL-3.0-only */
import type {ClassifiedMessage, TopicId} from './model';
import type {SharedTerm} from './sharedTerms';
export const MAX_RESULT_QUERY=80;
export const MAX_PERSONAL_QUERY=240;
export type PersonalMatchMode='any'|'all';
export type PersonalPreviewFilter=Readonly<{mode:PersonalMatchMode;terms:readonly string[]}>;
/** A temporary literal-phrase condition, not a new classifier or stored topic. */
export function parsePersonalPreviewFilter(raw:string, mode:PersonalMatchMode):PersonalPreviewFilter|null {
 if(typeof raw!=='string'||raw.length>MAX_PERSONAL_QUERY||!['any', 'all'].includes(mode)) throw new TypeError('INVALID_PERSONAL_FILTER');
 if(!raw.trim()) return null;
 const pieces=raw.normalize('NFKC').split(',').map(x=>x.toLowerCase().trim());
 if(pieces.length>6||pieces.some(x=>!x||x.length>80)) throw new TypeError('INVALID_PERSONAL_FILTER');
 return Object.freeze({mode, terms:Object.freeze([...new Set(pieces)])});
}
/** Named local filters belong to one analysis lifetime; never persist or transmit. */
export const MAX_PERSONAL_VIEWS=8;
export const MAX_PERSONAL_NAME=40;
export type NamedPersonalView=Readonly<{name:string;key:string;filter:PersonalPreviewFilter}>;
export function addPersonalView(views:readonly NamedPersonalView[], name:string, raw:string, mode:PersonalMatchMode):readonly NamedPersonalView[] {
 if(typeof name!=='string'||name.length>MAX_PERSONAL_NAME||views.length>=MAX_PERSONAL_VIEWS) throw new TypeError('INVALID_PERSONAL_VIEW');
 const clean=name.normalize('NFKC').trim();const key=clean.toLowerCase();
 if(!clean||clean.length>MAX_PERSONAL_NAME||/[\u0000-\u001f\u007f-\u009f\u202a-\u202e\u2066-\u2069]/u.test(clean)||views.some(v=>v.key===key)) throw new TypeError('INVALID_PERSONAL_VIEW');
 const filter=parsePersonalPreviewFilter(raw, mode);if(!filter||filter.terms.join(',').length>MAX_PERSONAL_QUERY) throw new TypeError('INVALID_PERSONAL_VIEW');
 return Object.freeze([...views, Object.freeze({name:clean, key, filter})]);
}
export function removePersonalView(views:readonly NamedPersonalView[], key:string):readonly NamedPersonalView[] {return Object.freeze(views.filter(v=>v.key!==key));}
export type RadarOrder='coverage'|'messages'|'name';
const normalize=(value:string)=>value.normalize('NFKC').toLowerCase().trim();
function queryOf(value:string) {return normalize(value.slice(0, MAX_RESULT_QUERY));}
/** Search only the already retained, at most 200-character native preview. */
export function filterTopicResults(rows:readonly ClassifiedMessage[], topic:TopicId|'other'|'all', query:string, personal:PersonalPreviewFilter|null=null):ClassifiedMessage[] {
 const q=queryOf(query);
 return rows.filter(row=>{
  if(topic!=='all'&&row.topicId!==topic) return false;
  const text=normalize(row.text.slice(0, 200));
  if(q&&!text.includes(q)) return false;
  return !personal||(personal.mode==='all'?personal.terms.every(term=>text.includes(term)):personal.terms.some(term=>text.includes(term)));
 });
}
/** No reclassification, no source expansion, no mutation of the worker report. */
export function filterRadarResults(rows:readonly SharedTerm[], query:string, order:RadarOrder='coverage'):SharedTerm[] {
 if(!['coverage', 'messages', 'name'].includes(order)) throw new TypeError('INVALID_RADAR_ORDER');
 const q=queryOf(query);
 const label=(a:SharedTerm, b:SharedTerm)=>a.term.localeCompare(b.term, 'en');
 return rows.filter(row=>!q||normalize(row.term).includes(q)).sort((a, b)=>order==='name'?label(a, b):order==='messages'?b.messageCount-a.messageCount||b.distinctChatCount-a.distinctChatCount||label(a, b):b.distinctChatCount-a.distinctChatCount||b.uniqueContentCount-a.uniqueContentCount||b.messageCount-a.messageCount||label(a, b));
}

/** Presentation-only chat labels, resolved from the already selected peers' local mirror.
 * Never fetch a peer, pass titles to Workers, or use a title as a source ID.
 */
export type RadarChatLabel=Readonly<{ordinal:number;title:string|null}>;
export function radarChatLabels(selected:readonly string[], readCachedPeer:(peer:number)=>unknown):ReadonlyMap<string, RadarChatLabel> {
 const labels=new Map<string, RadarChatLabel>();
 for(const id of selected.slice(0, 12)) {
  if(labels.has(id)) continue;
  const peer=Number(id);
  if(!/^-[1-9]\d*$/.test(id)||!Number.isSafeInteger(peer)||String(peer)!==id) continue;
  let title:string|null=null;
  try {
   const raw=readCachedPeer(peer);
   if(raw&&typeof raw==='object') {
    const row=raw as {_:unknown;id:unknown;title:unknown};
    if(['chat', 'channel', 'community'].includes(String(row._))&&row.id===Math.abs(peer)&&typeof row.title==='string') {
     const clean=row.title.replace(/[\u0000-\u001f\u007f-\u009f\u061c\u200e\u200f\u202a-\u202e\u2066-\u2069]/gu, ' ').replace(/\s+/gu, ' ').trim();
     const chars=Array.from(clean);
     title=clean?(chars.length>80?chars.slice(0, 79).join('')+'…':clean):null;
    }
   }
  } catch{/* Unavailable cache is not a reason to request additional peer data. */}
  labels.set(id, Object.freeze({ordinal:labels.size+1, title}));
 }
 return labels;
}
