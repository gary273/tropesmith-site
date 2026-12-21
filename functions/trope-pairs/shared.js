/**
 * IN-0790 — TROPE PAIR FINDER.
 *
 * The thing none of the rivals can build. Reedsy, ProWritingAid and Sudowrite earn their
 * links with generators over a word list; this one is over two counted corpora and the
 * answer changes as the market changes:
 *
 *   signals — demand signals IN THIS LANE naming both tropes (app_demand_signals; a demand signal is one specific thing a reader asked for or praised in a review, comment or post)
 *   books — published titles carrying BOTH tropes, REGISTRY-WIDE            (app_book_tropes)
 *
 * The supply side is deliberately registry-wide and not lane-scoped: app_demand_signals
 * uses canonical lane ids and app_book_tropes.primary_subgenre is a different free-text
 * vocabulary, so the two do not join. Faking that join would have printed "nobody has
 * written it" about pairings that are written. A pairing is also only published when both
 * of its tropes carry at least 5 tagged titles on their own, and (TS-1101) only when at least one
 * tagged title carries both: a zero usually meant the two tags were never applied to the same title.
 *
 * TS-1095: the old labels (asks, reader asks, gap verdicts) were wrong words for what is counted (rows are signals from
 * reviews and posts, 95% reviews; the supply side is a registry of tagged titles). The verdicts now name the ratio they apply.
 *
 * Demand in a lane against supply on the shelf. A word-list generator cannot produce a single
 * row of it. Data is baked at build time by /root/in0790-gen/export_gen_data.py — see the
 * comment at the head of that file for why baked and not live.
 */
import { AS_OF, CORPUS, TROPES, LANE_NAMES, PAIRS } from './data.js';
import { BY_LANE as HASHTAG_LANES } from '../booktok-hashtags/shared.js';
import { SITE, ORG, esc, num, head, foot, breadcrumb, app, pv, tieBack, jsonResponse, htmlResponse, wantsJson } from '../_gen/chrome.js';

const LANES = Object.keys(PAIRS).sort((a, b) => (LANE_NAMES[a] || a).localeCompare(LANE_NAMES[b] || b));

function laneName(id) {
	return LANE_NAMES[id] || id;
}
function tropeName(id) {
	return TROPES[id] || id;
}

/* The verdict is a RULE applied to two counted numbers, and the rule is printed on the
   page. It is not a score, not a model, and nothing about it is tuned by hand per lane. */
function verdict(asks, books) {
	if (books === 0) return ['open', 'No title found carrying both', 'both tropes have tagged titles; none of them carries both (exact tag spelling)'];
	const r = asks / books;
	if (r >= 10) return ['open', '10+ signals per tagged title', r.toFixed(1) + ' demand signals per tagged title'];
	if (r >= 3) return ['tight', '3-10 signals per tagged title', r.toFixed(1) + ' demand signals per tagged title'];
	return ['crowded', 'under 3 signals per tagged title', r.toFixed(1) + ' demand signals per tagged title'];
}

/* The true ratio, used for the verdict. Undefined at zero supply, hence the Infinity. */
function ratio(p) {
	return p[3] === 0 ? Infinity : p[2] / p[3];
}

/* TS-1221PAIRMIN (Head order, lane 4 brief 21 Dec): a pairing can lead, and gets a verdict, only when at least MIN_TITLES tagged titles carry both.
   Among those the order is total demand signals, then signals per title. Smaller pairings stay listed, lower, with no verdict.
   The old order (signals / (titles + 1)) always favoured the smallest title count: every lane led with a pair found on 1 to 4 books. */
