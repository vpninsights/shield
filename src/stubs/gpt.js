// VPNInsights Shield stand-in for Google's ad tag: every call is accepted and does nothing.
(() => {
  const any = () => { const f = function () { return p; }; const p = new Proxy(f, { get: (t, k) => (k === 'then' ? undefined : k === Symbol.toPrimitive ? () => '' : k === 'cmd' ? p : p), apply: () => p, construct: () => p }); return p; };
  const queued = (window.googletag && window.googletag.cmd) || [];
  const api = any();
  const cmd = { push: (...fns) => { fns.forEach((fn) => { try { if (typeof fn === 'function') fn(); } catch (e) { /* the page's own code */ } }); return 1; }, length: 0 };
  window.googletag = new Proxy({ cmd, apiReady: true, pubadsReady: true }, { get: (t, k) => (k in t ? t[k] : api) });
  cmd.push(...queued);
})();
