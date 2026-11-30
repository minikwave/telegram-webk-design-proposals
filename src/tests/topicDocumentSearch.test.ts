import {describe, expect, it} from 'vitest';
import type {Message} from '@layer';
import {ordinaryDocumentName, topicSearchText} from '../components/chat/documentSearchText';
import {topicMessageAllowsContent} from '../components/chat/topicLens/contentProtection';

const message=(fields:object)=>({_: 'message', pFlags:{}, message:'', ...fields} as Message.message);
const file=(name:string, media:object={}, attributes:object[]=[])=>({
  _:'messageMediaDocument', pFlags:{},
  document:{_:'document', attributes:[{_:'documentAttributeFilename', file_name:name}, ...attributes]},
  ...media
});
describe('ordinary document text in personal search', ()=>{
  it('finds a filename without a caption and retains both when captioned', ()=>{
    expect(topicSearchText(message({media:file('route.pdf')}))).toBe('route.pdf');
    expect(topicSearchText(message({message:'See you soon', media:file('route.pdf')}))).toBe('route.pdf · See you soon');
  });
  it('keeps ordinary captions and does not invent a photo filename', ()=>{
    expect(topicSearchText(message({message:'At the gate', media:{_:'messageMediaPhoto', pFlags:{}}}))).toBe('At the gate');
    expect(topicSearchText(message({media:{_:'messageMediaPhoto', pFlags:{}}}))).toBe('');
  });
  for(const [label, fields] of Object.entries({
    protected:{pFlags:{noforwards:true}}, autoDelete:{ttl_period:60}, timedFile:{media:file('route.pdf', {ttl_seconds:5})},
    oneViewPhoto:{media:{_:'messageMediaPhoto', pFlags:{}, ttl_seconds:2147483647}},
    spoilerMedia:{media:file('route.pdf', {pFlags:{spoiler:true}})}, paid:{media:{_:'messageMediaPaidMedia'}},
    spoilerText:{entities:[{_:'messageEntitySpoiler', offset:0, length:3}]}
  })) it('omits '+label+' from personal indexing', ()=>{
    const candidate=message({message:'sample', media:file('route.pdf'), ...fields});
    expect(topicMessageAllowsContent(candidate)).toBe(false);
    expect(ordinaryDocumentName(candidate)).toBe('');
  });
  it('preserves caption-only behavior for audio, videos, animations and stickers', ()=>{
    for(const kind of ['documentAttributeAudio', 'documentAttributeVideo', 'documentAttributeSticker', 'documentAttributeAnimated', 'documentAttributeCustomEmoji']) {
      expect(topicSearchText(message({message:'caption', media:file('name.pdf', {}, [{_:kind}])}))).toBe('caption');
    }
  });
  it('bounds an ordinary filename and accepts only a leaf name', ()=>{
    expect(ordinaryDocumentName(message({media:file('a'.repeat(200))}))).toHaveLength(160);
    expect(ordinaryDocumentName(message({media:file('folder/file.pdf')}))).toBe('');
  });
});