export const MIN_TITLES = 25;
const LOW_LABEL = 'Fewer than 25 tagged titles: read with care';
export function enough(p) {
	return p[3] >= MIN_TITLES;
}
export function bySignals(a, b) {
	if (b[2] !== a[2]) return b[2] - a[2];
	const ra = a[2] / Math.max(a[3], 1), rb = b[2] / Math.max(b[3], 1);
	if (rb !== ra) return rb - ra;
	return (a[0] + '|' + a[1]).localeCompare(b[0] + '|' + b[1]);
}
const MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
function dateWords(iso) {
	const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(iso);
	return m ? Number(m[3]) + ' ' + MONTHS[Number(m[2]) - 1] + ' ' + m[1] : iso;
}
function split(lane) {
	const all = PAIRS[lane];
	return { ok: all.filter(enough).sort(bySignals), low: all.filter((p) => !enough(p)).sort(bySignals) };
}
function perTitle(p) {
	return p[3] === 0 ? 'none' : (p[2] / p[3]).toFixed(1);
}
/* the pair tables turn into stacked cards on a phone, so nothing swipes sideways */
const PT_CSS = `<style>
.pt .sub{display:block;font-size:12px;color:#a39395}
.pt th.n{white-space:normal}
.pt .pill{border-radius:0}
.cell{border-radius:0}
.cell{border-radius:0}
.note{border-radius:0}
a.btn,a.cta,.btn,.cta,pre.embed{border-radius:0 !important}
footer.chgf .chgf-soc a{border-radius:0 !important}
@media(max-width:640px){
.scroll.pt-w{overflow-x:visible}
table.pt{min-width:0}
.pt thead{display:none}
.pt,.pt tbody,.pt tr,.pt td{display:block;width:100%}
.pt tr{border:1px solid rgba(16,18,47,.12);border-radius:0;background:#FFFEFB;padding:10px 12px;margin:0 0 10px}
.pt td{border:0;padding:3px 0;text-align:left}
.pt td.n{text-align:left;white-space:normal}
.pt td[data-l]::before{content:attr(data-l) ": ";font-size:11px;text-transform:uppercase;letter-spacing:.05em;color:#a39395;font-weight:800}
}
</style>`;

function laneDataset(lane, rows, lead) {
	const url = SITE + '/trope-pairs/' + lane;
	return {
		'@context': 'https://schema.org',
		'@type': 'Dataset',
		'@id': url + '#dataset',
		name: laneName(lane) + ' - trope pairings by demand signals and tagged titles',
		description:
			'For every trope pairing named together in reader reviews, comments and posts in ' + laneName(lane) +
			', the number of demand signals in that lane naming both tropes and the number of trope-tagged titles carrying both anywhere in the registry. ' +
			rows.length + ' pairings, counted ' + AS_OF + '. Pairings with fewer than ' + MIN_TITLES + ' tagged titles are listed apart, with no verdict.',
		url,
		isAccessibleForFree: true,
		license: SITE + '/terms/',
		creator: ORG,
		publisher: ORG,
		temporalCoverage: '2001-08-06/' + AS_OF,
		dateModified: AS_OF,
		measurementTechnique:
			'Reader reviews, comments and posts are parsed one at a time into demand signals (a specific thing a reader asked for or praised) and resolved to a subgenre lane and to canonical tropes; every unordered pair of tropes named in the same signal is counted once. Published supply is counted the same way over titles tagged trope by trope, across the whole registry rather than per lane, because the demand and tagging vocabularies do not join. A pairing is published only when both of its tropes carry at least five tagged titles independently. Both sides are counted rows - nothing is modelled, sampled or estimated.',
		keywords: [laneName(lane), 'trope pairings', 'demand signals', 'tagged titles', 'book market data'],
		variableMeasured: [
			pv('Trope pairings listed', rows.length, 'pairings', 'Pairings shown for this lane'),
			...(lead
				? [
						pv('Demand signals behind the top pairing', lead[2], 'signals', 'Signals naming ' + tropeName(lead[0]) + ' and ' + tropeName(lead[1]) + ' together, among pairings with ' + MIN_TITLES + ' or more tagged titles'),
						pv('Published titles carrying the top pairing', lead[3], 'titles', 'Trope-tagged titles carrying both, counted across the whole registry')
				  ]
				: []),
			pv('Demand-signal records in the corpus', CORPUS.signals, 'records', 'Rows of the demand-signal table the pairing counts are drawn from'),
			pv('Trope-tagged titles in the corpus', CORPUS.tagged_titles, 'titles', 'Distinct published titles tagged trope by trope')
		],
		distribution: [{ '@type': 'DataDownload', encodingFormat: 'application/json', contentUrl: url + '?format=json' }],
		isPartOf: { '@id': SITE + '/trope-pairs/#dataset' }
	};
}

