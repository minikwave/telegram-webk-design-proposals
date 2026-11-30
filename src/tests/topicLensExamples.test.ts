import {describe, it, expect} from 'vitest';
import {analyzeLocal} from '@components/chat/topicLens/model';
import {topicGroupAllowsContent, topicMessageAllowsContent} from '@components/chat/topicLens/contentProtection';
import type {Message} from '@layer';

const rows = [
 ['loanword', '공항에서 파일럿을 만났대요.', 'other'],
 ['separate file mention', '파일럿이 보낸 압축파일을 받았어요.', 'files'],
 ['reported weather', '내일은 오늘보다 추울 거래요.', 'other'],
 ['trade even with reported speech', '내일은 추울 거래요. 거래량을 확인했어요.', 'market'],
 ['trade noun phrase', '오늘 체결한 건 현물 거래요.', 'market'],
 ['document with a destination', '회의록을 드라이브에 올렸어요.', 'files'],
 ['scheduling with minutes', '회의록을 검토할 회의가 있어요.', 'planning'],
 ['camera', '사진기를 새로 샀어요.', 'other'],
 ['photo from a camera', '사진기로 찍은 사진을 올렸어요.', 'files'],
 ['timed visit', 'Swing by my office around three.', 'planning'],
 ['noon office visit', 'Stop by the office before noon.', 'planning'],
 ['untimed office', 'The office is around three miles away.', 'other'],
 ['photo club', 'I uploaded the bridge photos to our folder.', 'files'],
 ['school', 'Those attachments include the assignment notes.', 'files'],
 ['control', 'My profile was updated.', 'other'],
 ['사진 모임', '토요일 집합 장소는 동문이에요. 오전 10시 30분에 만나요.', 'planning'],
 ['산책 모임', '내일 집결 장소는 강변 입구예요.', 'planning'],
 ['수학 수업', '집합의 원소는 세 개예요.', 'other'],
 ['동아리', '금요일 일곱 시에 정문 앞에서 만나자.', 'planning'],
 ['가족', '엄마 병원 예약 다음 주 화요일로 바꿨어.', 'planning'],
 ['학교', '발표 순서표 첨부했어.', 'files'],
 ['여행', '기차표 캡처 올려뒀어.', 'files'],
 ['동네', '내일 도서관 문 여나요?', 'questions'],
 ['school', 'Can someone bring the projector?', 'questions'],
 ['family', 'Lunch at grandma’s at noon on Sunday.', 'planning'],
 ['trip', 'Here is the boarding pass PDF.', 'files'],
 ['통제', '이번 주 회의 일정은 내일 공지합니다.', 'planning'],
 ['통제', '축제 사진 파일을 올려요.', 'files'],
 ['control', 'Our meeting deadline is Friday.', 'planning'],
 ['control', 'Question about the assignment.', 'questions'],
 ['additional', '모레 저녁에 연습하자.', 'planning'], ['additional', 'Can you bring a blanket?', 'questions'],
 ['additional', 'The new spreadsheet is here.', 'files'], ['additional', '우리 내일 저녁 먹을까?', 'questions'],
 ['additional', 'Lunch was lovely.', 'other'], ['additional', 'I run on Monday.', 'other'],
 ['additional', '안녕 잘 지내', 'other'], ['additional', 'The wallet fee changed.', 'wallet'],
 ['additional', '환불 영수증입니다.', 'payments'], ['additional', 'https://example.invalid/schedule', 'excluded']
];
describe('everyday phrases with more than one meaning', () => {
  it.each([
    ['토요일 두 시에 정문 앞에서 보자.', 'planning'],
    ['내일 다시 생각해 보자.', 'other'],
    ['See you at the west entrance after class.', 'planning'],
    ['I can see you in the reflection at noon.', 'other'],
    ['발표용 슬라이드를 보냈어요.', 'files'],
    ['The deck is in the shared folder.', 'files'],
    ['The deck on our porch needs repair.', 'other'],
    ['컴파일이 실패했어요.', 'development'],
    ['The nightly build failed on CI.', 'development'],
    ['We build birdhouses on weekdays.', 'other']
  ])('classifies %s as %s', (text, topic) => {
    const {messages} = analyzeLocal([{mid: 1, date: 1, text, peerId: '42'}], '42');
    expect(messages[0].topicId).toBe(topic);
  });
});

describe('everyday topics on a bounded bilingual example set', () => {
  it.each(rows)('%s / %s → %s', (_, text, topic) => {
    const result = analyzeLocal([{mid: 1, date: 1, text, peerId: '42'}], '42');
    expect(result.messages[0]?.topicId ?? 'excluded').toBe(topic);
  });
});
describe('protected sources', () => {
  it('admits only a group whose copy policy is known and permits copying', () => {
    expect(topicGroupAllowsContent({_: 'channel', pFlags: {}})).toBe(true);
    for(const p of [undefined, {_: 'chatForbidden'}, {_: 'channel'}, {_: 'chat', pFlags: {noforwards:true}}])
      expect(topicGroupAllowsContent(p)).toBe(false);
  });
  it.each([{pFlags:{noforwards:true}}, {pFlags:{is_scheduled:true}}, {pFlags:{ephemeral:true}, ephemeral_id:1}, {pFlags:{}, ttl_period:90}])('skips restricted message records', fields => {
    expect(topicMessageAllowsContent({_: 'message', ...fields} as Message.message)).toBe(false);
  });
});
