import { h } from './dom';

export interface PanelHandle {
  close(): void;
  body: HTMLElement;
}

let current: { el: HTMLElement; catcher: HTMLElement; onClose?: () => void } | null = null;

// Opens a panel over the scene. Only one is open at a time.
export function openPanel(title: string, content: HTMLElement, opts: { onClose?: () => void; modal?: boolean } = {}): PanelHandle {
  closePanel();
  const body = h('div', { class: 'panel-body' }, content);
  const titleId = `panel-${Math.random().toString(36).slice(2, 8)}`;
  const el = h(
    'section',
    { class: 'panel', role: 'dialog', 'aria-labelledby': titleId },
    h('header', { class: 'panel-head' }, h('h2', { id: titleId }, title), h('button', { class: 'tbtn', onclick: () => closePanel() }, 'Close')),
    body,
  );
  // Clicking outside closes, unless the panel asks to stay.
  const catcher = h('div', { class: 'panel-catch', onclick: () => !opts.modal && closePanel() });
  document.body.append(catcher, el);
  current = { el, catcher, onClose: opts.onClose };
  document.body.classList.add('panel-open');
  dispatchEvent(new CustomEvent('ob:panel', { detail: { open: true } }));
  requestAnimationFrame(() => requestAnimationFrame(() => el.classList.add('open')));
  (el.querySelector('.panel-head .tbtn') as HTMLElement | null)?.focus({ preventScroll: true });
  return { close: closePanel, body };
}

export function closePanel() {
  if (!current) return;
  const { el, catcher, onClose } = current;
  current = null;
  document.body.classList.remove('panel-open');
  dispatchEvent(new CustomEvent('ob:panel', { detail: { open: false } }));
  catcher.remove();
  el.classList.remove('open');
  const done = () => el.remove();
  el.addEventListener('transitionend', done, { once: true });
  setTimeout(done, 400);
  onClose?.();
}

export function panelOpen() {
  return current !== null;
}

addEventListener('keydown', (e) => {
  if (e.key === 'Escape' && current) closePanel();
});