function embedBlock(lane) {
	const snip = `<div id="tropesmith-trope-pairs"></div>\n<script src="${SITE}/embed/trope-pairs.js?lane=${encodeURIComponent(lane)}" async></script>`;
	return `<h2>Put this on your own site</h2>
<p class="note">Embed it on any blog, newsletter template or author site. The widget renders the pairing board for this lane and must keep its visible &ldquo;Data: Tropesmith&rdquo; credit link &mdash; that link back to tropesmith.com is the licence, and it is written into the payload server-side so it cannot be shipped without it.</p>
<pre class="embed">${esc(snip)}</pre>
<p style="font-size:14px">Prefer an iframe? <code>&lt;iframe src="${esc(SITE + '/embed/trope-pairs?lane=' + encodeURIComponent(lane))}" width="100%" height="440" style="border:0" loading="lazy" title="Tropesmith trope pairings"&gt;&lt;/iframe&gt;</code></p>`;
}

function methodBlock() {
	return `<h2>How these numbers are made</h2>
<p><b>Demand signals</b> is a counted number: specific things readers asked for or praised &mdash; picked out of Goodreads and Amazon reviews and Q&amp;A, Reddit posts and BookTok comments &mdash; in which a reader writing about <em>this lane</em> named <em>both</em> tropes. Most come from reviews, not from readers calling for a book. ${num(
		CORPUS.signals
	)} demand-signal records are in the corpus the counts are drawn from. <b>Titles carrying both</b> is counted the same way over published titles tagged trope by trope: ${num(
		CORPUS.tagged_titles
	)} distinct titles, ${num(CORPUS.tag_rows)} trope tags. Neither number is modelled, sampled or estimated.</p>
<p><b>Exact tag spelling.</b> Title counts use each trope's tag exactly as written: titles tagged with a differently written version of the same trope (for example &ldquo;Found Family&rdquo; against &ldquo;found-family&rdquo;) are not included, so every title count here is a lower bound. Pairings that no tagged title carries are <b>not listed</b>: a zero there usually means the two tags were never applied to the same title, not that nobody has written the pairing.</p>
<p>Two things to be straight about. The supply count is <b>registry-wide, not lane-scoped</b> &mdash; our demand data and our title tagging use different subgenre vocabularies, and rather than fake a join we count titles carrying both tropes anywhere in the tagged registry. And a pairing is only listed when <b>both of its tropes carry at least five tagged titles on their own</b> (the two figures are printed under each pairing). The registry holds only the titles Tropesmith has tagged, so every title count is a count of tagged titles, not of every book on the shelf.</p>
<p>The verdict column is a <b>rule</b>, printed here so you can apply it yourself: ten or more demand signals per tagged title is the top band, three to ten the middle band and below three the bottom band. It describes the ratio of two counts, not the market. Pairings with fewer than three signals are not listed &mdash; too few to mean anything.</p>
<p><b>The 25-title floor.</b> A pairing leads, and gets a verdict, only when at least 25 tagged titles carry both. Below that the signals-per-title figure rests on a handful of books and says little, so those pairings are listed lower, under &ldquo;Fewer than 25 tagged titles: read with care&rdquo;, with no verdict. Among the rest the order is total demand signals, then signals per tagged title.</p>
<p><b>What it is not.</b> It is not a sales forecast and it is not advice to write anything. A low count of tagged titles can mean few books deliver the pairing, that few titles have been tagged, or that the pairing does not work. That judgement is yours; the counting is ours. Counted ${esc(
		AS_OF
	)} and restated whenever the corpus is recounted &mdash; the raw JSON behind any lane is one query string away.</p>`;
}

