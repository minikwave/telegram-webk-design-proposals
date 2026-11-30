import {committedInput} from '../topicLens/composedInput';

export function bindTaskSearch(field: HTMLInputElement, update: (value: string) => void) {
  let endTimer: number;
  let ending=false;
  const handlers=committedInput(value=>{
    window.clearTimeout(endTimer);
    if(!ending) {
      update(value);
      return;
    }
    // Some keyboards deliver final input after compositionend. A final input wins.
    endTimer=window.setTimeout(()=>{if(field.isConnected) update(field.value);}, 0);
  }, ()=>window.clearTimeout(endTimer));
  field.addEventListener('compositionstart', handlers.onCompositionStart);
  field.addEventListener('compositionend', event=>{
    ending=true;
    handlers.onCompositionEnd(event);
    ending=false;
  });
  field.addEventListener('input', handlers.onInput);
}

/** Read the value after the keyboard's last input event, including edits within a word. */
export function guardTitleSave(field: HTMLInputElement, buttons: HTMLButtonElement[], review?: () => () => boolean) {
  let composing = false;
  let settling = false;
  let before = '';
  let pending: {button: HTMLButtonElement, duringComposition: boolean, valid?: () => boolean} | undefined;
  let timer: number;
  field.addEventListener('compositionstart', () => {
    window.clearTimeout(timer);
    composing = true;
    settling = false;
    before = field.value;
    pending = undefined;
  });
  field.addEventListener('compositionend', (event) => {
    composing = false;
    settling = true;
    const emptyEnd = event.data === '';
    window.clearTimeout(timer);
    timer = window.setTimeout(() => {
      settling = false;
      const intent = pending;
      pending = undefined;
      if(!intent || !field.isConnected || !intent.button.isConnected || intent.button.disabled || intent.button.hidden) return;
      if(intent.duringComposition && emptyEnd && field.value === before) return;
      if(!intent.valid || intent.valid()) intent.button.click();
    }, 0);
  });
  for(const button of buttons) {
    button.addEventListener('click', (event) => {
      if(!composing && !settling) return;
      event.preventDefault();
      event.stopImmediatePropagation();
      pending = {button, duringComposition:composing, valid:review?.()};
    }, true);
  }
}
