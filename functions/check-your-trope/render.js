/* Check your trope: HTML. Every visible word comes from words.js (draft, Gary reviews). Values are escaped here, once. */
import W from './words.js';
import { POSTHOG_SNIPPET } from './posthog-snippet.js';
import { isStale, countedOn } from './core.js';

export const SITE = 'https://tropesmith.com';
export const EDGE = 'https://vsbytdonbuwrrlmwteaw.supabase.co/functions/v1/trope-check';
export const DEFAULT_LANE = 'romance.contemporary';

export const esc = (s) => String(s == null ? '' : s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;').replace(/'/g, '&#39;');
export const num = (n) => (n == null ? '' : Number(n).toLocaleString('en-US'));
/* {key} -> escaped value; an unknown key is left visible so a typo cannot ship silently (tests look for stray braces). */
export const fill = (t, v) => String(t).replace(/\{([a-z_]+)\}/g, (m, k) => (v && Object.prototype.hasOwnProperty.call(v, k) ? esc(v[k]) : m));

export const CSS = `
:root{--cream:#F8F3EC;--paper:#FFFDF9;--band:#F1E9DE;--ink:#231B20;--mute:#6E6268;--rule:#E5DACD;--rose:#C23A5B;--roseDk:#B0305F;--roseSoft:#FBE3EA;--amber:#8A5300;--amberBg:#FFF1D6}
*{box-sizing:border-box}
body{margin:0;background:var(--cream);color:var(--ink);font:400 16px/1.55 -apple-system,BlinkMacSystemFont,"Segoe UI",Roboto,Helvetica,Arial,sans-serif;-webkit-text-size-adjust:100%}
.cyt-top{max-width:720px;margin:0 auto;padding:14px 18px 0}
.cyt-top a.brand{font:700 15px/1 Georgia,"Times New Roman",serif;color:var(--ink);text-decoration:none;letter-spacing:.01em}
.cyt{max-width:720px;margin:0 auto;padding:18px 18px 40px}
.cyt .eyebrow{font:700 11px/1 -apple-system,"Segoe UI",Arial,sans-serif;letter-spacing:.16em;text-transform:uppercase;color:var(--rose);margin:10px 0 12px}
.cyt h1{font:600 clamp(28px,8vw,40px)/1.1 Georgia,"Times New Roman",serif;margin:0 0 10px;color:var(--ink);text-wrap:balance}
.cyt h2{font:600 clamp(22px,6vw,28px)/1.18 Georgia,"Times New Roman",serif;margin:0 0 12px;color:var(--ink);text-wrap:balance}
.cyt a{color:var(--roseDk)}
.cyt h3{font:600 18px/1.25 Georgia,serif;margin:0 0 8px}
.cyt .lede{color:var(--mute);font-size:17px;margin:0 0 14px}
.cyt ul.pts{margin:0 0 18px;padding-left:20px}.cyt ul.pts li{margin:0 0 6px}
.cyt .card{background:var(--paper);border:1px solid var(--rule);border-radius:16px;padding:18px;margin:14px 0}
.cyt label{display:block;font-weight:600;font-size:14.5px;margin:0 0 6px}
.cyt select,.cyt input[type=text],.cyt input[type=email]{width:100%;font:inherit;font-size:16px;min-height:48px;padding:10px 12px;border:1px solid var(--rule);border-radius:10px;background:#fff;color:var(--ink)}
.cyt select:focus,.cyt input:focus{outline:2px solid var(--rose);outline-offset:1px}
.cyt .field{margin:0 0 14px}
.cyt button,.cyt .btn{display:inline-block;width:100%;min-height:48px;font:600 16px/1 -apple-system,"Segoe UI",Arial,sans-serif;background:var(--rose);color:#fff;border:0;border-radius:999px;padding:14px 22px;cursor:pointer;text-align:center;text-decoration:none}
.cyt button:hover{background:var(--roseDk)}.cyt button:disabled{opacity:.55;cursor:default}
.cyt .msg{min-height:20px;margin:10px 0 0;font-size:14.5px;color:var(--roseDk)}
.cyt .msg.ok{color:#1F6B49}
.cyt .matched{margin:8px 0 0;font-size:14.5px;color:var(--mute)}
.cyt .grid{display:grid;grid-template-columns:1fr;gap:10px;margin:12px 0}
.cyt .cell{background:var(--cream);border:1px solid var(--rule);border-radius:12px;padding:12px 14px}
.cyt .cell .t{display:block;font:700 11px/1.2 -apple-system,Arial,sans-serif;letter-spacing:.1em;text-transform:uppercase;color:var(--mute);margin-bottom:5px}
.cyt .cell .b{display:block;font:600 24px/1.15 Georgia,serif}
.cyt .cell .s{display:block;font-size:14px;color:var(--mute);margin-top:4px}
.cyt .small{font-size:13px;color:var(--mute);margin:10px 0 0}
.cyt .stale{background:var(--amberBg);color:var(--amber);border:1px solid #E8CF9C;border-radius:10px;padding:8px 10px}
.cyt .consent{display:flex;gap:10px;align-items:flex-start;margin:4px 0 12px}
.cyt .consent input{flex:none;width:24px;height:24px;margin:2px 0 0;accent-color:var(--rose)}
.cyt .consent label{font-weight:400;font-size:14px;margin:0;line-height:1.45}
.cyt .consent .after{display:block;color:var(--mute);margin-top:6px}
.cyt .consent-note{font-size:13px;line-height:1.4;color:var(--mute);margin:0 0 12px}
.cyt .hp{position:absolute;left:-5000px;width:1px;height:1px;overflow:hidden}
.cyt table{width:100%;border-collapse:collapse;font-size:14.5px;margin:8px 0}
.cyt th{text-align:left;font:700 11px/1.3 -apple-system,Arial,sans-serif;letter-spacing:.08em;text-transform:uppercase;color:var(--mute);padding:6px 8px 6px 0;border-bottom:1px solid var(--rule)}
.cyt td{padding:9px 8px 9px 0;border-bottom:1px solid var(--rule);vertical-align:top}
.cyt td.n{font-variant-numeric:tabular-nums;white-space:nowrap}
.cyt-foot{max-width:720px;margin:0 auto;padding:0 18px 36px;font-size:13px;color:var(--mute)}.cyt-foot a{color:var(--mute)}
@media(min-width:640px){.cyt .grid{grid-template-columns:repeat(3,1fr)}.cyt button,.cyt .btn{width:auto}.cyt .row{display:grid;grid-template-columns:1fr 1fr;gap:12px}}
`;