function indexPage() {
	const canonical = SITE + '/trope-pairs/';
	let totalPairs = 0;
	for (const l of LANES) totalPairs += PAIRS[l].length;

	/* the strongest gaps across every lane - this is the screenshot */
	const best = [];
	for (const l of LANES) {
		const lead = split(l).ok[0];
		if (lead) best.push([l, lead]);
	}
	best.sort((a, b) => bySignals(a[1], b[1]));
	/* One row per lane: each lane's own top pairing, the one its lane page leads with. The same pairing may appear for two lanes. */
	const seenLane = new Set();
	const tropeUse = {};
	const top = [];
	for (const [l, p] of best) {
		if (top.length >= 12) break;
		if (seenLane.has(l)) continue;
		seenLane.add(l);
		tropeUse[p[0]] = (tropeUse[p[0]] || 0) + 1;
		tropeUse[p[1]] = (tropeUse[p[1]] || 0) + 1;
		top.push([l, p]);
	}

	const ld = [
		app({
			name: 'Trope Pair Finder',
			url: canonical,
			description:
				'Tool: for any fiction subgenre, the trope pairings named together in reader reviews, comments and posts and how many titles in our trope-tagged registry carry both - counted demand signals against counted tagged titles.',
			featureList: [
				'Trope pairings ranked by demand signals against tagged titles',
				'Counted demand signals per pairing, not estimates',
				'Counted tagged titles carrying the same pairing',
				'Signals-per-tagged-title band from a published rule',
				'Embeddable widget with attribution',
				'JSON output',
				'No account, no card, works with JavaScript off'
			],
			asOf: AS_OF,
			dataset: canonical + '#dataset'
		}),
		{
			'@context': 'https://schema.org',
			'@type': 'Dataset',
			'@id': canonical + '#dataset',
			name: 'Tropesmith trope-pairing demand-vs-supply index',
			description:
				totalPairs + ' trope pairings across ' + LANES.length +
				' fiction subgenre lanes, each with the number of demand signals naming both tropes together and the number of trope-tagged titles carrying both. Counted ' + AS_OF + '.',
			url: canonical,
			isAccessibleForFree: true,
			license: SITE + '/terms/',
			creator: ORG,
			publisher: ORG,
			temporalCoverage: '2001-08-06/' + AS_OF,
			dateModified: AS_OF,
			measurementTechnique:
				'Reader reviews, comments and posts are parsed into demand signals, resolved to a subgenre lane and to canonical tropes; every unordered pair named in the same signal is counted once. Tagged titles are counted the same way over trope-tagged titles. Counted rows only.',
			keywords: ['trope pairings', 'demand signals', 'tagged titles', 'book market data', 'romance tropes'],
			variableMeasured: [
				pv('Trope pairings published', totalPairs, 'pairings', 'Pairings listed across all covered lanes'),
				pv('Subgenre lanes covered', LANES.length, 'lanes', 'Lanes with enough pairings to publish'),
				pv('Demand-signal records in the corpus', CORPUS.signals, 'records', 'Rows of the demand-signal table the demand side is counted from'),
				pv('Named tropes in the taxonomy', CORPUS.tropes_taxonomy, 'tropes', 'Canonical tropes a pairing can be built from'),
				pv('Trope-tagged titles in the corpus', CORPUS.tagged_titles, 'titles', 'Published titles the supply side is counted from'),
				pv('Distinct pairings counted on the demand side', CORPUS.pair_demand_rows, 'pairings', 'Lane-and-pair combinations with at least one demand signal')
			],
			distribution: [{ '@type': 'DataDownload', encodingFormat: 'application/json', contentUrl: canonical + '?format=json' }]
		},
		{
			'@context': 'https://schema.org',
			'@type': 'ItemList',
			name: 'Trope pairings by subgenre',
			numberOfItems: LANES.length,
			itemListElement: LANES.map((l, i) => ({ '@type': 'ListItem', position: i + 1, name: laneName(l) + ' trope pairings', url: SITE + '/trope-pairs/' + l }))
		},
		breadcrumb('Trope Pair Finder', canonical)
	];

	const rows = top
		.map(([l, p]) => {
			const v = verdict(p[2], p[3]);
			return `<tr><td><a href="/trope-pairs/${esc(l)}">${esc(laneName(l))}</a></td><td><b>${esc(tropeName(p[0]))}</b> + <b>${esc(
				tropeName(p[1])
			)}</b></td><td class="n" data-l="Demand signals">${num(p[2])}</td><td class="n" data-l="Tagged titles carrying both, all genres">${num(p[3])}</td><td class="n" data-l="Signals per tagged title">${perTitle(p)}</td><td><span class="pill ${v[0]}">${esc(v[1])}</span></td></tr>`;
		})
		.join('');

	return (
		head(
			'Trope Pair Finder - trope pairings in reader reviews vs tagged titles | Tropesmith',
			'Trope pairing tool: ' + totalPairs + ' trope pairings across ' + LANES.length +
				' subgenres, each with the counted demand signals naming both tropes together and the counted tagged titles that carry both.',
			canonical,
			ld
		) +
		`<div class="wrap">
<div class="eyebrow">Tool &middot; Counted, not estimated &middot; No account</div>
<h1>Trope Pair Finder</h1>
<p class="lede">Readers rarely write about one trope at a time. This puts two counts side by side: how many demand signals in a lane name both tropes together, and how many titles in our trope-tagged registry carry both. A demand signal is one specific thing a reader asked for or praised in a review, comment or post.</p>
<div class="grid">
<div class="cell"><span class="t">Pairings published</span><span class="b">${num(totalPairs)}</span><span class="s">across ${LANES.length} subgenre lanes</span></div>
<div class="cell"><span class="t">Demand-signal records in the corpus</span><span class="b">${num(CORPUS.signals)}</span><span class="s">rows of the demand-signal table, from reviews, comments and posts</span></div>
<div class="cell"><span class="t">Titles on the supply side</span><span class="b">${num(CORPUS.tagged_titles)}</span><span class="s">tagged trope by trope</span></div>
</div>
<h2>Pairings with the most demand signals, each on 25 or more tagged titles</h2>
<p>One pairing per lane, the lane's own top pairing among those carried by 25 or more tagged titles, ranked by demand signals. Every row is two counted numbers and the rule below applied to them. Counted ${esc(dateWords(AS_OF))}.</p>
${PT_CSS}
<div class="scroll pt-w"><table class="pt"><thead><tr><th>Lane</th><th>Pairing named together</th><th class="n">Demand signals</th><th class="n">Tagged titles carrying both, all genres (exact tag spelling)</th><th class="n">Signals per tagged title</th><th>Verdict</th></tr></thead><tbody>${rows}</tbody></table></div>
<h2>Pick your lane</h2>
<ul class="lanes">${LANES.map((l) => `<li><a href="/trope-pairs/${esc(l)}">${esc(laneName(l))}</a> <span style="color:#a39395">&middot; ${PAIRS[l].length}</span></li>`).join('')}</ul>
<p>One trope on its own: <a href="/fake-dating-trope/">Fake dating trope</a></p>
${methodBlock()}
${tieBack('<li><a href="/trending/">Romance Trope Opportunity Check</a> &mdash; single tropes in your lane.</li><li><a href="/booktok-hashtags/">BookTok Hashtag Picker</a> &mdash; book hashtags ranked by share of on-tag BookTok videos.</li>')}
<div class="cta-row"><a class="btn" href="/intake/">Build my Map &rarr;</a> &nbsp; <a href="/pricing/">See pricing</a></div>
</div>` +
		foot()
	);
}

