/* TS-1208QUERY (Head order 8 Dec 2026, 11:16Z): no measuring tag on ANY page whose address carries a query string.
   Why: /verify/?token=, /pricing/?email=, /category-checker/?email=, /order-complete/?session_id=, /status/?map_id= put a sign-in token, an email
   address or an order id in the address, and every measuring tag (the Meta pixel, Google Analytics, Ahrefs, the Cloudflare counter, the page counter, PostHog)
   is handed the whole address. This file takes those tags out of the HTML of such a request. Nothing else about the page changes.
   Allowed keys (campaign tags and ad click ids, which the ads measurement needs and which carry nothing personal): utm_source, utm_medium, utm_campaign,
   utm_content, utm_term, fbclid, gclid. Any other key, whatever its value, takes the tags out. A request with no query, or only allowed keys, is returned as the
   very object the next handler gave us.
   Pure string logic (no HTMLRewriter) so node tests run this exact file. Wraps the consent gate: functions/_middleware.js.
   Fail closed: an error while cleaning a query page leaves it with no tag (never with one). */

import { onRequest as consentGate, gatedHeaders } from './consent-gate.js';

export const ALLOWED_KEYS = new Set(['utm_source', 'utm_medium', 'utm_campaign', 'utm_content', 'utm_term', 'fbclid', 'gclid']);

/* true when the address has at least one query key outside ALLOWED_KEYS. An unparsable address counts as true (fail closed). */
export function hasPersonalQuery(url) {
	try {
		const u = new URL(url);
		if (u.search === '' || u.search === '?') return false;
		for (const k of u.searchParams.keys()) {
			if (!ALLOWED_KEYS.has(k.toLowerCase())) return true;
		}
		return false;
	} catch (_e) {
		return true;
	}
}

