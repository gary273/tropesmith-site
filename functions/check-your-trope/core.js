/* Check your trope: the one read-only data answer. Everything here is derived from the data already published under
   ../trope-demand/data.js (counted per lane and trope) and ../trope-pairs/data.js (pairs). Nothing is fetched, nothing is written.
   Direction follows the Trope Demand Checker's own rule (share, never a raw weekly move; no call under the floors), so a number here
   matches the number on /trope-demand/{lane}/{trope}. Fail loud: a missing or malformed data module is a DataError, never a blank answer. */
import * as DEMAND from '../trope-demand/data.js';
import * as PAIRS_DATA from '../trope-pairs/data.js';
import { matchPremise } from './matcher.js';

export class DataError extends Error {}

const DIR_BAND_MIN = 10; // same constant as trope-demand/shared.js
const STALE_DAYS = 8;
const SLUG = /^[a-z0-9._-]{2,80}$/;
export const slugOk = (s) => typeof s === 'string' && SLUG.test(s);

/* The data modules are read through a namespace so a missing export becomes a clear error here (503 in the handler) and not a link failure. */
export function data(src) {
	const d = src && src.demand ? src.demand : DEMAND;
	const p = src && src.pairs ? src.pairs : PAIRS_DATA;
	for (const k of ['AS_OF', 'WIN', 'FLOORS', 'TROPES', 'LANES', 'D', 'SUPPLY']) {
		if (d[k] == null) throw new DataError('trope-demand data missing: ' + k);
	}
	for (const k of ['AS_OF', 'TROPES', 'LANE_NAMES', 'PAIRS']) {
		if (p[k] == null) throw new DataError('trope-pairs data missing: ' + k);
	}
	if (!/^\d{4}-\d\d-\d\d$/.test(d.AS_OF) || !/^\d{4}-\d\d-\d\d$/.test(p.AS_OF)) throw new DataError('counted-on date unreadable');
	if (!Object.keys(d.D).length) throw new DataError('trope-demand data empty');
	return { d, p };
}

/* One counted-on date per result: the older of the two sources, so the date never claims more than both hold. */
export function countedOn(src) {
	const { d, p } = data(src);
	return d.AS_OF < p.AS_OF ? d.AS_OF : p.AS_OF;
}
export function isStale(counted, now) {
	const t = Date.parse(counted + 'T00:00:00Z');
	if (!Number.isFinite(t)) return true;
	return ((now == null ? Date.now() : now) - t) / 86400000 > STALE_DAYS;
}

export function lanes(src) {
	const { d } = data(src);
	return Object.keys(d.D)
		.map((id) => ({ lane: id, name: (d.LANES[id] && d.LANES[id].n) || id, tropes: d.D[id].length }))
		.sort((a, b) => a.name.localeCompare(b.name));
}
export function tropesFor(lane, src) {
	const { d } = data(src);
	if (!slugOk(lane) || !d.D[lane]) return null;
	return d.D[lane].map((r, i) => ({ slug: r[0], name: d.TROPES[r[0]] || r[0], rank: i + 1 }));
}
export function matchIn(lane, text, src) {
	const list = tropesFor(lane, src);
	if (!list) return null;
	const r = matchPremise(text, list);
	return { slug: r.slug, how: r.how, name: r.slug ? (list.find((c) => c.slug === r.slug) || {}).name : null };
}

function direction(L, row, floors) {
	const mR = row[2], mP = row[3];
	if (!L || !L.totR || !L.totP || mR + mP < floors.dir_mentions || mR < DIR_BAND_MIN || mP < DIR_BAND_MIN) {
		return { state: 'not_called', share_recent: null, share_prior: null, change_pct: null };
	}
	const sR = mR / L.totR, sP = mP / L.totP;
	const delta = sP === 0 ? null : (sR - sP) / sP;
	let state = 'steady';
	if (delta != null && delta >= 0.15) state = 'up';
	else if (delta != null && delta <= -0.15) state = 'down';
	return { state, share_recent: sR, share_prior: sP, change_pct: delta == null ? null : delta * 100 };
}

/* The public answer. No pairs in here (they are sent only after confirmation). */
export function answerFor(lane, trope, src) {
	const { d } = data(src);
	if (!slugOk(lane) || !slugOk(trope)) return { ok: false, error: 'bad_id' };
	if (!d.D[lane]) return { ok: false, error: 'unknown_lane' };
	const rows = d.D[lane];
	const i = rows.findIndex((r) => r[0] === trope);
	if (i < 0) return { ok: false, error: 'not_published' };
	const row = rows[i], L = d.LANES[lane];
	if (!L || !(L.tot > 0)) throw new DataError('lane total missing: ' + lane);
	const dir = direction(L, row, d.FLOORS);
	const titles = d.SUPPLY[trope];
	return {
		ok: true,
		lane, lane_name: L.n || lane,
		trope, trope_name: d.TROPES[trope] || trope,
		mentions: row[1], lane_total: L.tot,
		share_pct: Number(((row[1] / L.tot) * 100).toFixed(2)),
		rank: i + 1, of: rows.length,
		direction: dir.state, called: dir.state !== 'not_called',
		share_recent_pct: dir.share_recent == null ? null : Number((dir.share_recent * 100).toFixed(2)),
		share_prior_pct: dir.share_prior == null ? null : Number((dir.share_prior * 100).toFixed(2)),
		change_pct: dir.change_pct == null ? null : Number(dir.change_pct.toFixed(1)),
		mentions_recent: row[2], mentions_prior: row[3],
		tagged_titles: titles == null ? null : titles,
		tagged_titles_scope: 'registry-wide',
		window: { from: d.WIN.observed_from || d.WIN.from, to: d.WIN.to, weeks: d.WIN.weeks, band_weeks: d.WIN.band_weeks },
		floors: { direction_mentions: d.FLOORS.dir_mentions, band_min: DIR_BAND_MIN },
		counted_on: countedOn(src),
		source: 'Goodreads reviews, BookTok comments and captions, Reddit posts'
	};
}

/* Pairs: ONLY for the confirm route. Sorted by demand signals (what readers name together), then fewer tagged titles, then slug. */
export function pairBand(signals, books) {
	if (!books) return null;
	const r = signals / books;
	return r >= 10 ? '10+ signals per tagged title' : r >= 3 ? '3-10 signals per tagged title' : 'under 3 signals per tagged title';
}
export function pairsFor(lane, trope, src) {
	const { p } = data(src);
	if (!slugOk(lane) || !slugOk(trope)) return [];
	const rows = p.PAIRS[lane] || [];
	return rows
		.filter((r) => r[0] === trope || r[1] === trope)
		.map((r) => {
			const other = r[0] === trope ? r[1] : r[0];
			return { trope: other, name: p.TROPES[other] || other, signals: r[2], titles_both: r[3], band: pairBand(r[2], r[3]) };
		})
		.sort((a, b) => b.signals - a.signals || a.titles_both - b.titles_both || (a.trope < b.trope ? -1 : 1))
		.slice(0, 3);
}