function lanePage(lane) {
	const canonical = SITE + '/trope-pairs/' + lane;
	const { ok, low } = split(lane);
	const rows = ok.concat(low);
	const name = laneName(lane);
	const openCount = ok.filter((p) => ratio(p) >= 10).length;

	const desc =
		name + ': ' + rows.length + ' trope pairings named together in reader reviews, comments and posts, each with the counted demand signals in this lane naming both tropes and the counted trope-tagged titles carrying both. ' +
		(openCount ? 'Of those on ' + MIN_TITLES + ' or more tagged titles, ' + openCount + ' have 10 or more demand signals per tagged title. ' : '') + 'No sign-up.';

	const ld = [
		app({
			name: name + ' Trope Pair Finder',
			url: canonical,
			description: desc,
			featureList: [
				'Trope pairings for ' + name + ' ranked by demand signals against tagged titles',
				'Counted demand signals per pairing',
				'Counted tagged titles carrying the same pairing',
				'Signals-per-tagged-title band from a published rule',
				'Embeddable widget with attribution',
				'JSON output'
			],
			asOf: AS_OF,
			dataset: canonical + '#dataset'
		}),
		laneDataset(lane, rows, ok[0]),
		breadcrumb(name, canonical, 'Trope Pair Finder', SITE + '/trope-pairs/')
	];

	const head4 = '<th>Pairing named together</th><th class="n">Demand signals<br>in this lane</th><th class="n">Tagged titles carrying both,<br>all genres</th><th class="n">Signals per<br>tagged title</th>';
	const rowHtml = (p, withVerdict) => {
		const v = verdict(p[2], p[3]);
		return `<tr><td><b>${esc(tropeName(p[0]))}</b> + <b>${esc(tropeName(p[1]))}</b><span class="sub">separately: ${num(p[4])} and ${num(p[5])} tagged titles</span></td><td class="n" data-l="Demand signals">${num(p[2])}</td><td class="n" data-l="Tagged titles carrying both, all genres">${num(p[3])}</td><td class="n" data-l="Signals per tagged title">${perTitle(p)}</td>` +
			(withVerdict ? `<td><span class="pill ${v[0]}">${esc(v[1])}</span></td>` : '') + '</tr>';
	};
	const table = (list, withVerdict) =>
		`<div class="scroll pt-w"><table class="pt"><thead><tr>${head4}${withVerdict ? '<th>Verdict</th>' : ''}</tr></thead><tbody>${list.map((p) => rowHtml(p, withVerdict)).join('')}</tbody></table></div>`;
	const body =
		(ok.length ? table(ok, true) : `<p class="note">No pairing in this lane has ${MIN_TITLES} or more tagged titles, so none is shown as a lead.</p>`) +
		(low.length
			? `<h2>${esc(LOW_LABEL)}</h2><p>These pairings are carried by fewer than ${MIN_TITLES} tagged titles, so even a high figure here rests on a handful of books. They get no verdict.</p>` + table(low, false)
			: '');

	const others = LANES.filter((l) => l !== lane).slice(0, 12);

	return (
		head(name + ' trope pairings - demand signals vs tagged titles | Tropesmith', desc, canonical, ld) +
		`<div class="wrap">
<div class="eyebrow">Tool &middot; Counted, not estimated &middot; No account</div>
<h1>${esc(name)} &mdash; trope pairings in reader reviews and posts</h1>
<p class="lede">${esc(desc)}</p>
<p style="font-size:14px;color:#5b4a59;margin:-8px 0 14px">Counted ${esc(dateWords(AS_OF))}. Pairings carried by ${MIN_TITLES} or more tagged titles lead, ordered by demand signals; the rest are listed below them, marked read with care.</p>
${PT_CSS}
<div class="grid">
<div class="cell"><span class="t">Pairings counted</span><span class="b">${num(rows.length)}</span><span class="s">in this lane, three demand signals or more</span></div>
<div class="cell"><span class="t">10+ signals per tagged title</span><span class="b">${num(openCount)}</span><span class="s">pairings in this lane with ${MIN_TITLES}+ tagged titles and 10+ signals per tagged title</span></div>
</div>
${body}
${methodBlock()}
${embedBlock(lane)}
${tieBack(
	`<li><a href="/lane-score/${esc(lane)}">${esc(name)} lane score</a> &mdash; is the lane itself worth writing: opportunity rank, typical price, Kindle Unlimited share.</li>` +
		(HASHTAG_LANES[lane] ? `<li><a href="/booktok-hashtags/${esc(lane)}">${esc(name)} BookTok hashtags</a> &mdash; hashtags in this lane ranked by share of on-tag BookTok videos.</li>` : '')
)}
<h2>Other lanes</h2>
<ul class="lanes">${others.map((l) => `<li><a href="/trope-pairs/${esc(l)}">${esc(laneName(l))}</a></li>`).join('')}</ul>
<div class="cta-row"><a class="btn" href="/intake/">Build my ${esc(name)} Map &rarr;</a> &nbsp; <a href="/pricing/">See pricing</a> &nbsp; <a href="/trope-pairs/">All lanes</a></div>
</div>` +
		foot()
	);
}

