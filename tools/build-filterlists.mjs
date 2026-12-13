// VPNInsights Shield. Made by VPNInsights. MIT licence, see LICENSE.
// Turns EasyPrivacy and EasyList (network rules only) into the browser's own blocking rules (declarativeNetRequest).
// Our own converter. The lists are used under CC BY-SA 3.0 (see NOTICE.md); the generated rule files carry that licence.
// Run: node tools/build-filterlists.mjs <folder with easyprivacy.txt and easylist.txt>
import fs from 'fs'; import path from 'path';
const dir = process.argv[2];
if (!dir) { console.log('Give the folder that holds easyprivacy.txt and easylist.txt'); process.exit(1); }

const TYPE = { script: 'script', image: 'image', stylesheet: 'stylesheet', xmlhttprequest: 'xmlhttprequest', subdocument: 'sub_frame', ping: 'ping', media: 'media', font: 'font', websocket: 'websocket', object: 'object', other: 'other' };
const ALL = ['script', 'image', 'stylesheet', 'xmlhttprequest', 'sub_frame', 'ping', 'media', 'font', 'websocket', 'object', 'other'];
const ascii = (s) => /^[\x21-\x7e]+$/.test(s);
const goodDomain = (d) => /^[a-z0-9][a-z0-9.-]*\.[a-z0-9-]{2,}$/.test(d);

