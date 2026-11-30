import {cache} from './host.js';
export default class TestPeerPicker {
  constructor({appendTo, onChange}) {
    this.container = appendTo;
    this.onChange = onChange;
    for (const peer of [-11,-22,-33]) {
      const label = document.createElement('label');
      const input = document.createElement('input');
      input.type = 'checkbox';
      input.value = String(peer);
      input.addEventListener('change', () => onChange(this.getSelected().length));
      label.append(input, cache.getPeer(peer).title);
      appendTo.append(label);
    }
  }
  setLimit() {}
  addInitial(peers) {
    for (const input of this.container.querySelectorAll('input')) input.checked = peers.includes(Number(input.value));
    this.onChange(this.getSelected().length);
  }
  getSelected() { return Array.from(this.container.querySelectorAll('input:checked'), input => Number(input.value)); }
  destroy() { this.container.replaceChildren(); }
}
