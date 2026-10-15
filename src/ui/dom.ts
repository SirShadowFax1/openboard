type Attrs = Record<string, string | number | boolean | EventListener | undefined>;
type Child = Node | string | null | undefined | false;

// Small element builder. on* keys add listeners, booleans toggle attributes.
export function h<K extends keyof HTMLElementTagNameMap>(tag: K, attrs: Attrs = {}, ...children: Child[]): HTMLElementTagNameMap[K] {
  const el = document.createElement(tag);
  for (const [k, v] of Object.entries(attrs)) {
    if (v === undefined || v === false) continue;
    if (k.startsWith('on') && typeof v === 'function') el.addEventListener(k.slice(2).toLowerCase(), v);
    else if (k === 'class') el.className = String(v);
    else if (v === true) el.setAttribute(k, '');
    else el.setAttribute(k, String(v));
  }
  for (const c of children) if (c !== null && c !== undefined && c !== false) el.append(c);
  return el;
}

// Two-way switch with words.
export function segmented<T extends string>(
  options: { value: T; label: string }[],
  value: T,
  onChange: (v: T) => void,
  label: string,
): HTMLDivElement {
  const wrap = h('div', { class: 'seg', role: 'radiogroup', 'aria-label': label });
  const buttons = options.map((o) =>
    h('button', {
      role: 'radio',
      'aria-checked': String(o.value === value),
      onclick: () => {
        for (const b of buttons) b.setAttribute('aria-checked', String(b === btn(o.value)));
        onChange(o.value);
      },
    }, o.label),
  );
  const btn = (v: T) => buttons[options.findIndex((o) => o.value === v)];
  wrap.append(...buttons);
  return wrap;
}
