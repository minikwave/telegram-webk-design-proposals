/* Open the native follow-up editor from a locally analyzed message. GPL-3.0-only. */
import {createSignal, Show} from 'solid-js';
import rootScope from '@lib/rootScope';
import {allowTopicSource, verifyTopicSource} from './verifyTopicSource';
import {deferAccountAction} from '@components/accountBoundDialog';
import {topicCopy} from './locale';

type Props = {peerId: PeerId, mid: number, locale: string, disabled: boolean, chatLabel?: string, onSourceOpened: () => void};

export default function ResultFollowUpButton(props: Props) {
  const [opening, setOpening] = createSignal(false);
  const [failed, setFailed] = createSignal(false);
  let button: HTMLButtonElement | undefined;
  const isVisibleResult = () => button?.isConnected && !props.disabled && button.closest('details')?.open !== false;

  async function openEditor() {
    if(opening() || !isVisibleResult()) return;
    const {peerId, mid} = props;
    const account = String(rootScope.myId);
    setOpening(true);
    setFailed(false);
    try {
      const current = () => !!isVisibleResult() && String(rootScope.myId) === account &&
        props.peerId === peerId && props.mid === mid;
      const source = await verifyTopicSource(peerId, mid, current);
      if(!current()) return;
      if(!source) {setFailed(true);return;}
      const opened = await deferAccountAction({
        expectedAccount:account, readAccount:()=>String(rootScope.myId),
        subscribe:(event, listener)=>rootScope.addEventListener(event, listener),
        unsubscribe:(event, listener)=>rootScope.removeEventListener(event, listener)
      }, () => import('../sourcebound/FollowUpUI'), ({openFollowUpTask}) => {
        if(!current()) return false;
        openFollowUpTask({peerId, mid, threadId:source.threadId}, allowTopicSource, props.onSourceOpened);
      });
      if(isVisibleResult() && String(rootScope.myId) === account) setFailed(!opened);
    } finally {
      setOpening(false);
    }
  }

  return <>
    <button ref={button} type="button" class="topic-lens-add-task" disabled={props.disabled}
      aria-busy={opening()} aria-label={props.chatLabel ? topicCopy(props.locale, 'addTaskChatAria', {chat:props.chatLabel, id:props.mid}) : topicCopy(props.locale, 'addTaskAria', {id:props.mid})}
      onClick={openEditor}>{topicCopy(props.locale, 'addTask')}</button>
    <Show when={failed()}><small role="alert" class="topic-lens-task-error">{topicCopy(props.locale, 'taskSourceGone')}</small></Show>
  </>;
}
