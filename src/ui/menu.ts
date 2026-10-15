import { getSettings, prefersReducedMotion, updateSettings, type Settings } from '../settings';
import { h, segmented } from './dom';
import { openPanel } from './panels';

export interface MenuContext {
  inGame: boolean;
  leaveGame(): void;
}

export function openMenu(ctx: MenuContext) {
  const later = (label: string) =>
    h('li', {}, h('button', { class: 'row-btn', disabled: true }, label, h('span', { class: 'note' }, 'Needs sign-in, coming next')));
  const list = h(
    'ul',
    { class: 'rows' },
    h('li', {}, h('button', { class: 'row-btn', onclick: () => openSettings() }, 'Settings')),
    later('Leaderboard'),
    later('Friends'),
    later('Profile'),
    later('Sign in'),
    ctx.inGame && h('li', {}, h('button', { class: 'row-btn danger', onclick: () => ctx.leaveGame() }, 'Leave game')),
  );
  openPanel('Menu', list);
}

export function openSettings() {
  const s = getSettings();
  const onOff = (key: keyof Settings, label: string, hint?: string) =>
    row(
      label,
      hint,
      segmented(
        [
          { value: 'on', label: 'On' },
          { value: 'off', label: 'Off' },
        ],
        s[key] ? 'on' : 'off',
        (v) => updateSettings({ [key]: v === 'on' } as Partial<Settings>),
        label,
      ),
    );
  const list = h(
    'ul',
    { class: 'rows' },
    onOff('sound', 'Sound'),
    row(
      'Board',
      '2D is lighter on older phones.',
      segmented(
        [
          { value: '3d', label: '3D' },
          { value: '2d', label: '2D' },
        ],
        s.view,
        (v) => updateSettings({ view: v }),
        'Board',
      ),
    ),
    onOff('animations', 'Capture animations', 'The taken piece falls before it leaves the board.'),
    onOff('autoFlip', 'Turn the board each move', 'For two players on one screen.'),
    prefersReducedMotion() && h('li', {}, h('p', { class: 'setting hint' }, 'Your system asks for reduced motion, so camera drift and shake are off.')),
  );
  openPanel('Settings', list);
}

function row(label: string, hint: string | undefined, control: HTMLElement) {
  return h(
    'li',
    {},
    h('div', { class: 'setting' }, h('div', {}, h('span', { class: 'label' }, label), hint && h('span', { class: 'hint' }, hint)), control),
  );
}
