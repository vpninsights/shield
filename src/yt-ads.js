// VPNInsights Shield. Made by VPNInsights. MIT licence, see LICENSE.
// YouTube ads. Runs in the page on YouTube only: removes the ad instructions from the video data, skips an ad
// that still starts, and hides sponsored boxes. YouTube changes often, so some ads can get through.
(() => {
  const AD_KEYS = ['adPlacements', 'adSlots', 'playerAds', 'adBreakHeartbeatParams'];
  const prune = (o) => {
    if (!o || typeof o !== 'object') return o;
    for (const t of [o, o.playerResponse]) if (t && typeof t === 'object') for (const k of AD_KEYS) if (k in t) delete t[k];
    return o;
  };
  const parse = JSON.parse;
  JSON.parse = function () { return prune(parse.apply(this, arguments)); };
  const json = Response.prototype.json;
  Response.prototype.json = function () { return json.apply(this, arguments).then(prune); };
  let first = prune(window.ytInitialPlayerResponse);
  try { Object.defineProperty(window, 'ytInitialPlayerResponse', { configurable: true, get: () => first, set: (v) => { first = prune(v); } }); } catch (e) { /* already fixed by the page */ }

  const HIDE = ['ytd-ad-slot-renderer', 'ytd-rich-item-renderer:has(ytd-ad-slot-renderer)', 'ytd-in-feed-ad-layout-renderer', 'ytd-banner-promo-renderer',
    'ytd-promoted-sparkles-web-renderer', 'ytd-player-legacy-desktop-watch-ads-renderer', '#masthead-ad', '#player-ads', '.ytp-ad-overlay-container', 'ytm-promoted-sparkles-web-renderer'];
  const style = document.createElement('style');
  style.textContent = HIDE.map((s) => s + '{display:none!important}').join('');
  (document.head || document.documentElement).appendChild(style);

  let muted = null;   // the video's sound setting before an ad was skipped
  setInterval(() => {
    const player = document.querySelector('.html5-video-player');
    const video = player && player.querySelector('video');
    if (!video) return;
    if (player.classList.contains('ad-showing')) {
      if (muted === null) muted = video.muted;
      video.muted = true;
      if (Number.isFinite(video.duration) && video.duration > 0) video.currentTime = video.duration;
      const skip = document.querySelector('.ytp-ad-skip-button, .ytp-ad-skip-button-modern, .ytp-skip-ad-button');
      if (skip) skip.click();
    } else if (muted !== null) { video.muted = muted; muted = null; }
  }, 250);
})();