function laneJson(lane) {
	const sp = split(lane);
	const rows = sp.ok.concat(sp.low);
	return {
		ok: true,
		lane,
		display_name: laneName(lane),
		as_of: AS_OF,
		min_tagged_titles_for_lead: MIN_TITLES,
		method: 'demand_signals = demand signals (specific things readers asked for or praised in reviews, comments and posts) in this lane naming both tropes together. tagged_titles_carrying_both = trope-tagged titles carrying both, counted across the whole registry (demand and tagging use different subgenre vocabularies and are not joined). A pairing is only published when both tropes carry at least 5 tagged titles independently. Counted rows, not estimates.',
		attribution: { source: 'Tropesmith', url: SITE + '/trope-pairs/' + lane, publisher: 'Coral Hart Group' },
		corpus: CORPUS,
		pairs: rows.map((p) => {
			const v = verdict(p[2], p[3]);
			return {
				trope_a: p[0],
				trope_a_name: tropeName(p[0]),
				trope_b: p[1],
				trope_b_name: tropeName(p[1]),
				demand_signals: p[2],
				tagged_titles_carrying_both: p[3],
				tagged_titles_with_trope_a: p[4],
				tagged_titles_with_trope_b: p[5],
				demand_signals_per_tagged_title: p[3] === 0 ? null : Number((p[2] / p[3]).toFixed(2)),
				fewer_than_25_tagged_titles: !enough(p),
				verdict: enough(p) ? v[1] : null
			};
		})
	};
}

