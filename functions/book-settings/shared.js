/**
 * TS-0628b: BOOK SETTINGS, COUNTED BY GENRE (tropesmith.com/book-settings/).
 *
 * Type a setting; see, per genre lane, how many reader demand signals name it, its share of that lane's signals that name
 * any setting, and its rank among that lane's settings. Demand only: there is no supply-by-setting table, and the page says so.
 *
 * Same three load-bearing rules as the Trope Demand Checker (functions/trope-demand/shared.js):
 * 1. NOTHING IS FETCHED AT REQUEST TIME. Every figure comes from ./data.js, baked on the box by export_setting_data.py,
 *    lane by lane. A free tool must not put a query on the saturated academy_v2 database per pageview.
 * 2. SERVER-RENDERED, WORKS WITH JAVASCRIPT OFF. The query is in the URL (?s=), the answer is in the HTML. No script added.
 * 3. TEASER DEPTH ONLY (Gary, 25 Aug: "make sure it does NOT give away all our products for free"): count, share, rank.
 *    No week-by-week table (the Live Board), no demand-vs-supply (the Map).
 *
 * HONESTY: tags are matched on whole words and shown SEPARATELY, never summed (one signal can carry "paris" and "france");
 * a thin result says thin; the count date is printed; a bake older than MAX_AGE_DAYS shows no numbers at all; a FIXTURE
 * bake (tests) never renders on tropesmith.com. What people type is never stored and never sent anywhere.
 */
import { META, LANE_INFO, SET } from './data.js';
import { SITE, ORG, esc, num, head, foot, breadcrumb, app, tieBack } from '../_gen/chrome.js';

const PATH = '/book-settings';
const URL_ = SITE + PATH + '/';
const MAX_LEN = 60;
const MAX_AGE_DAYS = 3;
const THIN = 50;
const MAX_LANES_SHOWN = 12;
const MAX_TAGS_PER_LANE = 4;
const TITLE = 'Book Settings Readers Ask For, Counted by Genre | TropeSmith';
const DESC = 'Look up a setting (small town, Scotland, Paris, ranch) and see which genre lanes readers ask for it in, how many demand signals name it and its rank.';
const H1 = 'Where Does Your Setting Live? Book Settings, Counted by Genre';

const LANE_IDS = Object.keys(SET);
const BIG = META.largest_lane;

function laneName(id) {
	const i = LANE_INFO[id];
	return i && i.n ? i.n : id;
}
function tagName(t) {
	return t.replace(/-/g, ' ');
}
function pct(x) {
	if (x >= 0.1) return (x * 100).toFixed(0) + '%';
	if (x >= 0.01) return (x * 100).toFixed(1) + '%';
	return (x * 100).toFixed(2) + '%';
}
export function norm(s) {
	return String(s || '').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '');
}

/* Whole-word match: every word of the typed setting must appear, in order and adjacent, as whole words of the tag.
   "paris" finds paris, occupied-paris, wwii-paris; it never finds "comparison". */
function matches(tag, q) {
	return ('-' + tag + '-').indexOf('-' + q + '-') >= 0;
}

export function lookup(typed) {
	let q = norm(typed);
	if (!q) return { q: '', lanes: [] };
	const run = (qq) => {
		const out = [];
		for (const lane of LANE_IDS) {
			const L = SET[lane];
			const hits = [];
			L.tags.forEach((t, i) => {
				if (matches(t[0], qq)) hits.push({ tag: t[0], n: t[1], share: t[1] / L.named, rank: i + 1, of: L.tags.length });
			});
			if (hits.length) out.push({ lane, named: L.named, hits: hits.slice(0, MAX_TAGS_PER_LANE), more: Math.max(0, hits.length - MAX_TAGS_PER_LANE), top: hits[0].n });
		}
		out.sort((a, b) => b.top - a.top || laneName(a.lane).localeCompare(laneName(b.lane)));
		return out;
	};
	let lanes = run(q);
	/* simple plural: "towns" -> "town", only when the typed form finds nothing */
	if (!lanes.length && q.length > 3 && /s$/.test(q) && !/ss$/.test(q)) {
		const r = run(q.slice(0, -1));
		if (r.length) { q = q.slice(0, -1); lanes = r; }
	}
	return { q, lanes };
}

