import { h } from './dom';

let current: HTMLElement | null = null;

export function toast(text: string, actions: { label: string; onClick: () => void }[] = [], ms = 0) {
  dismissToast();
  const el = h(
    'div',
    { class: 'toast', role: 'status' },
    h('span', {}, text),
    h('div', { class: 'actions' }, ...actions.map((a) => h('button', { class: 'tbtn', onclick: () => (dismissToast(), a.onClick()) }, a.label))),
  );
  document.body.append(el);
  current = el;
  if (ms) setTimeout(() => current === el && dismissToast(), ms);
}

export function dismissToast() {
  current?.remove();
  current = null;
}