export async function handle(context) {
	const { request } = context;
	const url = new URL(request.url);
	const segs = [].concat(context.params.lane || []).filter(Boolean);
	const json = wantsJson(request, url);
	const raw = decodeURIComponent(segs[0] || url.searchParams.get('lane') || '').trim().toLowerCase();

	/* dashed alias -> canonical dotted id, 301 so link equity lands on one URL */
	if (raw && !PAIRS[raw]) {
		const dotted = LANES.find((l) => l.replace(/[._]/g, '-') === raw);
		if (dotted) return Response.redirect(SITE + '/trope-pairs/' + dotted + url.search, 301);
	}

	if (!raw) {
		if (json)
			return jsonResponse({
				ok: true,
				as_of: AS_OF,
				corpus: CORPUS,
				attribution: { source: 'Tropesmith', url: SITE + '/trope-pairs/', publisher: 'Coral Hart Group' },
				lanes: LANES.map((l) => ({ lane: l, display_name: laneName(l), pairs: PAIRS[l].length, url: SITE + '/trope-pairs/' + l }))
			});
		return htmlResponse(indexPage());
	}

	if (!PAIRS[raw]) {
		if (json) return jsonResponse({ ok: false, error: 'no pairing data for that lane', lanes: LANES }, 404);
		return htmlResponse(
			head('Lane not covered | Tropesmith', 'We do not publish trope pairings for that lane yet.', SITE + '/trope-pairs/', []) +
				`<div class="wrap"><h1>No pairings for that lane yet</h1>
<p class="lede">We publish pairings for ${LANES.length} lanes. A lane appears here once it carries at least eight pairings with three or more demand signals each &mdash; below that the numbers are too thin to mean anything, and we would rather show you nothing than something invented.</p>
<p><a href="/trope-pairs/">See every lane we do cover &rarr;</a></p>${tieBack('')}</div>` +
				foot(),
			404
		);
	}

	if (json) return jsonResponse(laneJson(raw));
	return htmlResponse(lanePage(raw));
}
