/* TS-1209SQUARE (Gary 7 Dec: no border-radius anywhere; Marketing asks; Head order 13:30Z 8 Dec). Same shape as PP-1207CHSQUARE on coralhart.com
   (src/square.js): one style added at the end of <body> on every HTML answer, so it comes after every stylesheet. The two ids in :is() lift it above the
   pages' own !important rules. Photos whole: object-fit contain, never cropped. Applied OUTSIDE the query gate and the consent gate, so it sees their output
   and changes nothing but that one style. Left alone: redirects, partial answers, answers with no body (HEAD, 204, 304) and the consent gate's own
   "parser refused this page" answer. The rewrite runs to the end inside try/catch on a copy, so a parser failure sends the untouched answer. */
export const SQUARE_CSS = '<style id="ts-square">:is(*,#_sq#_sq),:is(*,#_sq#_sq)::before,:is(*,#_sq#_sq)::after{border-radius:0!important}img:is(*,#_sq#_sq){object-fit:contain!important}</style>';

export async function squareLayer(res) {
	if (!res || !res.body || (res.status >= 300 && res.status < 400) || res.status === 206 || res.headers.get('x-ts-consent-gate') === 'safe') return res;
	if (!/^\s*(?:text\/html|application\/xhtml\+xml)\b/i.test(res.headers.get('content-type') || '')) return res;
	try {
		const out = new HTMLRewriter().on('body', { element(el) { el.append(SQUARE_CSS, { html: true }); } }).transform(res.clone());
		return new Response(await out.arrayBuffer(), out);
	} catch (_e) {
		return res;
	}
}

export function withSquare(handler) {
	return async function (context) { return squareLayer(await handler(context)); };
}
