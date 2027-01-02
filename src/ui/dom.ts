type Kid = Node | string | null | false | undefined;
export function h<K extends keyof HTMLElementTagNameMap>(tag: K, props: Record<string, unknown> = {}, ...kids: Kid[]): HTMLElementTagNameMap[K] {
  const e = document.createElement(tag); for (const [k, v] of Object.entries(props)) { if (v === undefined || v === false) continue; if (k.startsWith('on')) e.addEventListener(k.slice(2), v as EventListener); else if (k === 'class') e.className = String(v); else if (k === 'html') e.innerHTML = String(v); else e.setAttribute(k, v === true ? '' : String(v)); } e.append(...kids.filter((q): q is Node | string => q !== null && q !== false && q !== undefined)); return e;
}
const S = (d: string, box = '0 0 24 24'): string => `<svg viewBox="${box}" aria-hidden="true">${d}</svg>`;
export const ICON = {
  helm: S('<path d="M5 14c0-6 3-10 7-11 4 1 7 5 7 11v3H5zM4 17h16M12 10v9M8 13h8"/>'),
  pause: S('<path d="M8 5v14M16 5v14"/>'), slow: S('<circle cx="12" cy="13" r="8"/><path d="M12 9v4l3 2M9 2h6"/>'), stress: S('<path d="M4 20h16M6 20V10h12v10M9 10V5h6v5M12 14l-2 3h4l-2 3"/>'), cam: S('<path d="M3 8h4l2-3h6l2 3h4v11H3z"/><circle cx="12" cy="13" r="3.6"/>'), book: S('<path d="M4 19V9M10 19V4M16 19v-7M21 19H3"/>'), sound: S('<path d="M4 9.5v5h3.5L12 19V5L7.500 9.500zM16 9a4.200 4.200 0 0 1 0 6M18.500 6.500a8 8 0 0 1 0 11"/>'), mute: S('<path d="M4 9.500v5h3.500L12 19V5L7.500 9.500zM16 9.500l5 5M21 9.500l-5 5"/>'), help: S('<path d="M9 9a3 3 0 1 1 4.500 2.600c-1 .6-1.500 1.200-1.500 2.400M12 17.500v.1"/><circle cx="12" cy="12" r="9.500"/>'), back: S('<path d="M15 5l-7 7 7 7"/>'), fast: S('<path d="M4 6l7 6-7 6zM13 6l7 6-7 6z"/>'),
  trebuchet: S('<path d="M6 21l6-11 6 11M4 21h16M4 15L20 5M20 5v4M18.500 9h3v3.500h-3zM4 15l-1 3"/>'), mangonel: S('<path d="M3 17h18M7 17L13 5M10 17l5-9M15 8v9"/><circle cx="7" cy="20" r="2"/><circle cx="18" cy="20" r="2"/><circle cx="13" cy="4" r="1.500"/>'), ballista: S('<path d="M3 13h18M18 10l3 3-3 3M14 4c3 5 3 13 0 18M14 4L6 13l8 9M9 17l-2 4"/>'), ram: S('<path d="M3 5h18M5 5v16M19 5v16M8 5v7M16 5v7M4 12h15M4 15.500h15M19 11.500c3 0 3 4.500 0 4.500"/>'),
};
const STAR = '<path d="M12 2.300l2.900 6.300 6.900.8-5.100 4.700 1.400 6.800L12 17.500l-6.100 3.400 1.400-6.800L2.200 9.400l6.900-.8z"/>';
export const star = (on: boolean): string => `<svg viewBox="0 0 24 24" class="${on ? 'on' : ''}" aria-hidden="true">${STAR}</svg>`;
export const stars = (n: number): HTMLElement => h('div', { class: 'stars', role: 'img', 'aria-label': `${n} of 3 stars`, html: [1, 2, 3].map(i => star(i <= n)).join('') });

/** A labelled slider that keeps its own number up to date. */
export function slider(o: { label: string; min: number; max: number; step: number; value: number; unit?: string; help?: string; show?: (v: number) => string; on: (v: number) => void }): { el: HTMLElement; set: (v: number, min?: number, max?: number) => void; lock: (b: boolean) => void } {
  const dec = o.step >= 1 ? 0 : o.step >= 0.1 ? 1 : 2, fmt = o.show ?? ((v: number) => v.toFixed(dec) + (o.unit ? (o.unit === '°' ? '' : ' ') + o.unit : '')), num = h('span', {}, ''), i = h('input', { type: 'range', min: o.min, max: o.max, step: o.step, 'aria-label': o.label }); const paint = (): void => { const v = +i.value; num.textContent = fmt(v); i.setAttribute('aria-valuetext', fmt(v)); i.style.setProperty('--p', `${(v - +i.min) / (+i.max - +i.min || 1) * 100}%`); };
  i.value = String(o.value); paint(); i.addEventListener('input', () => { paint(); o.on(+i.value); });
  return { el: h('div', { class: 's' }, h('div', { class: 'l' }, h('span', {}, o.label), num), o.help ? h('div', { class: 'h' }, o.help) : null, i), set: (v, a, b) => { if (a !== undefined) i.min = String(a); if (b !== undefined) i.max = String(b); i.value = String(v); paint(); }, lock: b => { i.disabled = b; } };
}