export function directionText(a) {
	const v = { before: a.share_prior_pct == null ? '' : a.share_prior_pct.toFixed(2), after: a.share_recent_pct == null ? '' : a.share_recent_pct.toFixed(2), band: a.window.band_weeks };
	if (a.direction === 'up') return fill(W.result.dir_up, v);
	if (a.direction === 'down') return fill(W.result.dir_down, v);
	if (a.direction === 'steady') return fill(W.result.dir_steady, v);
	return esc(W.result.dir_not_called);
}

export function sourceLine(a, now) {
	const stale = isStale(a.counted_on, now);
	const line = fill(W.result.source, { from: a.window.from, to: a.window.to, counted: a.counted_on });
	return '<p class="small' + (stale ? ' stale' : '') + '" data-cyt-counted="' + esc(a.counted_on) + '"' + (stale ? ' data-cyt-stale="1"' : '') + '>' + line +
		(stale ? ' ' + fill(W.result.stale, { counted: a.counted_on }) : '') + '</p>';
}

/* The public answer card. Never contains pairs. */
export function resultHtml(a, opts) {
	const o = opts || {};
	const names = { trope: a.trope_name, lane: a.lane_name, pct: a.share_pct.toFixed(2) };
	const head = fill(a.called ? W.result.headline : W.result.headline_not_called, names);
	const books = a.tagged_titles == null
		? fill(W.result.books_none, { mentions: num(a.mentions) })
		: fill(W.result.books_line, { mentions: num(a.mentions), titles: num(a.tagged_titles) });
	const notCalled = a.called ? '' : '<span class="s">' + fill(W.result.dir_not_called_note, { band: a.window.band_weeks, band_min: a.floors.band_min, floor: a.floors.direction_mentions, recent: num(a.mentions_recent), prior: num(a.mentions_prior) }) + '</span>';
	return '<section class="card" data-cyt-result data-lane="' + esc(a.lane) + '" data-trope="' + esc(a.trope) + '" data-not-called="' + (a.called ? '0' : '1') + '"' + (o.matched ? ' data-matched="1"' : '') + '>' +
		'<h2>' + head + '</h2>' +
		'<div class="grid">' +
		'<div class="cell"><span class="t">' + esc(W.result.label_share) + '</span><span class="b">' + a.share_pct.toFixed(2) + '%</span><span class="s">' + fill(W.result.mentions_line, { mentions: num(a.mentions), lane_total: num(a.lane_total) }) + ' ' + fill(W.result.rank_line, { rank: a.rank, of: a.of }) + '</span></div>' +
		'<div class="cell"><span class="t">' + esc(W.result.label_direction) + '</span><span class="b">' + (a.called ? esc({ up: 'Up', down: 'Down', steady: 'Little change' }[a.direction]) : 'Not called') + '</span><span class="s">' + (a.called ? directionText(a) : esc(W.result.dir_not_called)) + '</span>' + notCalled + '</div>' +
		'<div class="cell"><span class="t">' + esc(W.result.label_books) + '</span><span class="b">' + (a.tagged_titles == null ? '&mdash;' : num(a.tagged_titles)) + '</span><span class="s">' + books + '</span></div>' +
		'</div>' + sourceLine(a, o.now) + '</section>';
}

