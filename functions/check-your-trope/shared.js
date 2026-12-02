/* Check your trope: the Pages Function behind /check-your-trope/*.
     GET  /check-your-trope/                        landing (server-rendered picker)
     GET  /check-your-trope/{lane}/{trope}          result page (server-rendered, email box under the number)
     GET  /check-your-trope/data?lane=&trope=       THE read-only data answer (JSON). ?list=1&lane= trope list; ?lanes=1 lane list. Never pairs.
     GET  /check-your-trope/fragment?lane=&trope=   the same card as HTML, for in-place display on the landing page
     POST /check-your-trope/match   {lane,q}        premise -> trope by keywords (the text stays in the body, never in a URL)
     GET  /check-your-trope/confirm/                the confirm page: reads its token from the #fragment, strips it first, changes NOTHING on GET
     POST /check-your-trope/confirm {t}             the click: forwards to the edge function; only a good answer gets the pairs
     GET  /check-your-trope/embed/                  the same picker for coralhart.com / plotprose.com (iframe)
     GET  /check-your-trope/app.js                  the browser script
   Not under /api: /api/* on tropesmith.com is a zone Worker route and does not reach Pages Functions (see trope-demand/shared.js). */
import W from './words.js';
import { answerFor, tropesFor, lanes, matchIn, pairsFor, slugOk, DataError, countedOn } from './core.js';
import { CLIENT_JS } from './client.js';
import { SITE, EDGE, DEFAULT_LANE, esc, fill, page, landingBody, resultPageBody, resultHtml, formHtml, confirmBody, confirmedHtml } from './render.js';

const RESERVED = new Set(['data', 'fragment', 'match', 'confirm', 'embed', 'app.js']);
const FRAME_OK = "frame-ancestors 'self' https://coralhart.com https://www.coralhart.com https://plotprose.com https://www.plotprose.com";

const clientWords = () => JSON.stringify({
	error_email: W.form.error_email, error_consent: W.form.error_consent, error_generic: W.form.error_generic, error_stale: W.form.error_stale, sending: W.form.sending, success: W.form.success,
	list_loading: W.landing.list_loading, list_failed: W.landing.list_failed, pick_from_list: W.landing.pick_from_list, matched_prefix: W.landing.matched_prefix, matched_pick: W.landing.matched_pick, check_failed: W.landing.check_failed,
	no_token: W.confirm.no_token, working: W.confirm.working, failed: W.confirm.failed
});

const H = (type, extra) => Object.assign({ 'content-type': type, 'x-content-type-options': 'nosniff' }, extra || {});
const PUBLIC_CACHE = 'public, max-age=300, s-maxage=1800, stale-while-revalidate=3600';
const json = (b, s, extra) => new Response(JSON.stringify(b), { status: s || 200, headers: H('application/json; charset=utf-8', Object.assign({ 'cache-control': 'no-store', 'x-robots-tag': 'noindex' }, extra || {})) });
const html = (b, s, extra) => new Response(b, { status: s || 200, headers: H('text/html; charset=utf-8', Object.assign({ 'cache-control': PUBLIC_CACHE }, extra || {})) });

function notFound(noindexOnly, why) {
	return html(
		page({ title: W.landing.not_found_title, noindex: true, body: '<main class="cyt"><h1>' + esc(W.landing.not_found_h1) + '</h1><p class="lede">' + esc(why) + '</p><p><a class="btn" href="/check-your-trope/">' + esc(W.confirm.back) + '</a></p></main>' }),
		404, { 'x-robots-tag': 'noindex, nofollow' }
	);
}

/* DataError is loud: a 503 that says so, logged with the reason (no address, no token exists in this function's GET paths). */
function dataDown(e) {
	console.error('check-your-trope: data unavailable:', e && e.message);
	return json({ ok: false, error: 'data_unavailable' }, 503);
}