const PX_BLOCK = /<!-- Meta Pixel Code -->[\s\S]*?<!-- End Meta Pixel Code -->\n?/g;
/* host or file names that measure; used to pick scripts and links out, and again as the last-line check */
const TAG_HOST = /connect\.facebook\.net|facebook\.com\/tr|googletagmanager\.com|google-analytics\.com|analytics\.ahrefs\.com|cloudflareinsights\.com|posthog\.com|page-event-tracker/i;
const TAG_CODE = /\bfbq\s*\(|\bgtag\s*\(|\bposthog\.(?:init|capture)|window\.tsMetaPixel|tsMetaPixel\s*=|data-cf-beacon|\/assets\/analytics\.js/i;

function tagEnd(html, from) {
	let q = '';
	for (let i = from; i < html.length; i++) {
		const c = html[i];
		if (q) {
			if (c === q) q = '';
		} else if (c === '"' || c === "'") q = c;
		else if (c === '>') return i;
	}
	return -1;
}

function srcOf(tag) {
	const m = /\bsrc\s*=\s*(?:"([^"]*)"|'([^']*)'|([^\s>]+))/i.exec(tag);
	return m ? (m[1] !== undefined ? m[1] : m[2] !== undefined ? m[2] : m[3]) : undefined;
}

function isTagScript(openTag, body) {
	if (/\bdata-cf-beacon\b/i.test(openTag)) return true;
	const src = srcOf(openTag);
	if (src !== undefined) return TAG_HOST.test(src) || /(^|\/)analytics\.js(\?|$)/i.test(src);
	return TAG_HOST.test(body) || TAG_CODE.test(body);
}

/* Remove the Meta block, every measuring <script> (external or inline), the pixel <noscript> image, and <link>s to measuring hosts.
   Comments are copied through whole so a "<script" inside one cannot pair with a real "</script" later. Returns { html, removed }. */
export function stripTags(html) {
	let removed = 0;
	let s = html.replace(PX_BLOCK, () => {
		removed++;
		return '';
	});
	let out = '';
	let pos = 0;
	const tokenRe = /<!--|<script(?=[\s>\/])/gi;
	const endRe = /<\/script(?=[\s>\/])/gi;
	let m;
	while ((m = tokenRe.exec(s))) {
		if (m[0] === '<!--') {
			const close = s.indexOf('-->', m.index + 4);
			tokenRe.lastIndex = close < 0 ? s.length : close + 3;
			continue;
		}
		const open = m.index;
		const gt = tagEnd(s, open + 7);
		if (gt < 0) break;
		endRe.lastIndex = gt + 1;
		const e = endRe.exec(s);
		const body = s.slice(gt + 1, e ? e.index : s.length);
		let after = s.length;
		if (e) {
			const eg = s.indexOf('>', e.index);
			after = eg < 0 ? s.length : eg + 1;
		}
		if (isTagScript(s.slice(open, gt + 1), body)) {
			out += s.slice(pos, open);
			pos = after;
			removed++;
		}
		tokenRe.lastIndex = after;
	}
	out += s.slice(pos);
	out = out.replace(/<noscript\b[^>]*>(?:(?!<\/noscript)[\s\S])*?facebook\.com\/tr(?:(?!<\/noscript)[\s\S])*?<\/noscript>/gi, () => {
		removed++;
		return '';
	});
	out = out.replace(/<link\b[^>]*(?:connect\.facebook\.net|googletagmanager\.com|google-analytics\.com|analytics\.ahrefs\.com|cloudflareinsights\.com|posthog\.com)[^>]*>/gi, () => {
		removed++;
		return '';
	});
	return { html: out, removed };
}

/* last line: whatever tag text survived stripping is made inert, so it cannot load or run */
export function neutralise(html) {
	return html
		.replace(/connect\.facebook\.net|facebook\.com\/tr|googletagmanager\.com|google-analytics\.com|analytics\.ahrefs\.com|cloudflareinsights\.com|posthog\.com|page-event-tracker/gi, 'removed.invalid')
		.replace(/\bfbq\s*\(/g, 'removedfbq(')
		.replace(/\bgtag\s*\(/g, 'removedgtag(')
		.replace(/\bposthog\.(init|capture)/g, 'removedposthog.$1')
		.replace(/tsMetaPixel/g, 'removedMetaPixel')
		.replace(/data-cf-beacon/gi, 'data-removed')
		.replace(/\/assets\/analytics\.js/gi, '/assets/removed.js');
}

export function cleanHtml(html) {
	return neutralise(stripTags(html).html);
}

const SAFE_PAGE =
	'<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1">' +
	'<meta name="robots" content="noindex"><title>Tropesmith</title></head><body style="font-family:system-ui,sans-serif;max-width:560px;margin:60px auto;padding:0 20px">' +
	'<h1>One moment</h1><p>This page could not be prepared just now. <a href="/">Back to the Tropesmith home page</a>, or reload in a minute.</p></body></html>';

function isHtmlType(ct) {
	return /^\s*(?:text\/html|application\/xhtml\+xml)\b/i.test(ct || '');
}

/* Backstop for what string matching cannot see (a loader whose address is built from pieces at run time): on a personal-query page the browser itself
   only runs scripts from this site and the three hosts the site really loads scripts from (checked over every page and template, 8 Dec: Stripe, jsDelivr and the
   coral-ticker worker). Google Tag Manager, Meta, Ahrefs, PostHog and the Cloudflare beacon are not on the list, so no measuring script can start from any of
   them, however it was written into the page. APPENDED, so an existing frame-ancestors policy stays. */
export const QUERY_CSP = "script-src 'self' 'unsafe-inline' https://js.stripe.com https://cdn.jsdelivr.net https://coral-ticker.plotprose-scraper.workers.dev";

function queryHeaders(src) {
	const h = new Headers(src);
	h.append('content-security-policy', QUERY_CSP);
	h.set('cache-control', 'private, no-store, no-transform');
	for (const k of ['content-length', 'content-encoding', 'content-md5', 'etag', 'last-modified', 'expires', 'cdn-cache-control', 'cloudflare-cdn-cache-control', 'surrogate-control']) h.delete(k);
	/* TS-1221REFERRER: the next page a visitor opens from here is told only the site name, never this address (its tags would pass it on as "came from"). */
	h.set('referrer-policy', 'strict-origin');
	h.set('x-ts-query-gate', 'on');
	return h;
}

export async function onRequest(context) {
	let personal = true; // fail closed
	try {
		personal = hasPersonalQuery(context.request.url);
	} catch (_e) {
		personal = true;
	}
	if (!personal) return consentGate(context); // the very object the next handler returned

	const method = context.request.method;
	/* a personal-query page is always fetched fresh: with no If-None-Match / If-Modified-Since the origin cannot answer 304 and let the browser reuse an
	   older copy that still carries tags. The consent gate gets this request, and its own next() gets it too. */
	let plain = context.request;
	try {
		if (plain.headers.get('if-none-match') || plain.headers.get('if-modified-since') || plain.headers.get('if-match') || plain.headers.get('if-unmodified-since') || plain.headers.get('if-range')) {
			const rh = new Headers(plain.headers);
			for (const k of ['if-none-match', 'if-modified-since', 'if-match', 'if-unmodified-since', 'if-range']) rh.delete(k);
			plain = new Request(plain, { headers: rh });
		}
	} catch (_e) {}
	const ctx2 = Object.assign(Object.create(Object.getPrototypeOf(context)), context, { request: plain, next: (r) => context.next(r || plain) });
	let res;
	try {
		res = await consentGate(ctx2);
	} catch (_e) {
		return new Response(method === 'HEAD' ? null : SAFE_PAGE, { status: 503, headers: queryHeaders({ 'content-type': 'text/html; charset=utf-8' }) });
	}
	if (!res) return res;
	try {
		const st = res.status;
		if (st === 304) return new Response(method === 'HEAD' ? null : SAFE_PAGE, { status: 200, headers: queryHeaders({ 'content-type': 'text/html; charset=utf-8' }) }); // cannot happen now; if it does, never let a stored copy stand
		if (st < 200 || st === 204 || st === 205 || (st >= 300 && st < 400)) return res;
		if (!isHtmlType(res.headers.get('content-type'))) return res;
		if (method === 'HEAD' || res.body === null) return new Response(null, { status: st, statusText: res.statusText, headers: queryHeaders(res.headers) });
		const text = await res.text();
		let out;
		try {
			out = cleanHtml(text);
		} catch (_e) {
			out = null;
		}
		if (out === null || TAG_HOST.test(out) || /\bfbq\s*\(|\bgtag\s*\(|tsMetaPixel|data-cf-beacon/i.test(out)) out = SAFE_PAGE;
		return new Response(out, { status: st, statusText: res.statusText, headers: queryHeaders(res.headers) });
	} catch (_e) {
		return new Response(method === 'HEAD' ? null : SAFE_PAGE, { status: res.status >= 200 && res.status < 600 ? res.status : 200, headers: queryHeaders(res.headers) });
	}
}