/* The sign-up form. Posts straight to the edge function; the consent box is unticked for everyone. */
export function formHtml(o) {
	const id = 'cyt-' + Math.random().toString(36).slice(2, 8);
	return '<form class="card" data-cyt-form data-endpoint="' + esc(o.endpoint || EDGE) + '" data-lane="' + esc(o.lane) + '" data-trope="' + esc(o.trope) + '" data-page="' + esc(o.page) + '" data-consent-version="' + esc(W.consent.version) + '" novalidate>' +
		'<h3>' + esc(o.heading || W.form.heading) + '</h3>' +
		(o.lead ? '<p class="small" style="margin:0 0 10px">' + o.lead + '</p>' : '') +
		'<div class="field"><label for="' + id + '-e">' + esc(W.form.email_label) + '</label><input id="' + id + '-e" name="email" type="email" inputmode="email" autocomplete="email" maxlength="200" placeholder="' + esc(W.form.email_placeholder) + '" required></div>' +
		'<div class="hp" aria-hidden="true"><label>Website<input name="company_url" type="text" tabindex="-1" autocomplete="off"></label></div>' +
		'<div class="consent"><input id="' + id + '-c" name="consent" type="checkbox" value="1"><label for="' + id + '-c">' + esc(W.consent.line) + '. <span class="after">' + esc(W.consent.after) + ' <a href="' + esc(W.consent.privacy_url) + '">' + esc(W.consent.privacy_label) + '</a>.</span></label></div>' +
		'<p class="consent-note">' + esc(W.consent.note) + '</p>' +
		'<button type="submit">' + esc(W.form.button) + '</button>' +
		'<p class="msg" data-cyt-msg role="status" aria-live="polite"></p></form>';
}

const pickerLanes = (lanes, sel) => {
	const rom = lanes.filter((l) => l.lane.startsWith('romance')), oth = lanes.filter((l) => !l.lane.startsWith('romance'));
	const opt = (l) => '<option value="' + esc(l.lane) + '"' + (l.lane === sel ? ' selected' : '') + '>' + esc(l.name) + '</option>';
	return '<optgroup label="Romance">' + rom.map(opt).join('') + '</optgroup>' + (oth.length ? '<optgroup label="Other genres">' + oth.map(opt).join('') + '</optgroup>' : '');
};

export function landingBody(lanes, o) {
	return '<main class="cyt" data-cyt-landing data-utm-default="' + esc(o.embed ? 'embed' : '') + '">' +
		(o.embed ? '' : '<p class="eyebrow">' + esc(W.landing.eyebrow) + '</p>') +
		'<h1>' + esc(o.embed ? W.form.embed_heading : W.landing.h1) + '</h1>' +
		(o.embed ? '' : '<p class="lede">' + esc(W.landing.subhead) + '</p><ul class="pts">' + W.landing.bullets.map((b) => '<li>' + esc(b) + '</li>').join('') + '</ul>') +
		'<form class="card" data-cyt-picker data-page="' + (o.embed ? 'embed' : 'landing') + '" novalidate>' +
		'<div class="field"><label for="cyt-lane">' + esc(W.landing.label_lane) + '</label><select id="cyt-lane" name="lane">' + pickerLanes(lanes, o.lane) + '</select></div>' +
		'<div class="field"><label for="cyt-trope">' + esc(W.landing.label_trope) + '</label><input id="cyt-trope" name="trope" type="text" list="cyt-tropes" autocomplete="off" autocapitalize="off" spellcheck="false" maxlength="120" placeholder="' + esc(W.landing.placeholder_trope) + '"><datalist id="cyt-tropes"></datalist></div>' +
		'<button type="submit">' + esc(W.landing.button_check) + '</button>' +
		'<p class="matched" data-cyt-matched aria-live="polite"></p><p class="msg" data-cyt-pmsg role="status" aria-live="polite"></p></form>' +
		'<div data-cyt-slot></div></main>';
}

export function resultPageBody(a, o) {
	return '<main class="cyt" data-cyt-resultpage>' +
		'<p class="eyebrow">' + esc(W.landing.eyebrow) + '</p>' + resultHtml(a, o) +
		formHtml({ lane: a.lane, trope: a.trope, page: 'result' }) +
		'<p class="small"><a href="/check-your-trope/' + (o && o.embed ? 'embed/' : '') + '?lane=' + esc(a.lane) + '">' + esc(W.confirm.back) + '</a> &middot; <a href="/trope-demand/' + esc(a.lane) + '/' + esc(a.trope) + '">/trope-demand/' + esc(a.lane) + '/' + esc(a.trope) + '</a></p></main>';
}