export async function handle(context, deps) {
	const D = deps || {};
	const now = D.now ? D.now() : Date.now();
	const doFetch = D.fetch || fetch;
	const edge = D.edge || EDGE;
	const request = context.request;
	const url = new URL(request.url);
	const isProd = url.hostname === 'tropesmith.com' || url.hostname === 'www.tropesmith.com';
	const m = request.method;
	const segs = decodeURIComponent(url.pathname).replace(/^\/+|\/+$/g, '').split('/').slice(1).filter(Boolean).map((s) => s.trim().toLowerCase());
	const first = segs[0] || '';
	const noindex = !isProd;
	const idx = (o) => Object.assign({ noindex }, o);

	try {
		/* ---- POST routes ---- */
		if (m === 'POST') {
			const ct = request.headers.get('content-type') || '';
			if (!/application\/json/i.test(ct)) return json({ ok: false, error: 'content_type' }, 415);
			const origin = request.headers.get('origin');
			if (origin && new URL(origin).host !== url.host) return json({ ok: false, error: 'origin' }, 403);
			let b = null;
			try { b = await request.json(); } catch (_e) { return json({ ok: false, error: 'bad_json' }, 400); }
			if (!b || typeof b !== 'object') return json({ ok: false, error: 'bad_json' }, 400);

			if (first === 'match' && segs.length === 1) {
				const lane = typeof b.lane === 'string' ? b.lane.trim().toLowerCase() : '';
				const q = typeof b.q === 'string' ? b.q.slice(0, 300) : '';
				if (!slugOk(lane) || !q.trim()) return json({ ok: false, error: 'bad_input' }, 400);
				const r = matchIn(lane, q, D.src);
				if (!r) return json({ ok: false, error: 'unknown_lane' }, 404);
				return json({ ok: true, slug: r.slug, name: r.name });
			}
			if (first === 'confirm' && segs.length === 1) {
				const t = typeof b.t === 'string' ? b.t : '';
				if (!/^[A-Za-z0-9._-]{40,300}$/.test(t)) return json({ ok: false, reason: 'invalid', message: W.confirm.invalid }, 400);
				let r = null;
				try {
					const resp = await doFetch(edge, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ action: 'confirm', token: t }), signal: AbortSignal.timeout(20000) });
					r = await resp.json();
				} catch (_e) { r = null; }
				if (!r || r.ok !== true) {
					const reason = r && (r.reason === 'expired' || r.reason === 'invalid') ? r.reason : 'error';
					return json({ ok: false, reason, message: reason === 'expired' ? W.confirm.expired : reason === 'invalid' ? W.confirm.invalid : W.confirm.failed }, reason === 'error' ? 502 : 400);
				}
				const lane = String(r.lane || ''), trope = String(r.trope || '');
				let ans = null, pairs = [];
				try {
					const a = answerFor(lane, trope, D.src);
					ans = a.ok ? a : null;
					pairs = pairsFor(lane, trope, D.src);
				} catch (e) { if (!(e instanceof DataError)) throw e; console.error('check-your-trope: data unavailable at confirm:', e.message); }
				return json({ ok: true, html: confirmedHtml(ans, pairs, !!r.already, now), lane, trope, source: String(r.source || ''), pairs_shown: pairs.length > 0 });
			}
			return json({ ok: false, error: 'not_found' }, 404);
		}
		if (m !== 'GET' && m !== 'HEAD') return json({ ok: false, error: 'method_not_allowed' }, 405);

		/* ---- the data answer ---- */
		if (first === 'data') {
			const q = url.searchParams;
			if (q.get('lanes') === '1') return json({ ok: true, counted_on: countedOn(D.src), lanes: lanes(D.src) }, 200, { 'cache-control': PUBLIC_CACHE });
			const lane = (q.get('lane') || '').trim().toLowerCase();
			if (q.get('list') === '1') {
				const list = tropesFor(lane, D.src);
				return list ? json({ ok: true, lane, tropes: list }, 200, { 'cache-control': PUBLIC_CACHE }) : json({ ok: false, error: 'unknown_lane' }, 404);
			}
			const trope = (q.get('trope') || '').trim().toLowerCase();
			const a = answerFor(lane, trope, D.src);
			if (!a.ok) return json(a, a.error === 'bad_id' ? 400 : 404);
			return json(a, 200, { 'cache-control': PUBLIC_CACHE });
		}
		if (first === 'fragment') {
			const lane = (url.searchParams.get('lane') || '').trim().toLowerCase(), trope = (url.searchParams.get('trope') || '').trim().toLowerCase();
			const a = answerFor(lane, trope, D.src);
			if (!a.ok) return new Response(a.error, { status: a.error === 'bad_id' ? 400 : 404, headers: H('text/plain; charset=utf-8', { 'cache-control': 'no-store' }) });
			return new Response(resultHtml(a, { now }) + formHtml({ lane, trope, page: 'landing' }), { headers: H('text/html; charset=utf-8', { 'cache-control': PUBLIC_CACHE, 'x-robots-tag': 'noindex' }) });
		}
		if (first === 'app.js') {
			return new Response('var __W=' + clientWords() + ';' + CLIENT_JS, { headers: H('application/javascript; charset=utf-8', { 'cache-control': 'public, max-age=900' }) });
		}
		if (first === 'confirm') {
			return html(page({ title: W.confirm.title, noindex: true, confirm: true, body: confirmBody() }), 200, { 'cache-control': 'private, no-store', 'x-robots-tag': 'noindex, nofollow', 'referrer-policy': 'no-referrer' });
		}

		/* ---- pages ---- */
		const embed = first === 'embed';
		const rest = embed ? segs.slice(1) : segs;
		if (!embed && first && RESERVED.has(first)) return notFound(noindex, W.landing.pick_from_list);
		if (rest.length === 0) {
			const wanted = (url.searchParams.get('lane') || '').trim().toLowerCase();
			const all = lanes(D.src);
			const lane = wanted && all.some((l) => l.lane === wanted) ? wanted : DEFAULT_LANE;
			const extra = embed ? { 'content-security-policy': FRAME_OK } : {};
			return html(page(idx({
				title: W.landing.title, desc: W.landing.meta, canonical: SITE + '/check-your-trope/', embed,
				noindex: noindex || embed, body: landingBody(all, { lane, embed })
			})), 200, extra);
		}
		if (rest.length === 2 && !embed) {
			const a = answerFor(rest[0], rest[1], D.src);
			if (!a.ok) return notFound(noindex, a.error === 'bad_id' ? W.landing.pick_from_list : fill(W.landing.not_published, { trope: rest[1], lane: rest[0] }));
			return html(page(idx({
				title: fill(W.landing.result_title, { trope: a.trope_name, lane: a.lane_name }),
				desc: fill(W.landing.result_meta, { trope: a.trope_name, lane: a.lane_name, pct: a.share_pct.toFixed(2), counted: a.counted_on }),
				canonical: SITE + '/check-your-trope/' + a.lane + '/' + a.trope, body: resultPageBody(a, { now })
			})));
		}
		return notFound(noindex, W.landing.pick_from_list);
	} catch (e) {
		if (e instanceof DataError) return dataDown(e);
		throw e;
	}
}
