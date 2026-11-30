/* Validate results crossing the local Worker -> native Telegram UI boundary.
 * SPDX-License-Identifier: GPL-3.0-only
 * Worker classification never authorizes reading or navigating to a new source.
 */
import {TOPIC_DEFS, analyzeLocal, replayTopicAnalysis, type IndexedMessage, type TopicAnalysis, type TopicId} from './model';
const allowedTopics=new Map<string, string>([
  ...TOPIC_DEFS.map(x=>[x.id, x.label] as [string, string]),
  ['other', '기타 · 미분류']
]);
const keys=(v:unknown, expected:readonly string[], optional:readonly string[]=[]):v is Record<string, unknown>=>{
  if(!v||typeof v!=='object'||Array.isArray(v)) return false;
  const actual=Object.keys(v);
  return expected.every(k=>Object.prototype.hasOwnProperty.call(v, k)) &&
    actual.every(k=>expected.includes(k)||optional.includes(k));
};
const count=(v:unknown):v is number=>typeof v==='number'&&Number.isSafeInteger(v)&&v>=0;
const sameDate=(a:number|null, b:number|null)=>a===b;
function validReportEnvelope(value:unknown, inputs:readonly IndexedMessage[], peerId:string):value is TopicAnalysis {
  if(!keys(value, ['results', 'messages', 'scope'])||!Array.isArray(value.messages)||
      value.messages.length!==inputs.length||value.messages.length>500||!Array.isArray(value.results)||
      value.results.length>allowedTopics.size) return false;
  const scopes=['processed', 'unique', 'truncatedBodies', 'fromDate', 'throughDate'];
  if(!keys(value.scope, scopes)) return false;
  const scope=value.scope;
  if(!count(scope.processed)||scope.processed!==inputs.length||!count(scope.unique)||
    scope.unique>inputs.length||!count(scope.truncatedBodies) || scope.truncatedBodies>inputs.length) return false;
  const resultCounts=new Map<string, number>();
  for(const row of value.results) {
    if(!keys(row, ['id', 'label', 'count'])||typeof row.id!=='string'||!allowedTopics.has(row.id)||
       typeof row.label!=='string'||row.label!==allowedTopics.get(row.id)||
       !count(row.count)||row.count<1||resultCounts.has(row.id)) return false;
    resultCounts.set(row.id, row.count);
  }
  const found=new Map<string, number>();
  let unique=0, truncated=0;
  const dates:number[]=[];
  for(let i=0;i<inputs.length;i++) {
    const source=inputs[i];const item=value.messages[i];
    if(!keys(item, ['mid', 'peerId', 'text', 'date', 'topicId', 'duplicate'], ['truncated'])||
      source.peerId!==peerId||item.peerId!==peerId||item.mid!==source.mid||
      typeof item.text!=='string'||item.text!==source.text.slice(0, 200)||
      item.date!==source.date||item.truncated!==source.truncated||
      typeof item.duplicate!=='boolean'||typeof item.topicId!=='string'||
      !allowedTopics.has(item.topicId)) return false;
    if(!item.duplicate)unique++;
    if(item.truncated)truncated++;
    if(Number.isFinite(item.date)&&item.date>0)dates.push(item.date);
    found.set(item.topicId, (found.get(item.topicId)||0)+1);
  }
  const first=dates.length?Math.min(...dates):null;
  const last=dates.length?Math.max(...dates):null;
  if(scope.unique!==unique||scope.truncatedBodies!==truncated ||
    !sameDate(scope.fromDate as number|null, first)||!sameDate(scope.throughDate as number|null, last)||
    found.size!==resultCounts.size) return false;
  for(const [topic, n] of found) if(resultCounts.get(topic)!==n) return false;
  return true;
}

function agreesWithClassifier(value: TopicAnalysis, expected: TopicAnalysis) {
  if(expected.messages.length!==value.messages.length || expected.results.length!==value.results.length) return false;
  for(let i=0;i<expected.messages.length;i++) {
    const actual=value.messages[i], correct=expected.messages[i];
    if(actual.topicId!==correct.topicId || actual.duplicate!==correct.duplicate ||
       actual.mid!==correct.mid || actual.text!==correct.text) return false;
  }
  for(let i=0;i<expected.results.length;i++) {
    const actual=value.results[i], correct=expected.results[i];
    if(actual.id!==correct.id || actual.label!==correct.label || actual.count!==correct.count) return false;
  }
  return true;
}


export function validTopicAnalysis(value:unknown, inputs:readonly IndexedMessage[], peerId:string):value is TopicAnalysis {
  return validReportEnvelope(value, inputs, peerId) && agreesWithClassifier(value, analyzeLocal(inputs, peerId));
}

export async function verifyTopicAnalysis(value:unknown, inputs:readonly IndexedMessage[], peerId:string, signal:AbortSignal):Promise<boolean> {
  if(!validReportEnvelope(value, inputs, peerId)) return false;
  const expected = await replayTopicAnalysis(inputs, peerId, signal);
  return !signal.aborted && agreesWithClassifier(value, expected);
}
