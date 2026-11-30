/** Keep uncommitted IME text in the input without refiltering the current results. */
const composing = new WeakSet<EventTarget>();

export function committedInput(commit: (value: string) => void, start?: () => void) {
  const input = (event: Event) => event.currentTarget as HTMLInputElement;
  return {
    onCompositionStart(event: CompositionEvent) {
      composing.add(input(event));
      start?.();
    },
    onCompositionEnd(event: CompositionEvent) {
      const field = input(event);
      composing.delete(field);
      if(field.isConnected) commit(field.value);
    },
    onInput(event: InputEvent) {
      const field = input(event);
      if(field.isConnected && !event.isComposing && !composing.has(field)) commit(field.value);
    }
  };
}

export function composingKey(event: KeyboardEvent) {
  return event.isComposing || event.keyCode === 229 || (!!event.target && composing.has(event.target));
}