/** One list line to { pattern, domain, cond, allow } or null when the browser cannot express it. */
function parse(line) {
  if (!line || line[0] === '!' || line[0] === '[' || /#[@?$]?#/.test(line)) return null;
  const allow = line.startsWith('@@');
  let body = allow ? line.slice(2) : line, opts = '';
  const d = body.lastIndexOf('$');
  if (d > -1 && !/\/$/.test(body)) { opts = body.slice(d + 1); body = body.slice(0, d); }
  if (!body || (body.startsWith('/') && body.endsWith('/') && body.length > 1) || !ascii(body)) return null;
  const types = [], not = [], init = [], notInit = [];
  const cond = {};
  for (const o of opts ? opts.split(',') : []) {
    const neg = o.startsWith('~'), name = (neg ? o.slice(1) : o).toLowerCase();
    if (name === 'third-party' || name === '3p') cond.domainType = neg ? 'firstParty' : 'thirdParty';
    else if (name === 'first-party' || name === '1p') cond.domainType = neg ? 'thirdParty' : 'firstParty';
    else if (TYPE[name]) (neg ? not : types).push(TYPE[name]);
    else if (name.startsWith('domain=')) { for (const x of name.slice(7).split('|')) { const n = x.startsWith('~'); const v = n ? x.slice(1) : x; if (!goodDomain(v)) { if (!n) return null; continue; } (n ? notInit : init).push(v); } }
    else if (name === 'match-case') cond.isUrlFilterCaseSensitive = true;
    else return null;   // popup, csp, redirect, document, elemhide and the rest are not carried over
  }
  if (opts.includes('domain=') && !init.length && !notInit.length) return null;
  cond.resourceTypes = types.length ? [...new Set(types)].sort() : ALL.filter((t) => !not.includes(t));
  if (init.length) cond.initiatorDomains = [...new Set(init)].sort();
  if (notInit.length) cond.excludedInitiatorDomains = [...new Set(notInit)].sort();
  const m = body.match(/^\|\|([a-z0-9.-]+)\^$/);
  if (m && goodDomain(m[1])) return { allow, domain: m[1], cond };
  if (body.replace(/[|^*]/g, '').length < 4) return null;   // too short: it would match nearly everything
  if (body.startsWith('||*')) return null;
  return { allow, pattern: body, cond };
}

function build(file, startPriority) {
  const lines = fs.readFileSync(path.join(dir, file), 'utf8').split(/\r?\n/);
  const version = (lines.find((l) => l.startsWith('! Version:')) || '').slice(11).trim();
  const groups = new Map(); const singles = []; let skipped = 0, taken = 0;
  for (const l of lines) {
    const r = parse(l.trim());
    if (!r) { if (l && l[0] !== '!' && l[0] !== '[' && !/#[@?$]?#/.test(l)) skipped++; continue; }
    taken++;
    if (r.domain) {   // plain "block this domain" lines with the same options are merged into one rule
      const key = JSON.stringify([r.allow, r.cond]);
      if (!groups.has(key)) groups.set(key, { allow: r.allow, cond: r.cond, domains: [] });
      groups.get(key).domains.push(r.domain);
    } else singles.push(r);
  }
  // Priorities: block 800 and list exceptions 850, so a person's own Allow (900) and a paused site (1000) still win.
  const rule = (allow, condition) => ({ priority: allow ? startPriority + 50 : startPriority, action: { type: allow ? 'allow' : 'block' }, condition });
  const rules = [
    ...[...groups.values()].map((g) => rule(g.allow, { ...g.cond, requestDomains: [...new Set(g.domains)].sort() })),
    ...singles.map((r) => rule(r.allow, { ...r.cond, urlFilter: r.pattern })),
  ].map((r, i) => ({ id: i + 1, ...r }));
  return { rules, version, skipped, taken };
}

const note = [];
for (const [file, out] of [['easyprivacy.txt', 'rules/easyprivacy.json'], ['easylist.txt', 'rules/easylist.json']]) {
  const b = build(file, 800);
  fs.writeFileSync(new URL('../' + out, import.meta.url), JSON.stringify(b.rules));
  console.log(`${out}: ${b.rules.length} browser rules from ${b.taken} list lines (${b.skipped} not carried over), list version ${b.version}`);
  note.push(`${file.replace('.txt', '')} ${b.version}`);
}
fs.writeFileSync(new URL('../rules/lists-version.txt', import.meta.url), note.join('\n') + '\n');

// Hiding what is left of an ad: only the list's general rules that name one id or one class, so every selector is certainly valid CSS.
const all = fs.readFileSync(path.join(dir, 'easylist.txt'), 'utf8').split(/\r?\n/);
const simple = /^[#.][A-Za-z_-][A-Za-z0-9_-]*$/;
const off = new Set(all.filter((l) => l.startsWith('#@#')).map((l) => l.slice(3)));
// Names that anti-blocker scripts plant as bait: hiding them is what gives a blocker away, so they are left alone.
const BAIT = new Set(['adsbox', 'ads-box', 'ad-box', 'ad_box', 'adbox', 'adsbox-bait', 'ad-banner', 'ad_banner', 'adbanner', 'adBanner', 'ad-placement', 'ad-placeholder', 'ad-unit', 'adunit', 'ad-space', 'adspace', 'textads', 'text-ad', 'banner-ads', 'banner_ads', 'banner-ad', 'pub_300x250', 'pub_300x250m', 'pub_728x90', 'adsbygoogle', 'adtest', 'ad-test', 'adblock-bait', 'ads', 'ad']);
const sel = [...new Set(all.filter((l) => l.startsWith('##')).map((l) => l.slice(2)).filter((x) => simple.test(x) && !off.has(x) && !BAIT.has(x.slice(1))))].sort();
const blocks = [];
for (let i = 0; i < sel.length; i += 500) blocks.push(sel.slice(i, i + 500).join(',\n') + ' { display: none !important; }');
fs.writeFileSync(new URL('../rules/cosmetic.css', import.meta.url), '/* From EasyList (https://easylist.to/), CC BY-SA 3.0. Built by tools/build-filterlists.mjs. */\n' + blocks.join('\n') + '\n');
console.log(`rules/cosmetic.css: ${sel.length} selectors that hide empty ad spaces`);

// Pop-up tabs: the browser's blocking rules cannot close a tab, so the list's plain "this domain is a pop-up" lines go into a small lookup.
const popups = [...new Set(all.map((l) => l.match(/^\|\|([a-z0-9.-]+)\^\$(?:third-party,)?popup(?:,third-party)?$/)).filter(Boolean).map((m) => m[1]))].sort();
fs.writeFileSync(new URL('../src/popup-list.js', import.meta.url), `// From EasyList (https://easylist.to/), CC BY-SA 3.0. Built by tools/build-filterlists.mjs.\nglobalThis.SHIELD_POPUPS = new Set(${JSON.stringify(popups)});\n`);
console.log(`src/popup-list.js: ${popups.length} pop-up domains`);