export function confirmBody() {
	return '<main class="cyt" data-cyt-confirm>' +
		'<h1 data-cyt-ch>' + esc(W.confirm.h1) + '</h1><p class="lede" data-cyt-cl>' + esc(W.confirm.lead) + '</p>' +
		'<div class="card" data-cyt-cbox><button type="button" data-cyt-cbtn>' + esc(W.confirm.button) + '</button><p class="msg" data-cyt-cmsg role="status" aria-live="polite"></p></div>' +
		'<div data-cyt-cresult></div>' +
		'<p class="small"><a href="/check-your-trope/">' + esc(W.confirm.back) + '</a></p></main>';
}

export function pairsHtml(a, pairs) {
	const c = W.confirm;
	const rows = pairs.map((p) => '<tr><td>' + esc(p.name) + '</td><td class="n">' + num(p.signals) + '</td><td class="n">' + num(p.titles_both) + '</td><td>' + esc(p.band || '') + '</td></tr>').join('');
	return '<section class="card" data-cyt-pairs><h3>' + esc(c.pairs_heading) + '</h3>' +
		(pairs.length ? '<div style="overflow-x:auto"><table><thead><tr><th>' + esc(c.pairs_col_pair) + '</th><th>' + esc(c.pairs_col_signals) + '</th><th>' + esc(c.pairs_col_titles) + '</th><th>' + esc(c.pairs_col_band) + '</th></tr></thead><tbody>' + rows + '</tbody></table></div>' : '<p>' + esc(c.pairs_none) + '</p>') +
		'<p class="small">' + fill(c.pairs_note, { counted: a ? a.counted_on : countedOn() }) + '</p></section>';
}

/* The confirmed view: the public card, the pairs, and what happens next. */
export function confirmedHtml(a, pairs, already, now) {
	const c = W.confirm;
	return '<h2>' + esc(already ? c.done_already : c.done_h1) + '</h2>' +
		(a ? '<p class="lede">' + fill(c.done_lead, { trope: a.trope_name, lane: a.lane_name }) + '</p>' + resultHtml(a, { now }) : '') +
		pairsHtml(a, pairs) + '<p class="small">' + esc(c.after_note) + '</p>';
}

export function page(o) {
	const confirm = !!o.confirm;
	const strip = confirm ? '<script>(function(){try{var h=location.hash||"";if(h.length>1){window.__cyt=h.slice(1);history.replaceState(null,"",location.pathname+location.search);}}catch(e){}})();</script>' : '';
	const robots = o.noindex ? '<meta name="robots" content="noindex,nofollow">' : '';
	return '<!doctype html><html lang="en"><head>' + strip +
		'<meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">' + (confirm ? '<meta name="referrer" content="no-referrer">' : '') + robots +
		'<title>' + esc(o.title) + '</title><meta name="description" content="' + esc(o.desc || '') + '">' +
		(o.canonical ? '<link rel="canonical" href="' + esc(o.canonical) + '">' : '') +
		'<link rel="icon" href="https://r2-media-server.plotprose-scraper.workers.dev/tropesmith-assets/logo-icon-512.png">' +
		'<style>' + CSS + '</style>' +
		'<script src="/assets/analytics.js?v=20260925" defer></script>' + POSTHOG_SNIPPET +
		'</head><body>' + (o.embed ? '' : '<div class="cyt-top"><a class="brand" href="/">Tropesmith</a></div>') + o.body +
		(o.embed ? '' : '<div class="cyt-foot"><a href="' + esc(W.consent.privacy_url) + '">Privacy</a></div>') +
		'<script src="/check-your-trope/app.js" defer></script></body></html>';
}

/* The small box for /trope-demand/{lane}/{trope}, first screen. Self-contained (the page chrome there is not ours). */
export function demandBox(lane, trope, tropeName) {
	const vars = CSS.match(/:root\{([^}]*)\}/)[1];
	const scoped = CSS.split('\n').filter((l) => l.startsWith('.cyt ') || l.startsWith('@media')).join('\n').replace(/\.cyt /g, '.cyt-demand ');
	return '<style>.cyt-demand{' + vars + ';margin:14px 0}' + scoped + '</style>' +
		'<div class="cyt-demand" data-cyt-demand>' + formHtml({ lane, trope, page: 'demand', heading: W.demand_box.heading, lead: fill(W.demand_box.lead, { trope: tropeName }) }) +
		'<script src="/check-your-trope/app.js" defer></script></div>';
}
