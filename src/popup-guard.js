// VPNInsights Shield: tells the background what you actually clicked, so a tab a page opens on its own can be told from one you asked for.
// It sends only the kind of thing clicked and, for a link, its address. Nothing is stored and nothing leaves your device.
(() => {
  const api = globalThis.browser || globalThis.chrome;
  function describe(target) {
    let el = target && target.nodeType === 1 ? target : target && target.parentElement;
    if (!el) return { kind: 'other' };
    const big = (n) => { const r = n.getBoundingClientRect(); return r.width * r.height > innerWidth * innerHeight * 0.5; };
    const link = el.closest('a[href], area[href]');
    // A see-through layer over the whole page is not something you meant to click, even if it is a link.
    if (link) return big(link) ? { kind: 'other' } : { kind: 'link', href: link.href };
    const ctl = el.closest('button, input, select, label, summary, video, [role=button], [role=link], [role=menuitem], [role=tab]');
    if (ctl) return big(ctl) && ctl.tagName !== 'VIDEO' ? { kind: 'other' } : { kind: 'control' };
    if (getComputedStyle(el).cursor === 'pointer' && !big(el)) return { kind: 'control' };
    return { kind: 'other' };
  }
  function tell(e) {
    if (!e.isTrusted) return;
    if (e.type === 'keydown' && e.key !== 'Enter' && e.key !== ' ') return;
    try { api.runtime.sendMessage({ type: 'click', ...describe(e.target) }); } catch (x) { /* the page may be closing */ }
  }
  for (const t of ['pointerdown', 'contextmenu', 'keydown']) window.addEventListener(t, tell, true);
})();
