// VPNInsights Shield stand-in for analytics scripts: calls are accepted, callbacks still run, and nothing is sent.
(() => {
  const done = (o) => { const cb = o && (o.hitCallback || o.event_callback || o.eventCallback); if (typeof cb === 'function') setTimeout(cb, 1); };
  const dl = (window.dataLayer = window.dataLayer || []);
  const push = dl.push.bind(dl);
  dl.push = (...a) => { a.forEach(done); return push(...a); };
  dl.forEach(done);
  if (!window.ga || !window.ga.shield) { const ga = (...a) => a.forEach(done); ga.shield = true; ga.q = []; window.ga = ga; }
})();
