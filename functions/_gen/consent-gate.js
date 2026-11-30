/* TS-1201: UK/EEA consent gate. Ruling (Head, 30 Nov 2026): a visitor in the UK/EEA is not measured before "yes".
   Gates SCRIPTS AND STORAGE ONLY: the Ahrefs tag, the Cloudflare Web Analytics beacon and assets/page-event-tracker.js are taken
   out of the HTML a gated visitor is served. Nothing else about the page, the checkout, sign-in, the API proxy or SEO changes.
   Pure string logic (no HTMLRewriter) so node tests run this exact file. Used by functions/_middleware.js.

   gated = (request.cf.country in COUNTRIES, or ?cfc=XX in COUNTRIES; the switch can only ADD gating) AND cookie ts_consent is not "yes".
   Fail closed: an unknown country counts as gated, any error in this file leaves a gated visitor with a page that has no tracker.
   Non-gated and non-HTML responses are returned as the very object next() gave us.
   Never call context.passThroughOnException() here: on a throw it would serve the static page WITH the tags. */

export const COUNTRIES = 'AT BE BG HR CY CZ DK EE FI FR DE GR HU IE IT LV LT LU MT NL PL PT RO SK SI ES SE GB IS LI NO CH'.split(' ');
const GATED = new Set(COUNTRIES);

export const BANNER_SRC = '/assets/analytics.js?v=20261201';
export const CACHE_CONTROL = 'private, no-store, no-transform';

/* Every host or file name that measures. A page that still names one of these after stripping gets it neutralised (see neutralise). */
const MARKER = /analytics\.ahrefs\.com|cloudflareinsights\.com|page-event-tracker|data-cf-beacon/i;
const MARKER_ALL = /analytics\.ahrefs\.com|cloudflareinsights\.com|page-event-tracker|data-cf-beacon/gi;

/* ---------- who is gated ---------- */

/* Every ts_consent cookie in a Cookie header, in order. */
export function consentValues(cookieHeader) {
	const out = [];
	if (!cookieHeader) return out;
	for (const part of String(cookieHeader).split(';')) {
		const eq = part.indexOf('=');
		if (eq < 0) continue;
		if (part.slice(0, eq).trim() === 'ts_consent') out.push(part.slice(eq + 1).trim());
	}
	return out;
}

/* Consented only if there is at least one ts_consent cookie and every one of them is exactly "yes" (two cookies that disagree = no). */
export function hasConsent(cookieHeader) {
	const v = consentValues(cookieHeader);
	return v.length > 0 && v.every((x) => x === 'yes');
}

export function isGated(request) {
	const cf = request.cf;
	const country = cf && typeof cf.country === 'string' ? cf.country.trim().toUpperCase() : '';
	let geo = GATED.has(country);
	/* unknown position (no cf, empty, XX, T1 = Tor): treated as UK/EEA, because the cost of a wrong guess is one missed page view */
	if (!country || country === 'XX' || country === 'T1') geo = true;
	try {
		const cfc = new URL(request.url).searchParams.get('cfc');
		if (cfc && GATED.has(cfc.trim().toUpperCase())) geo = true; // may only ADD gating
	} catch (_e) {
		geo = true;
	}
	if (!geo) return false;
	return !hasConsent(request.headers.get('cookie'));
}

/* ---------- stripping ---------- */

