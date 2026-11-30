/* Topic Lens private UI messages. Temporary until upstream language-pack integration. GPL-3.0-only. */
export const COPY={
 ko:{
  retryReturn:'이 검색 조건으로 다시 시도', returnNetwork:'대화 기록을 불러오지 못했습니다. 연결을 확인한 뒤 다시 시도해 주세요.', returnEnded:'이전 검색으로 돌아갈 수 있는 시간이 끝났거나 대화 상태가 바뀌었습니다. 새로 분석해 주세요.',
  lastOpened:'방금 읽은 원문', newSearch:'새로 분석하기', returnResults:'이전 검색 결과로 돌아가기', returnMissing:'읽던 메시지가 현재 결과에 없습니다.',
  forumTopicNumber:'토픽 #{id}',
  scopeSummary:'분류한 메시지 {count}개 · 범위 보기', resultPages:'결과 페이지', prevPage:'이전', nextPage:'다음', pageNumber:'{total}쪽 중 {page}쪽',
  showSample:'표본 메시지 전체 보기',
  otherTopicMatches:'이 주제에는 없지만 다른 주제에 일치하는 메시지가 있습니다.',
  searchAcrossTopics:'같은 검색어로 전체 주제 보기',
  protectedChat:'콘텐츠를 보호하거나 접근을 확인할 수 없는 대화입니다. 다른 대화를 선택해 주세요.',
  historyBusy:'이전 기록 조회가 아직 끝나지 않았습니다. 잠시 후 다시 시도하세요. 계속 발생하면 클라이언트를 새로고침하세요.',
  viewTitle:'임시 개인 주제 {count}/{max}', viewDisclosure:'현재 분석에서만 이름 있는 조건을 재사용합니다. 분석 초기화 또는 창 닫기 시 모두 삭제됩니다. 목록 삭제는 현재 적용된 조건을 지우지 않습니다.', viewName:'주제 이름', viewSave:'현재 입력 조건 저장', viewInvalid:'중복되지 않는 이름과 유효한 문구를 입력하세요. 최대 8개 주제, 이름 최대 40자입니다.', viewDelete:'삭제', viewDeleteName:'{name} 임시 주제 삭제',
  chatNumber:'채팅 {ordinal}', chatNamed:'채팅 {ordinal} · {title}', chatUnavailable:'채팅 정보 없음', sourceNamedLabel:'{chat} · #{id}', sourceNamedAria:'{chat}의 원문 {id} 열기', detailChats:'채팅별 표본 분포', detailChat:'채팅 {peer}', detailRatio:'{sampled}개 중 {matched}개', detailNoSample:'분석 표본 없음', detailTimeline:'관측 일자 (UTC)', detailObserved:'최근 관측일 최대 30개 · 전체 기간 통계 아님', detailNoDates:'확인된 시각 없음', detailMissing:'시각 미확인 {count}개', detailOmitted:'이전 관측일 {days}개 · 메시지 {count}개 생략', detailRelated:'함께 등장한 공통 용어', detailRelatedNote:'동일 표본 메시지의 동시 등장만 집계합니다. 의미나 인과관계를 판단하지 않습니다.', detailNoRelated:'동시 등장한 공통 용어 없음',
  personalFilter:'개인 조건 필터', personalActive:'적용 중', personalDisclosure:'현재 표본의 최대 200자 미리보기만 검색합니다. 조건은 임시이며 기본 분류와 통계는 변경되지 않습니다.', personalPhrases:'문구 (쉼표로 구분, 최대 6개)', personalMode:'일치 조건', personalAny:'하나 이상', personalAll:'모두 일치', personalApply:'조건 적용', personalClear:'조건 지우기', personalInvalid:'빈 문구 없이 최대 6개, 문구당 최대 80자로 입력하세요. 기존 적용 조건은 유지됩니다.', personalApplied:'적용된 조건: {mode} · {count}개 문구',
  previewSearch:'메시지 미리보기 검색 (최대 200자)', termSearch:'공통 용어 검색', clearQuery:'검색 지우기', sortResults:'결과 정렬', sortCoverage:'채팅 범위순', sortMessages:'메시지 수순', sortName:'이름순', visibleMessages:'전체 표본 {total}개 중 {shown}개 표시', visibleTerms:'공통 용어 {total}개 중 {shown}개 표시', noMatches:'검색 조건과 일치하는 결과가 없습니다.',
  addTaskChatAria:'{chat} 메시지 {id}에서 후속 작업 만들기', addTask:'후속 작업 만들기', addTaskAria:'메시지 {id}에서 후속 작업 만들기', taskSourceGone:'이 메시지로 작업을 열 수 없습니다. 원문을 확인한 뒤 다시 시도하세요.',
  topics:'주제별 보기', topicsAria:'이 채팅의 개인용 주제별 보기', topicsClose:'주제별 보기 닫기',
  chatPrivate:'이 채팅 · 개인용 임시 분석', disclosure:'분석을 위해 메시지를 외부 분석 서비스로 보내지 않습니다. 이 브라우저에서만 분류하며 그룹의 토픽 구조는 변경하지 않습니다.',
  shared:'여러 채팅의 공통 용어', analyze:'최근 메시지 분석 시작', limit:'최대 500개 · 사용자가 선택한 대화만 · 언제든 닫기 가능',
  topicObserved:' · 조회한 메시지 {observed}개, 본문 제외 {excluded}개{status}', topicPartial:' · 일부 범위만 확인', topicReachedEnd:' · 이 채팅의 조회 가능한 기록 끝',
  classifying:'확인된 표본을 기기에서 분석하는 중…', radarProgress:'채팅 {done}/{total}개 확인 · 관측 {count}개 메시지', analysisTimeout:'분석 대기 시간이 초과되었습니다. 결과는 폐기했습니다. 다시 시도해 주세요.',
  loading:'메시지 {count}개를 확인하는 중…', cancel:'분석 중단', stale:'원본 메시지가 수정·삭제되거나 접근 범위가 변경됐습니다. 기존 분류는 폐기했습니다.',
  retry:'다시 분석', error:'메시지 접근 상태를 확인할 수 없습니다. 분석 결과를 사용하지 않습니다.', restart:'다시 시작', empty:'검색할 본문이나 일반 문서 이름이 없습니다.', emptyObserved:'메시지 {observed}개를 확인했습니다. 검색할 본문이나 파일 이름이 없는 항목과 보호된 항목 등 {excluded}개를 제외했습니다.', reset:'초기화',
  all:'전체', filter:'주제 필터', resultAria:'주제별 메시지 결과', duplicate:'같은 내용의 메시지', sourceJump:'원문으로 이동', clear:'분석 결과 지우기',
  missingStart:'시작 시각 미확인', missingEnd:'종료 시각 미확인', coverage:'선택한 채팅 · {count}개 메시지 (서로 다른 내용 {unique}개) · {from} ~ {through}{partial} · 전체 대화 통계 아님', truncated:' · 장문 {count}개 일부만 분석', messageId:'메시지 #{id}',
  radarBack:'← 주제별 보기', radarDisclosure:'선택한 채팅에서만 로컬 분석합니다. 커뮤니티 메시지를 외부 서버로 전송하지 않습니다. 같은 글의 재전송은 독립된 근거로 간주하지 않습니다.',
  choose:'공통 용어를 분석할 채팅 선택', radarSelected:'선택된 채팅 {count}개 · 채팅당 최대 100개 메시지', radarAnalyze:'공통 용어 분석', radarLoading:'선택한 채팅에서 메시지를 확인하는 중…',
  radarCoverage:'{chats}개 채팅 · {messages}개 메시지 · 중복 게시물 {duplicates}개{partial} · 전체 대화 통계 아님', radarPartial:' · 일부만 분석됨',
  radarSkipped:' · 본문 미확인/분석 제외 {count}개', radarSources:'원문 근거 {count}개',
  radarResults:'공통으로 언급된 용어', termStats:'채팅 {chats}곳 · 메시지 {messages}개 · 서로 다른 내용 {unique}개', sourceLabel:'원문 {peer} #{id}', sourceAria:'채팅 {peer}의 원문 {id} 열기',
  radarEmpty:'선택한 채팅에서 공통 용어를 발견하지 못했습니다. 메시지 범위 또는 채팅 선택을 변경해 주세요.',
  tooMany:'채팅은 최대 12개까지 선택할 수 있습니다.', invalidSelection:'그룹 또는 채널을 2개 이상 선택해 주세요.', radarFailure:'메시지 분석을 완료하지 못했습니다. 권한과 네트워크를 확인해 주세요.',
  sourcePending:'이전 원문 요청이 아직 끝나지 않았습니다. 완료 후 다시 시도하세요. 계속되면 클라이언트를 새로고침하세요.', sourceOpening:'원본 메시지를 여는 중…', sourceUnavailable:'원문을 열 수 없습니다. 접근 권한이 변경됐을 수 있습니다.', radarStale:'선택한 채팅의 메시지가 수정·삭제되거나 접근 범위가 변경됐습니다. 분석을 다시 시작해 주세요.'
 },
 en:{
  retryReturn:'Retry with these filters', returnNetwork:'Could not load the chat history. Check your connection and try again.', returnEnded:'The return expired or the chat changed. Start a new search to continue.',
  lastOpened:'Last opened', newSearch:'Start a new search', returnResults:'Return to previous results', returnMissing:'The message you were reading is no longer in these results.',
  forumTopicNumber:'Topic #{id}',
  scopeSummary:'{count} messages grouped · View scope', resultPages:'Result pages', prevPage:'Previous', nextPage:'Next', pageNumber:'Page {page} of {total}',
  showSample:'Show all sampled messages',
  otherTopicMatches:'No matches in this topic. Another topic has matching messages.',
  searchAcrossTopics:'Search all topics with this term',
  protectedChat:'This chat is protected or unavailable. Choose another chat.',
  historyBusy:'Earlier history requests are still pending. Try again later. If this persists, reload the client.',
  viewTitle:'Temporary personal topics {count}/{max}', viewDisclosure:'Reuse named conditions in this analysis only. All are cleared on reset or close. Deleting a saved condition does not clear the active filter.', viewName:'Topic name', viewSave:'Save current draft', viewInvalid:'Use a unique name and valid phrases. Up to 8 topics, 40 characters per name.', viewDelete:'Delete', viewDeleteName:'Delete temporary topic {name}',
  chatNumber:'Chat {ordinal}', chatNamed:'Chat {ordinal} · {title}', chatUnavailable:'Chat unavailable', sourceNamedLabel:'{chat} · #{id}', sourceNamedAria:'Open message {id} in {chat}', detailChats:'By selected chat', detailChat:'Chat {peer}', detailRatio:'{matched} of {sampled}', detailNoSample:'No analyzed sample', detailTimeline:'Observed days (UTC)', detailObserved:'Up to 30 latest observed days · not full-history statistics', detailNoDates:'No known timestamps', detailMissing:'Unknown timestamps: {count}', detailOmitted:'{days} earlier observed days · {count} messages omitted', detailRelated:'Co-occurring shared terms', detailRelatedNote:'Counts only terms in the same sampled message; no semantic or causal relationship inferred.', detailNoRelated:'No co-occurring shared terms',
  personalFilter:'Personal filter', personalActive:'Active', personalDisclosure:'Search only the retained previews (up to 200 characters). Temporary filters do not change classification or totals.', personalPhrases:'Phrases (comma-separated, up to 6)', personalMode:'Match condition', personalAny:'Any phrase', personalAll:'All phrases', personalApply:'Apply filter', personalClear:'Clear filter', personalInvalid:'Enter up to 6 non-empty phrases, each up to 80 characters. The applied filter is unchanged.', personalApplied:'Applied: {mode} · {count} phrases',
  previewSearch:'Search message previews (up to 200 characters)', termSearch:'Search shared terms', clearQuery:'Clear search', sortResults:'Sort results', sortCoverage:'Chat coverage', sortMessages:'Message count', sortName:'Name', visibleMessages:'Showing {shown} of {total} sampled messages', visibleTerms:'Showing {shown} of {total} shared terms', noMatches:'No matching results.',
  addTaskChatAria:'Create follow-up from message {id} in {chat}', addTask:'Create follow-up', addTaskAria:'Create follow-up from message {id}', taskSourceGone:'Could not start a follow-up. Check the original message and try again.',
  topics:'Topics', topicsAria:'Personal topic view for this chat', topicsClose:'Close topic view',
  chatPrivate:'This chat · private temporary analysis', disclosure:'Messages are classified in this browser, not sent to external analysis services. This does not change the group’s Topics.',
  shared:'Common terms across chats', analyze:'Analyze recent messages', limit:'Up to 500 messages · selected chat only · close anytime',
  topicObserved:' · checked {observed} history items, excluded {excluded} without classifiable text{status}', topicPartial:' · partial window', topicReachedEnd:' · reached accessible history end',
  classifying:'Analyzing the collected sample on this device…', radarProgress:'Checked {done}/{total} chats · {count} history items observed', analysisTimeout:'Analysis timed out. Results were discarded. Please try again.',
  loading:'Checking {count} messages…', cancel:'Cancel analysis', stale:'A message was edited/deleted or chat access changed. Previous results were discarded.',
  retry:'Analyze again', error:'Message access could not be verified. Results are unavailable.', restart:'Try again', empty:'No searchable messages or document names found.', emptyObserved:'Checked {observed} history items. Excluded {excluded} protected or unreadable items, or items with no searchable text or filename.', reset:'Reset',
  all:'All', filter:'Topic filter', resultAria:'Topic message results', duplicate:'Duplicate content', sourceJump:'Jump to message', clear:'Clear results',
  missingStart:'Time unavailable', missingEnd:'Time unavailable', coverage:'Selected chat · {count} messages ({unique} unique) · {from} – {through}{partial} · not full-chat statistics', truncated:' · {count} long messages partially analyzed', messageId:'Message #{id}',
  radarBack:'← Topics', radarDisclosure:'Only the chats you select are analyzed locally. Community messages are never uploaded. Reposts do not count as independent evidence.',
  choose:'Choose chats for common-term analysis', radarSelected:'{count} chats selected · up to 100 messages per chat', radarAnalyze:'Analyze common terms', radarLoading:'Reading the selected chats…',
  radarCoverage:'{chats} chats · {messages} messages · {duplicates} duplicate posts{partial} · not full-chat statistics', radarPartial:' · partial sample',
  radarSkipped:' · {count} unreadable/excluded items', radarSources:'{count} source messages',
  radarResults:'Shared terms', termStats:'{chats} chats · {messages} messages · {unique} distinct texts', sourceLabel:'Message {peer} #{id}', sourceAria:'Open message {id} in chat {peer}',
  radarEmpty:'No common terms found. Change your selection or analyze a different range.',
  tooMany:'Select up to 12 chats.', invalidSelection:'Choose at least two groups or channels.', radarFailure:'Analysis could not finish. Check access and connectivity.',
  sourcePending:'An earlier source request is still pending. Try again after it finishes. If this persists, reload the client.', sourceOpening:'Opening the original message…', sourceUnavailable:'Could not open the message. Access may have changed.', radarStale:'Messages were edited/deleted or access changed in a selected chat. Please run the analysis again.'
 }
} as const;
export type CopyKey=keyof typeof COPY['ko'];
export const topicLang=(value:string|undefined|null):'ko'|'en'=>/^ko(?:[-_]|$)/i.test(value||'')?'ko':'en';
export function topicCopy(locale:string|undefined|null, key:CopyKey, vars:Record<string, string|number>={}):string {
 const template:string=COPY[topicLang(locale)][key];
 return template.replace(/\{([a-z]+)\}/g, (_, name:string)=>Object.prototype.hasOwnProperty.call(vars, name)?String(vars[name]):'{'+name+'}');
}
const TOPIC_EN:Record<string, string>={development:'Development & API', wallet:'Wallet & accounts', market:'Markets & trading', staking:'Staking & loans', payments:'Payments & settlement', planning:'Plans & schedules', questions:'Questions & answers', files:'Files & media', games:'Games & play', community:'Announcements', other:'Other / unclassified'};
export function topicLabel(locale:string|undefined|null, id:string, koreanFallback:string):string {return topicLang(locale)==='ko'?koreanFallback:(TOPIC_EN[id]||id)}