function lev(a, b) {
	const m = a.length, n = b.length;
	let prev = Array.from({ length: n + 1 }, (_, j) => j);
	for (let i = 1; i <= m; i++) {
		const cur = [i];
		for (let j = 1; j <= n; j++) cur[j] = Math.min(prev[j] + 1, cur[j - 1] + 1, prev[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
		prev = cur;
	}
	return prev[n];
}
export function nearest(q) {
	const L = SET[BIG];
	return L.tags
		.map((t) => [t[0], lev(q, t[0]), t[1]])
		.sort((a, b) => a[1] - b[1] || b[2] - a[2])
		.slice(0, 3)
		.map((x) => x[0]);
}

function ageDays(isoDate, now) {
	return (now - Date.parse(isoDate + 'T00:00:00Z')) / 86400000;
}

const CSS_EXTRA = `<style>.sform{display:flex;gap:8px;flex-wrap:wrap;margin:18px 0 8px}.sform input{flex:1 1 220px;min-width:0;height:46px;border:1px solid #d8c9c2;padding:0 14px;font:16px Inter,system-ui,sans-serif;background:#fff;color:#10122F}.sform button{height:46px;border:0;padding:0 20px;background:#10122F;color:#fff;font:600 15px Inter,system-ui,sans-serif;cursor:pointer}.eg{font-size:14px;color:#5b4a59;margin:0 0 18px}.eg a{margin-right:10px}.lanecard{border:1px solid #eadcd5;padding:14px 16px;margin:0 0 12px;background:#fff}.lanecard h3{margin:0 0 8px;font-size:17px}.lanecard table{width:100%;min-width:0;border-collapse:collapse;font-size:14.5px;margin:0}.lanecard th,.lanecard td{text-align:left;padding:6px 6px;border-top:1px solid #f1e6e0}.lanecard th{font-size:12px;text-transform:uppercase;letter-spacing:.06em;color:#7a6a70;border-top:0}.lanecard .n{text-align:right;white-space:nowrap}.thin{background:#fff4e5;border-left:4px solid #e0a13a;padding:10px 12px;margin:0 0 14px}.howto{font-size:14.5px;color:#3d3340;background:#fbf3ee;padding:12px 14px;margin:18px 0}.faq h3{font-size:16px;margin:18px 0 4px}/* Gary 7 Dec: square corners everywhere, so this page also squares the shared chrome (header pill, buttons, round icons) */*,*::before,*::after{border-radius:0!important}</style>`;

function form(typed) {
	return `<form class="sform" method="get" action="${PATH}/" role="search">
<label for="s" style="position:absolute;left:-9999px">A book setting</label>
<input id="s" name="s" type="text" maxlength="${MAX_LEN}" placeholder="small town, Scotland, Paris, ranch" value="${esc(typed || '')}" autocomplete="off">
<button type="submit">Count it</button></form>
<p class="eg">Try: ${['small town', 'scotland', 'paris', 'ranch', 'boarding school'].map((x) => `<a href="${PATH}/?s=${encodeURIComponent(x)}">${esc(x)}</a>`).join('')}</p>`;
}

function howTo() {
	return `<div class="howto"><b>How to read this.</b> A demand signal is one specific thing a reader asked for or praised in a review, comment or post. Roughly one signal in five to one in three names a setting at all, so every count here is a floor, not a total. Counted on ${esc(META.as_of)} over all ${num(META.signals)} signals we hold in these ${num(META.lanes)} genre lanes. Counts show how often readers talk about a setting. They do not show what will sell, and they do not show how many books already use it.</div>`;
}

function resultBlock(typed, r) {
	if (!r.lanes.length) {
		const near = nearest(r.q);
		return `<p class="note">We have no counted demand for &ldquo;${esc(typed)}&rdquo; in any lane above the minimum of ${num(META.min_tag)} signals. Nearest settings in ${esc(laneName(BIG))}: ${near.map((t) => `<a href="${PATH}/?s=${encodeURIComponent(tagName(t))}">${esc(tagName(t))}</a>`).join(', ')}.</p>`;
	}
	const shown = r.lanes.slice(0, MAX_LANES_SHOWN);
	const first = shown[0];
	let thin = '';
	if (first.top < THIN)
		thin = `<p class="thin">Readers name &ldquo;${esc(typed)}&rdquo; in ${esc(laneName(first.lane))}, but only ${num(first.top)} times so far. That is thin: treat it as a lead, not a trend.</p>`;
	const cards = shown.map((l) => `<div class="lanecard"><h3>${esc(laneName(l.lane))}</h3>
<div style="overflow-x:auto"><table><thead><tr><th>Setting</th><th class="n">Signals</th><th class="n">Share</th><th class="n">Rank</th></tr></thead><tbody>
${l.hits.map((h) => `<tr><td>${esc(tagName(h.tag))}</td><td class="n">${num(h.n)}</td><td class="n">${pct(h.share)}<br><span style="color:#8a7a80;font-size:12.5px">of ${num(l.named)}</span></td><td class="n">${num(h.rank)} of ${num(h.of)}</td></tr>`).join('')}
</tbody></table></div>${l.more ? `<p style="margin:6px 0 0;font-size:13px;color:#7a6a70">and ${num(l.more)} more setting${l.more === 1 ? '' : 's'} in this lane containing &ldquo;${esc(tagName(r.q))}&rdquo;.</p>` : ''}</div>`).join('\n');
	const rest = r.lanes.length > shown.length ? `<p style="font-size:13.5px;color:#5b4a59">${num(r.lanes.length - shown.length)} more lane${r.lanes.length - shown.length === 1 ? '' : 's'} name it less often.</p>` : '';
	return `<h2>&ldquo;${esc(typed)}&rdquo;, lane by lane</h2>
<p style="font-size:14px;color:#5b4a59">Each line is one setting, named the way readers name it. Share is that setting&rsquo;s part of the lane&rsquo;s setting signals; rank is its place in the lane. Don&rsquo;t add the lines together: one signal can name more than one setting.</p>
${thin}${cards}${rest}
<p>Want to know how your setting sits against the tropes in your own idea? A Tropesmith Map measures your whole idea in your own lane.</p>
<div class="cta-row"><a class="btn" href="/intake/">Build my Map &rarr;</a> &nbsp; <a href="/pricing/">Pricing</a></div>`;
}

const FAQ = [
	['Which settings do readers name most?', 'It depends on the lane: each genre lane has its own order. Type a setting to see its rank in every lane where readers name it. These are counts of what readers name, not of what sells.'],
	['Why does "France" show fewer signals than "Paris"?', 'Readers name cities more than countries; the two are counted separately and never added, because one signal can carry both.'],
	['Why is my setting missing?', 'Either readers have not named it in ' + META.min_tag + ' signals in any one lane yet, or they call it something else. Try a nearby word.'],
	['Does the setting change what a Map recommends?', 'No. A Map recommends from measured demand; the setting you type here is only looked up.']
];

function faqHtml() {
	return `<div class="faq"><h2>Questions</h2>${FAQ.map((f) => `<h3>${esc(f[0])}</h3><p>${esc(f[1])}</p>`).join('')}</div>`;
}

function ld() {
	return [
		app({ url: URL_, name: 'Book Settings, Counted by Genre', description: DESC, asOf: META.as_of,
			featureList: ['Reader demand signals naming a setting, per genre lane', 'Share of each lane\'s setting signals', 'Rank among that lane\'s settings', 'Works without JavaScript'] }),
		breadcrumb('Book Settings, Counted by Genre', URL_),
		{ '@context': 'https://schema.org', '@type': 'FAQPage', mainEntity: FAQ.map((f) => ({ '@type': 'Question', name: f[0], acceptedAnswer: { '@type': 'Answer', text: f[1] } })) }
	];
}

/* TS-0628b privacy (8 Dec, after TS-1205PIXEL put the consent-gated Meta pixel into chrome.js): its PageView sends the whole page URL, and this
   tool carries what a reader typed in the URL (?s=). So a request with ANY query string is served without that block (analytics.js only calls
   window.tsMetaPixel when it exists); the bare page keeps it. The PostHog tag sends host+path only and stays. */
const PX_BLOCK = /<!-- Meta Pixel Code -->[\s\S]*?<!-- End Meta Pixel Code -->\n?/;

function page(body, status, noindex, hasQuery) {
	let h = head(TITLE, DESC, URL_, ld());
	if (hasQuery) h = h.replace(PX_BLOCK, '');
	if (noindex) h = h.replace('<title>', '<meta name="robots" content="noindex,follow">\n<title>');
	const hdrs = { 'content-type': 'text/html; charset=utf-8', 'x-tropesmith-origin': 'pages-function', 'x-tropesmith-tool': 'book-settings',
		'cache-control': (status === 200 && !hasQuery) ? 'public, max-age=1800, s-maxage=43200, stale-while-revalidate=604800' : 'no-store' };
	if (noindex) hdrs['x-robots-tag'] = 'noindex, follow';
	return new Response(h + CSS_EXTRA + body + foot() + '</body></html>', { status, headers: hdrs });
}

export async function handle(context) {
	const url = new URL(context.request.url);
	const hasQuery = url.search !== '';
	const isProd = /(^|\.)tropesmith\.com$/.test(url.hostname);
	const sub = url.pathname.replace(/^\/book-settings\/?/, '');
	if (sub) return page(`<div class="wrap"><h1>Not found</h1><p>This tool has one page: <a href="${PATH}/">${esc(H1)}</a>.</p></div>`, 404, true, hasQuery);
	if (META.fixture && isProd)
		return page(`<div class="wrap"><h1>${esc(H1)}</h1><p class="note">These counts are being recounted. Please come back shortly.</p></div>`, 503, true, hasQuery);
	if (ageDays(META.as_of, Date.now()) > MAX_AGE_DAYS)
		return page(`<div class="wrap"><h1>${esc(H1)}</h1><p class="note">Our setting counts are older than ${MAX_AGE_DAYS} days, so we are not showing them. They are being recounted; please come back shortly.</p></div>`, 503, true, hasQuery);
	const typed = (url.searchParams.get('s') || '').slice(0, MAX_LEN).trim();
	const r = typed ? lookup(typed) : null;
	const body = `<div class="wrap">
<div class="eyebrow">Tool &middot; No card needed &middot; counted on ${esc(META.as_of)}${META.fixture ? ' &middot; TEST DATA' : ''}</div>
<h1>${esc(H1)}</h1>
<p class="lede">A setting lives where readers ask for it. Type a setting to see, for each genre lane, how many reader demand signals name it, its share of the signals in that lane that name any setting, and its rank among that lane's settings.</p>
${form(typed)}
${r ? resultBlock(typed, r) : ''}
${howTo()}
${faqHtml()}
${tieBack('<li><a href="/romance-tropes/">The romance trope list</a> &mdash; every romance trope we track, explained.</li>')}
</div>`;
	/* A typed query is a search result, not a page to index: only the bare tool page is indexable. */
	return page(body, 200, !!typed || !isProd, hasQuery);
}
