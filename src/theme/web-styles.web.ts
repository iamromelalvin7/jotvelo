/**
 * Web preview only. Makes browser scrollbars behave like iOS overlay indicators:
 * invisible at rest, a thin translucent thumb only while scrolling, then fade out.
 * Native iOS already does this, so the native build has no equivalent file.
 */
const css = `
* { scrollbar-width: none; }
*::-webkit-scrollbar { width: 0; height: 0; background: transparent; }
.is-scrolling { scrollbar-width: thin; scrollbar-color: rgba(127,127,127,.45) transparent; }
.is-scrolling::-webkit-scrollbar { width: 5px; height: 5px; }
.is-scrolling::-webkit-scrollbar-thumb { background: rgba(127,127,127,.45); border-radius: 3px; }
html, body { overscroll-behavior: none; }
`;

if (typeof document !== 'undefined' && !document.getElementById('jv-web-styles')) {
  const style = document.createElement('style');
  style.id = 'jv-web-styles';
  style.textContent = css;
  document.head.appendChild(style);

  const timers = new WeakMap<Element, ReturnType<typeof setTimeout>>();
  document.addEventListener(
    'scroll',
    (e) => {
      const el = e.target instanceof Element ? e.target : document.documentElement;
      el.classList.add('is-scrolling');
      clearTimeout(timers.get(el));
      timers.set(el, setTimeout(() => el.classList.remove('is-scrolling'), 700));
    },
    { capture: true, passive: true },
  );
}

export {};
