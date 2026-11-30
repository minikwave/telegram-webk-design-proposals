import {describe, expect, it, vi} from 'vitest';
import {analyzeLocal, replayTopicAnalysis} from '@components/chat/topicLens/model';
import {sampleTopicHistory} from '@components/chat/topicLens/historySampling';
import {verifyTopicAnalysis} from '@components/chat/topicLens/topicReportGuard';

const peer = '-42';
const rows = ['https://example.invalid/file', ' ', 'SDK에서는 동일합니다.', 'PDF로만 보냈어요.', 'A rapid current.',
  'ＨＴＴＰＳ：／／example.invalid/test', 'PDF로만 보냈어요.'];
const items = rows.map((text, i) => ({text, peerId:peer, date:1, mid:i+1}));
const signal = () => new AbortController().signal;

describe('single-chat multilingual history and report replay', () => {
  it('counts link-only, full-width URLs and whitespace as exclusions and verifies the remaining report', async() => {
    const result = await sampleTopicHistory({
      peerId:peer, loadPage:()=>({history:items.map(x=>x.mid), isEnd:{top:true}}),
      getCachedMessage:mid=>({...items[mid-1], message:rows[mid-1]})
    });
    expect(result.scope).toMatchObject({observedMessages:7, excludedMessages:3});
    const report = analyzeLocal(result.messages, peer);
    expect(report.messages.map(x=>x.topicId)).toEqual(['development', 'files', 'other', 'files']);
    expect(report.scope.unique).toBe(3);
    expect(await verifyTopicAnalysis(report, result.messages, peer, signal())).toBe(true);
  });

  it('skips a body if its only classifiable text falls beyond the analysis cap', async() => {
    const result = await sampleTopicHistory({peerId:peer, loadPage:()=>({history:[1], isEnd:{top:true}}),
      getCachedMessage:()=>({peerId:peer, mid:1, date:1, message:'https://x.invalid/'+ 'x'.repeat(8000)+' document'})});
    expect(result.messages).toHaveLength(0);
    expect(result.scope.excludedMessages).toBe(1);
  });

  it('keeps duplicate detection across batches and rejects a consistently relabeled report', async() => {
    const inputs = Array.from({length:32}, (_, i)=>({...items[2], mid:i+1}));
    const report = analyzeLocal(inputs, peer);
    expect((await replayTopicAnalysis(inputs, peer, signal())).messages).toEqual(report.messages);
    expect(report.scope.unique).toBe(1);
    report.results[0]={id:'files', label:'자료 · 콘텐츠', count:32};
    for(const m of report.messages) m.topicId='files';
    expect(await verifyTopicAnalysis(report, inputs, peer, signal())).toBe(false);
  });

  it('does not publish a replay cancelled during a long batch run', async() => {
    const c = new AbortController();
    const inputs = Array.from({length:32}, (_, i) => ({...items[2], mid:i + 1}));
    const report = analyzeLocal(inputs, peer);
    let now = 0;
    const clock = vi.spyOn(performance, 'now').mockImplementation(() => now += 10);
    const timer = setTimeout(() => c.abort(), 0);
    try {
      await expect(verifyTopicAnalysis(report, inputs, peer, c.signal)).rejects.toThrow('topic_cancelled');
    } finally {
      clearTimeout(timer);
      clock.mockRestore();
    }
  });
});