function parseAttrs(s) {
	const attrs = {};
	const re = /([^\s"'<>\/=]+)(?:\s*=\s*(?:"([^"]*)"|'([^']*)'|([^\s"'=<>`]+)))?/g;
	let m;
	while ((m = re.exec(s))) {
		const k = m[1].toLowerCase();
		if (!(k in attrs)) attrs[k] = m[2] !== undefined ? m[2] : m[3] !== undefined ? m[3] : m[4] !== undefined ? m[4] : '';
	}
	return attrs;
}

/* End of a start tag that begins at `from` (just after "<script"): index of its ">" or -1. Quotes count only after "=". */
function tagEnd(html, from) {
	let i = from;
	const n = html.length;
	while (i < n) {
		const c = html[i];
		if (c === '>') return i;
		if (c === '=') {
			i++;
			while (i < n && /\s/.test(html[i])) i++;
			if (html[i] === '"' || html[i] === "'") {
				const close = html.indexOf(html[i], i + 1);
				if (close < 0) return -1;
				i = close + 1;
				continue;
			}
			continue;
		}
		i++;
	}
	return -1;
}

function isTrackerScript(attrs, body) {
	if ('data-cf-beacon' in attrs) return true;
	if (attrs.src !== undefined && MARKER.test(attrs.src)) return true;
	if (attrs.src === undefined && MARKER.test(body)) return true; // inline loader that names a tracker: removed, never run
	return false;
}

/* Remove every tracker <script> element and every <link> that points at a tracker host. Returns { html, removed }.
   Comments are copied through whole, so a "<script" inside one cannot pair with a real "</script" later. */
export function stripTrackers(html) {
	let out = '';
	let pos = 0;
	let removed = 0;
	const tokenRe = /<!--|<script(?=[\s>\/])/gi;
	const endRe = /<\/script(?=[\s>\/])/gi;
	let m;
	while ((m = tokenRe.exec(html))) {
		if (m[0] === '<!--') {
			const close = html.indexOf('-->', m.index + 4);
			tokenRe.lastIndex = close < 0 ? html.length : close + 3;
			continue;
		}
		const open = m.index;
		const gt = tagEnd(html, open + 7);
		if (gt < 0) break; // unterminated start tag: neutralise() deals with what is left
		const attrs = parseAttrs(html.slice(open + 7, gt));
		endRe.lastIndex = gt + 1;
		const e = endRe.exec(html);
		const body = html.slice(gt + 1, e ? e.index : html.length);
		let after = html.length;
		if (e) {
			const eg = html.indexOf('>', e.index);
			after = eg < 0 ? html.length : eg + 1;
		}
		if (isTrackerScript(attrs, body)) {
			out += html.slice(pos, open);
			pos = after;
			removed++;
		}
		tokenRe.lastIndex = after;
	}
	out += html.slice(pos);
	out = out.replace(/<link\b[^>]*(?:analytics\.ahrefs\.com|cloudflareinsights\.com)[^>]*>/gi, () => {
		removed++;
		return '';
	});
	return { html: out, removed };
}

/* Last line of defence: whatever markup survived stripping, no tracker host or file name is left in it. */
export function neutralise(html) {
	return html.replace(MARKER_ALL, (s) => (/data-cf-beacon/i.test(s) ? 'data-removed' : /page-event-tracker/i.test(s) ? 'removed-tracker' : 'removed.invalid'));
}

export function hasMarker(html) {
	return MARKER.test(html);
}

/* ---------- what is added ---------- */

/* Writes the ts_consent cookie from the choice the banner stores (localStorage ts_analytics_consent), and on a click of the banner's
   buttons (a delegated, capturing listener, so it also works with an older cached analytics.js). */
export const COOKIE_SCRIPT =
	'<script data-ts-consent-gate>(function(){try{var d=document,A=";max-age=31536000;path=/;secure;samesite=lax";' +
	'function w(v){d.cookie="ts_consent="+v+A}' +
	'function has(v){return(";"+d.cookie.replace(/\\s/g,"")).indexOf(";ts_consent="+v)>=0}' +
	'var s=null;try{s=localStorage.getItem("ts_analytics_consent")}catch(e){}' +
	'if(s==="granted"){if(!has("yes"))w("yes")}else if(s==="denied"){if(!has("no"))w("no")}' +
	'd.addEventListener("click",function(e){var t=e.target&&e.target.closest&&e.target.closest("#ts-consent-accept,#ts-consent-decline");' +
	'if(t)w(t.id==="ts-consent-accept"?"yes":"no")},true)}catch(e){}})()</script>';

export function addGateScripts(html, wantBanner) {
	const tags = (wantBanner ? '<script src="' + BANNER_SRC + '" defer></script>' : '') + COOKIE_SCRIPT;
	const at = html.search(/<\/head\s*>/i);
	if (at >= 0) return html.slice(0, at) + tags + html.slice(at);
	const body = html.search(/<\/body\s*>/i);
	if (body >= 0) return html.slice(0, body) + tags + html.slice(body);
	return html + tags;
}

/* A full page (has a head or body) that does not carry the banner script yet. An embed widget loaded INSIDE a frame on another site gets none
   (nothing is measured there: every tracker is stripped); opened as a page of its own it gets the banner like every page. */
export function needsBanner(html, pathname, dest) {
	if (/^\/embed(\/|$)/i.test(pathname) && /^(?:iframe|frame|embed|object)$/i.test(dest || '')) return false;
	if (!/<(?:head|body)[\s>]/i.test(html)) return false; // a fragment
	return !/<script\b[^>]*\bsrc\s*=\s*["']?[^"'\s>]*assets\/analytics\.js/i.test(html); // a real tag: the pixel snippet's comment also names the file
}

export function gateHtml(html, pathname, dest) {
	const s = stripTrackers(html);
	const wantBanner = needsBanner(s.html, pathname, dest);
	let out = neutralise(s.html);
	out = addGateScripts(out, wantBanner);
	return { html: out, removed: s.removed, banner: wantBanner };
}

/* Second try if gateHtml threw: coarse regex removal, then neutralise. */
export function crudeGate(html) {
	let out = html.replace(/<script\b[^>]*(?:analytics\.ahrefs\.com|cloudflareinsights\.com|page-event-tracker|data-cf-beacon)[^>]*>[\s\S]*?<\/script\s*>/gi, '');
	out = neutralise(out);
	return addGateScripts(out, false);
}

const SAFE_PAGE =
	'<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1">' +
	'<meta name="robots" content="noindex"><title>Tropesmith</title></head><body style="font-family:system-ui,sans-serif;max-width:560px;margin:60px auto;padding:0 20px">' +
	'<h1>One moment</h1><p>This page could not be prepared just now. <a href="/">Back to the Tropesmith home page</a>, or reload in a minute.</p></body></html>';

export function safePage() {
	return SAFE_PAGE;
}

function looksLikeHtml(s) {
	return /<(?:!doctype|html|head|body|title|div|p|h1|table|section|main|article|script|style|meta|a)\b/i.test(s);
}

/* ---------- headers ---------- */

export function gatedHeaders(src) {
	const h = new Headers(src);
	h.set('cache-control', CACHE_CONTROL);
	for (const k of ['content-length', 'content-encoding', 'content-md5', 'etag', 'last-modified', 'expires', 'cdn-cache-control', 'cloudflare-cdn-cache-control', 'surrogate-control']) h.delete(k);
	const vary = (h.get('vary') || '').split(',').map((x) => x.trim()).filter(Boolean);
	if (!vary.some((x) => x === '*' || x.toLowerCase() === 'cookie')) vary.push('Cookie');
	h.set('vary', vary.join(', '));
	h.set('x-ts-consent-gate', 'on');
	return h;
}

function isHtmlType(ct) {
	return /^\s*(?:text\/html|application\/xhtml\+xml)\b/i.test(ct || '');
}

function charsetOk(ct) {
	const m = /charset\s*=\s*"?([^";\s]+)/i.exec(ct || '');
	return !m || /^utf-?8$/i.test(m[1]);
}

/* ---------- the middleware ---------- */

function plainRequest(request) {
	/* a gated visitor always gets a fresh 200 body: a stored, tag-bearing copy in their browser cannot be revalidated into a 304 */
	if (request.method !== 'GET' && request.method !== 'HEAD') return request;
	if (!request.headers.get('if-none-match') && !request.headers.get('if-modified-since')) return request;
	const h = new Headers(request.headers);
	h.delete('if-none-match');
	h.delete('if-modified-since');
	return new Request(request, { headers: h });
}

async function fromAssets(context, request) {
	try {
		if (context.env && context.env.ASSETS && (request.method === 'GET' || request.method === 'HEAD')) return await context.env.ASSETS.fetch(request);
	} catch (_e) {}
	return null;
}

function safeResponse(status, method) {
	const h = new Headers({ 'content-type': 'text/html; charset=utf-8', 'cache-control': CACHE_CONTROL, vary: 'Cookie', 'x-ts-consent-gate': 'safe' });
	return new Response(method === 'HEAD' ? null : SAFE_PAGE, { status, headers: h });
}

export async function onRequest(context) {
	let gated = true; // fail closed
	try {
		gated = isGated(context.request);
	} catch (_e) {
		gated = true;
	}
	if (!gated) return context.next(); // the very object the next handler returned

	const request = context.request;
	const method = request.method;
	let pathname = '/';
	try {
		pathname = new URL(request.url).pathname;
	} catch (_e) {}

	let req = request;
	try {
		req = plainRequest(request);
	} catch (_e) {
		req = request;
	}

	let res = null;
	try {
		res = await context.next(req);
	} catch (_e) {
		res = await fromAssets(context, req);
	}
	if (!res) return safeResponse(503, method);

	try {
		const st = res.status;
		if (st < 200 || st === 204 || st === 205 || st === 304 || (st >= 300 && st < 400)) return res; // nothing is rendered from these
		const ct = res.headers.get('content-type');
		if (!isHtmlType(ct)) return res;
		if (method === 'HEAD' || res.body === null) return new Response(null, { status: st, statusText: res.statusText, headers: gatedHeaders(res.headers) });
		if (!charsetOk(ct)) return safeResponseLike(res);

		const text = await res.text(); // read once; everything below works on this string
		let out = null;
		try {
			out = gateHtml(text, pathname, request.headers.get('sec-fetch-dest')).html;
		} catch (_e) {
			try {
				out = crudeGate(text);
			} catch (_e2) {
				out = null;
			}
		}
		/* the input must look like HTML (a body the runtime left compressed would not) and no marker may survive */
		if (out === null || !looksLikeHtml(text) || hasMarker(out)) out = SAFE_PAGE;
		return new Response(out, { status: st, statusText: res.statusText, headers: gatedHeaders(res.headers) });
	} catch (_e) {
		return safeResponseLike(res);
	}
}

function safeResponseLike(res) {
	const h = gatedHeaders(res.headers);
	h.set('content-type', 'text/html; charset=utf-8');
	h.set('x-ts-consent-gate', 'safe');
	return new Response(SAFE_PAGE, { status: res.status >= 200 && res.status < 600 ? res.status : 200, headers: h });
}
