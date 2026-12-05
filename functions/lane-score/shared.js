/**
 * IN-0778 — /lane-score/<lane> served SAME-ORIGIN.
 *
 * Before: a _redirects 302 sent every visitor (and every link anyone shared) to
 * vsbytdonbuwrrlmwteaw.supabase.co. The free tool worked; the link magnet did not,
 * because the URL people ended up on — and linked to — was supabase.co, not us.
 *
 * Now: this Pages Function fetches the same Supabase edge function server-side and
 * answers under https://tropesmith.com/lane-score/<lane>. The shareable URL stays ours.
 *
 * Content negotiation is deliberate and load-bearing:
 *   Accept: text/html (browsers, Googlebot, ClaudeBot, GPTBot)  -> crawlable HTML page
 *   anything else (fetch(), curl, the TS-0540 self-heal probe)  -> the edge fn JSON, verbatim
 * so no existing JSON consumer breaks. ?format=json / ?format=html force either.
 *
 * The 18-24s cold start fixed in IN-0753 must not come back: every upstream response is
 * held in the Cloudflare edge cache for 15 minutes, so a cold Deno isolate is paid for by
 * one visitor per lane per quarter hour, not by every visitor.
 */
// TS-1205PIXEL: the Meta pixel block every static page carries (TS-1066; byte-identical, sha256 9e4efe65c6b3): fbevents.js only after the visitor accepts.
const TS_PX_TAG = "<!-- Meta Pixel Code -->\n<script>\n/* TS-1066: consent-gated. fbevents.js loads only after the visitor accepts cookies\n   (assets/analytics.js?v=20260925 grantConsent() calls window.tsMetaPixel()). */\nwindow.tsMetaPixel=function(){if(window.fbq)return;\n!function(f,b,e,v,n,t,s){if(f.fbq)return;n=f.fbq=function(){n.callMethod?n.callMethod.apply(n,arguments):n.queue.push(arguments)};if(!f._fbq)f._fbq=n;n.push=n;n.loaded=!0;n.version='2.0';n.queue=[];t=b.createElement(e);t.async=!0;t.src=v;s=b.getElementsByTagName(e)[0];s.parentNode.insertBefore(t,s)}(window,document,'script','https://connect.facebook.net/en_US/fbevents.js');\nfbq('init','1319927140123427');fbq('init','1834142944697507');fbq('track','PageView');};\n(function(){try{if(localStorage.getItem('ts_analytics_consent')==='granted')window.tsMetaPixel();}catch(e){}})();\n</script>\n<!-- End Meta Pixel Code -->";
// TS-POSTHOG-1124: the shared analytics tag (PostHog snippet v3, sha256 27b66d3857f4111c) as ONE plain string constant, printed unchanged right before </head>. Not edited by hand.
const TS_PH_TAG = "<script>window.CH_PH_CONSENT=function(){try{return localStorage.getItem('ts_analytics_consent')==='granted';}catch(e){return false;}};</script>\n<script>/* Coral Hart Group shared PostHog snippet v3 (24 Nov 2026, Studio Quality; Head RULINGS 1707). PAGE VIEWS ONLY.\n * Same public project key and loader as coralhart.com. No autocapture, no session recording, no surveys, no heatmaps, no feature flags, no identify/alias calls, person_profiles identified_only,\n * respects Do Not Track and Global Privacy Control. Every URL property sent has its query string and fragment removed (no token, email or key can leave the page in a URL).\n * It does NOT LOAD AT ALL on sign-in, HQ, study, account, checkout, cart, order, unsubscribe, token and intake pages (by path), nor on any URL whose query carries a token-like key or whose path holds a long token segment.\n * v3: persistence is 'memory' (no cookie, no localStorage, no id kept between pages). A site with a consent manager sets window.CH_PH_CONSENT=function(){return true/false} BEFORE this tag: nothing loads until it returns exactly true (if CH_PH_CONSENT exists but is not a function, that counts as NO consent),\n * events are sent one by one with no batching queue (so nothing queued can outlive a withdrawn consent); it is re-checked every 2 s for up to 3 minutes, and when the site dispatches window.dispatchEvent(new Event('ch-ph-consent-changed')), and events are dropped while it returns anything but true.\n * A site may add path prefixes BEFORE this tag: window.CH_PH_BLOCK=['/members','/portal']. Remove the tag to undo. Release/review notes: README.md. */\n(function(){\n  try{\n    var L=window.location,P=L.pathname||'/',Q=L.search||'',N=navigator;\n    if(N.doNotTrack==='1'||window.doNotTrack==='1'||N.msDoNotTrack==='1'||N.globalPrivacyControl===true)return;\n    if(/PY-UAT-E2E/i.test(N.userAgent||''))return;\n    var BLOCK=/^\\/(?:sign-?in|log-?in|log-?out|sign-?up|register|my-account|account|hq|study|checkout|cart|order|orders|unsub(?:scribe)?|pp-unsub|reset|recover|magic|token|auth|intake|class-choice|thank-you|invite|invites|invitation|share|shared|redeem|claim|verify|confirm|activate|accept|join|password|billing|invoice|receipt|payment|pay|download|view-order|portal-login)(?:[\\/?#.-]|$)/i;\n    if(BLOCK.test(P))return;\n    var X=window.CH_PH_BLOCK;if(X&&X.length){for(var i=0;i<X.length;i++){var x=String(X[i]).toLowerCase();if(x&&(P.toLowerCase()===x||P.toLowerCase().indexOf(x.replace(/\\/$/,'')+'/')===0))return;}}\n    if(/[?&](?:token|tok|t|key|k|e|email|mail|order|session_id|sid|code|auth|nonce|sig|hq|pyhq|ticket|invite|reset)=/i.test(Q))return;\n    if(/\\/[A-Za-z0-9]{24,}(?:[\\/?#]|$)/.test(P)||/\\/(?:pyhq|hq|tok|token|pp|inv)-[A-Za-z0-9]{10,}/i.test(P))return;\n    var PD=P;try{PD=decodeURIComponent(P);}catch(e){}\n    if(/@/.test(PD)||/%40/i.test(P))return;\n    if(/[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}/i.test(P))return;\n    var segs=P.split('/');for(var j=0;j<segs.length;j++){var g=segs[j];if(g.length>=10&&/^[A-Za-z0-9]+$/.test(g)&&/[0-9]/.test(g)&&/[A-Za-z]/.test(g)&&((g.replace(/[^0-9]/g,'').length/g.length>=0.2)||(/[A-Z]/.test(g)&&/[a-z]/.test(g))))return;if(g.length>=20&&/^[A-Za-z0-9_-]+$/.test(g)&&/[0-9]/.test(g)&&/[A-Za-z]/.test(g)&&((g.replace(/[^0-9]/g,'').length/g.length>=0.2)||(/[A-Z]/.test(g)&&/[a-z]/.test(g))))return;}\n    var POLL_MS=2000,POLL_MAX_MS=180000;\n    var gated=function(){return Object.prototype.hasOwnProperty.call(window,'CH_PH_CONSENT')||window.CH_PH_CONSENT!==undefined;};\n    var REF0=document.referrer||'$direct',PN0=L.pathname||'/',PATH0=L.protocol+'//'+L.host+PN0,U0={};\n    ['utm_source','utm_medium','utm_campaign','utm_content','utm_term'].forEach(function(k){var m=Q.match(new RegExp('[?&]'+k+'=([^&#]*)'));if(m){try{U0[k]=decodeURIComponent(m[1].replace(/\\+/g,' '));}catch(e){U0[k]=m[1];}}});\n    var ok=function(){if(!gated())return true;var c=window.CH_PH_CONSENT;if(typeof c!=='function')return false;try{return c()===true;}catch(e){return false;}};\n    var started=false;\n    var start=function(){if(started||!ok())return;started=true;\n    !function(t,e){var o,n,p,r;e.__SV||(window.posthog=e,e._i=[],e.init=function(i,s,a){function g(t,e){var o=e.split(\".\");2==o.length&&(t=t[o[0]],e=o[1]),t[e]=function(){t.push([e].concat(Array.prototype.slice.call(arguments,0)))}}(p=t.createElement(\"script\")).type=\"text/javascript\",p.crossOrigin=\"anonymous\",p.async=!0,p.src=s.api_host.replace(\".i.posthog.com\",\"-assets.i.posthog.com\")+\"/static/array.js\",(r=t.getElementsByTagName(\"script\")[0]).parentNode.insertBefore(p,r);var u=e;for(void 0!==a?u=e[a]=[]:a=\"posthog\",u.people=u.people||[],u.toString=function(t){var e=\"posthog\";return\"posthog\"!==a&&(e+=\".\"+a),t||(e+=\" (stub)\"),e},u.people.toString=function(){return u.toString(1)+\".people (stub)\"},o=\"init capture register register_once unregister opt_out_capturing has_opted_out_capturing opt_in_capturing reset isFeatureEnabled getFeatureFlag identify alias people.set set_config\".split(\" \"),n=0;n<o.length;n++)g(u,o[n]);e._i.push([i,s,a])},e.__SV=1)}(document,window.posthog||[]);\n    var strip=function(v){if(typeof v!=='string')return v;var a=v.search(/[?#]/);return a<0?v:v.slice(0,a);};\n    var origin=function(v){if(typeof v!=='string')return v;var m=v.match(/^([a-z][a-z0-9+.-]*:\\/\\/[^\\/?#]+)/i);return m?m[1]:v;};\n    var CLICKIDS=/^(?:\\$initial_|\\$session_entry_)?(?:gclid|gbraid|wbraid|fbclid|msclkid|ttclid|dclid|twclid|li_fat_id|igshid|mc_cid|mc_eid|_hsenc|_hsmi|ph_keyword)$/i;\n    var UTM=/^(?:\\$initial_|\\$session_entry_)?utm_/i;\n    var campaign=function(v){if(v&&typeof v==='object')return '[redacted]';if(typeof v!=='string')return v;var d=v;try{d=decodeURIComponent(v);}catch(e){}if(v.length>100||/@/.test(d)||/[A-Za-z0-9_-]{32,}/.test(d)||/^[0-9a-f-]{20,}$/i.test(d))return '[redacted]';return v;};\n    var EMAIL=/[A-Za-z0-9._%+\\-]+(?:@|%40)[A-Za-z0-9.\\-]+\\.[A-Za-z]{2,}/;\n    var clean=function(o,depth){if(!o||typeof o!=='object')return;if((depth||0)>6){for(var q in o)if(Object.prototype.hasOwnProperty.call(o,q))delete o[q];return;}for(var k in o){if(!Object.prototype.hasOwnProperty.call(o,k))continue;var v=o[k];if(CLICKIDS.test(k)||/^\\$?(?:page_)?title$/i.test(k)){delete o[k];continue;}if(UTM.test(k)){o[k]=campaign(v);continue;}if(v&&typeof v==='object'){clean(v,(depth||0)+1);continue;}if(typeof v==='string'&&k.indexOf('referring_domain')<0){if(/referrer/i.test(k))v=origin(v);else if(/url/i.test(k))v=strip(v);var dv=v;try{dv=decodeURIComponent(v);}catch(e){}if(EMAIL.test(v)||EMAIL.test(dv))v='[redacted]';o[k]=v;}}};\n    posthog.init(\"phc_o4czvFKYyo9fUA5SVBaux5MF2uGftiigq7kpos3XJdhZ\",{\n      api_host:\"https://us.i.posthog.com\",\n      person_profiles:\"identified_only\",\n      persistence:\"memory\",\n      request_batching:false,\n      autocapture:false,\n      capture_pageview:false,\n      capture_pageleave:true,\n      disable_session_recording:true,\n      disable_surveys:true,\n      capture_dead_clicks:false,\n      capture_heatmaps:false,\n      disable_web_experiments:true,\n      advanced_disable_decide:true,\n      advanced_disable_flags:true,\n      respect_dnt:true,\n      before_send:function(cr){if(!cr||!ok())return null;clean(cr,0);return cr;},\n      loaded:function(ph){ph.identify=function(){};ph.alias=function(){};ph.setPersonProperties=function(){};var p={$current_url:PATH0,$pathname:PN0,$referrer:REF0};for(var k in U0)p[k]=U0[k];ph.capture('$pageview',p);}\n    });\n  \n    };\n    start();\n    if(gated()){window.addEventListener('ch-ph-consent-changed',start);if(!started){var t0=Date.now(),iv=setInterval(function(){if(started||Date.now()-t0>=POLL_MAX_MS){clearInterval(iv);return;}start();if(started)clearInterval(iv);},POLL_MS);}}\n  }catch(e){}\n})();</script>\n";

const EDGE = 'https://vsbytdonbuwrrlmwteaw.supabase.co/functions/v1/lane-score';
const SITE = 'https://tropesmith.com';
/* IN-0781 / IN-0873: one organisation, one @id across the estate. The type and name
   travel WITH the @id so a crawler that will not resolve the cross-domain reference
   still sees a named Organization. */
const ORG = { '@id': 'https://coralhart.com/#organization', '@type': 'Organization', name: 'Coral Hart Group', url: 'https://coralhart.com/' };
const LANE_SCORE_DATASET_ID = SITE + '/lane-score/#dataset';
const REPORT = 'https://plotprose.com/classroom/2026-romance-demand-report.html';
const STATS = 'https://vsbytdonbuwrrlmwteaw.supabase.co/functions/v1/public-stats';

/* The lanes the opportunity engine actually covers. `market` is true where a
   /market/<slug>/ page exists to link on to (checked 2026-08-21). */
const LANES = {
	'thriller.mystery_suspense_crime': ['Mystery, Thriller, Suspense & Crime', 1],
	'romance.romcom': ['Romantic Comedy', 1],
	'romance.contemporary': ['Contemporary Romance', 1],
	'fantasy.urban': ['Urban Fantasy', 1],
	'romance.paranormal': ['Paranormal Romance', 1],
	'thriller.psychological_domestic': ['Psychological & Domestic Thrillers', 1],
	'romance.suspense': ['Romantic Suspense', 1],
	'romance.historical': ['Historical Romance', 1],
	'romance.historical.regency': ['Regency Romance', 1],
	'romance.romantasy.romantic_fantasy': ['Romantic Fantasy', 1],
	'romance.contemporary.small_town': ['Small Town Romance', 1],
	'mystery.cozy': ['Cozy Mystery', 1],
	'romance.clean_wholesome': ['Clean & Wholesome Romance', 1],
	'romance.scifi': ['Sci-Fi Romance', 1],
	'romance.lgbtq.mm': ['M/M Romance', 1],
	'romance.romantasy': ['Romantasy', 1],
	'romance.contemporary.billionaire': ['Billionaire Romance', 1],
	'romance.dark.mafia': ['Mafia Romance', 1],
	'romance.contemporary.sports': ['Sports Romance', 1],
	'romance.contemporary.second_chance': ['Second Chance Romance', 1],
	'romance.dark': ['Dark Romance', 1],
	'fantasy.epic': ['Epic Fantasy', 1],
	'romance.contemporary.workplace': ['Workplace Romance', 1],
	'romance.contemporary.later_in_life': ['Later in Life Romance', 1],
	'romance.paranormal.demons_devils': ['Demons & Devils Romance', 1],
	'romance.historical.scottish': ['Scottish Historical Romance', 1],
	'historical_fiction.twentieth_century': ['20th Century Historical Fiction', 1],
	'romance.lgbtq.sapphic': ['Sapphic Romance', 1],
	'romance.contemporary.polyamory': ['Why Choose / Polyamory Romance', 1],
	'scifi.fantasy_combined': ['Science Fiction & Fantasy', 1],
	'romance.cozy_fantasy': ['Cozy Fantasy', 1],
	'thriller.domestic': ['Domestic Thrillers', 1],
	'romance.contemporary.fake_dating': ['Fake Dating Romance', 1],
	'mystery.cozy.paranormal': ['Paranormal Cozy Mystery', 1],
	'romance.adaptation': ['Romance Adaptations', 1],
	'romance.lgbtq': ['Queer / LGBTQ+ Romance', 1],
	'horror.general': ['Horror', 1],
	'romance.paranormal.womens_fiction': ["Paranormal Women's Fiction", 1],
	'thriller.historical': ['Historical Thrillers', 1],
	'romance.contemporary.sports.hockey': ['Hockey Romance', 0],
	'romance.contemporary.single_parent': ['Single Parent Romance', 0],
	'romance.enemies_to_lovers': ['Enemies to Lovers Romance', 0],
	'romance.domestic_discipline': ['Domestic Discipline', 0]
};

const ALIAS = (function () {
	const m = {};
	for (const id of Object.keys(LANES)) m[id.replace(/[._]/g, '-')] = id;
	return m;
})();

function marketSlug(id) {
	return id.replace(/[._]/g, '-');
}

/* TS-1095: the greenlight engine's reason text carries a shelf-gap claim and a momentum claim that the counts do not support. Drop those sentences, keep the rest. */
function cleanReason(r) {
	return String(r == null ? '' : r)
		.split(/(?<=[.)])\s+/)
		.filter((s) => !/un[m]et|\bsurg(?:e|es|ing)\b|\bris[i]ng\b|trend[i]ng|right[ ]now|moment[u]m/i.test(s))
		.join(' ')
		.trim();
}

function esc(s) {
	return String(s == null ? '' : s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
}

export function ordinal(n) {
	const v = Math.round(Number(n));
	if (!Number.isFinite(v)) return String(n);
	const a = Math.abs(v);
	if (a % 100 >= 11 && a % 100 <= 13) return v + 'th';
	const last = a % 10;
	return v + (last === 1 ? 'st' : last === 2 ? 'nd' : last === 3 ? 'rd' : 'th');
}

export function lengthTrendRow(direction) {
	const d = String(direction == null ? '' : direction).trim();
	if (!d || /^(unknown|null|undefined|n\/a|none)$/i.test(d)) return null;
	return ['Length, by year', d];
}

function num(n) {
	if (n == null || isNaN(n)) return null;
	return Number(n).toLocaleString('en-US');
}

function usd(n) {
	if (n == null || isNaN(n)) return null;
	return '$' + Number(n).toLocaleString('en-US', { maximumFractionDigits: Number(n) < 100 ? 2 : 0 });
}

async function cachedJson(url, key, ttl, keepTtl) {
	const cache = caches.default;
	const ck = new Request(SITE + '/__cache/' + key, { method: 'GET' });
	const hit = await cache.match(ck);
	if (hit) {
		try {
			const t = await hit.clone().text();
			return { data: JSON.parse(t), raw: t, cached: true };
		} catch (_e) {}
	}
	let r;
	try {
		r = await fetch(url, {
			headers: { accept: 'application/json' },
			signal: AbortSignal.timeout(20000),
			/* cacheEverything is the reliable subrequest cache; caches.default below is a
			   second layer. Without this a cold Supabase isolate (~20s) is paid on every
			   miss, which is the IN-0753 regression we must not reintroduce. */
			cf: { cacheTtl: ttl, cacheEverything: true }
		});
	} catch (e) {
		return { data: null, error: String(e && e.message ? e.message : e) };
	}
	const text = await r.text();
	let data = null;
	try {
		data = JSON.parse(text);
	} catch (_e) {}
	if (r.ok && data) {
		/* Lane data refreshes daily, so a COMPLETE answer is kept keepTtl; a partial one (a block missed its
		   4 s deadline upstream) keeps the short ttl so it is not pinned for hours. */
		const whole = keepTtl && data.ok === true && data.opportunity && data.greenlight && data.heat && data.length;
		const store = new Response(text, { headers: { 'content-type': 'application/json', 'cache-control': 'public, max-age=' + (whole ? keepTtl : ttl) } });
		try {
			await cache.put(ck, store);
		} catch (_e) {}
	}
	return { data, status: r.status, raw: text };
}

function jsonResponse(body, status) {
	return new Response(typeof body === 'string' ? body : JSON.stringify(body), {
		status: status || 200,
		headers: {
			'content-type': 'application/json; charset=utf-8',
			'cache-control': 'public, max-age=300, s-maxage=900, stale-while-revalidate=3600',
			'access-control-allow-origin': '*',
			'x-lane-score-origin': 'tropesmith-pages-function'
		}
	});
}

/* ---------- shared chrome ---------------------------------------------------- */

const CSS = `*{box-sizing:border-box}body{margin:0;background:#FFF9F3;color:#10122F;font-family:Inter,-apple-system,BlinkMacSystemFont,"Segoe UI",sans-serif;line-height:1.7}
a{color:#6D28D9}
.topnav{background:#FFFDF7;border-bottom:1px solid #E6DCCB;padding:14px 0}
.topnav .in{max-width:900px;margin:0 auto;padding:0 22px;display:flex;align-items:center;justify-content:space-between;flex-wrap:wrap;gap:10px}
.topnav img{height:34px;width:auto}
.topnav nav a{color:#1B1633;text-decoration:none;font-size:14px;font-weight:600;margin-left:18px}
.topnav .cta{background:linear-gradient(135deg,#8B5CF6,#FF6B7A);color:#fff;padding:9px 16px;border-radius:999px}
.wrap{max-width:820px;margin:0 auto;padding:36px 22px 30px}
.eyebrow{font-size:11px;letter-spacing:.15em;text-transform:uppercase;color:#8B5CF6;font-weight:700}
h1{font-family:Fraunces,Georgia,serif;font-size:34px;line-height:1.14;margin:8px 0 10px}
h2{font-family:Fraunces,Georgia,serif;font-size:23px;margin:34px 0 8px}
h3{font-size:15px;margin:22px 0 6px}
.lede{color:#5b4a59;font-size:17px;margin:0 0 22px}
.grid{display:grid;grid-template-columns:repeat(auto-fit,minmax(210px,1fr));gap:12px;margin:18px 0}
.cell{background:#FFFEFB;border:1px solid rgba(16,18,47,.1);border-radius:14px;padding:15px 17px}
.cell .t{font-size:11px;text-transform:uppercase;letter-spacing:.07em;color:#a39395;font-weight:800}
.cell .b{display:block;font-family:Fraunces,Georgia,serif;font-size:26px;line-height:1.2;margin:4px 0 2px}
.cell .s{font-size:13px;color:#5b4a59}
table{width:100%;border-collapse:collapse;margin:10px 0 4px;font-size:14.5px}
th,td{text-align:left;padding:8px 10px;border-bottom:1px solid rgba(16,18,47,.09)}
th{font-size:11px;text-transform:uppercase;letter-spacing:.06em;color:#a39395}
.note{background:#FFFEFB;border:1px solid rgba(16,18,47,.1);border-radius:14px;padding:16px 18px;font-size:14.5px;color:#3a3450}
.cta-row{margin:26px 0 6px}
.btn{display:inline-block;background:linear-gradient(135deg,#8B5CF6,#FF6B7A);color:#fff;font-weight:700;text-decoration:none;border-radius:999px;padding:13px 22px}
.lanes{columns:2;column-gap:26px;font-size:14.5px;padding:0;list-style:none;margin:10px 0}
.lanes li{break-inside:avoid;padding:3px 0}
pre.embed{background:#141636;color:#e8e5ff;border-radius:12px;padding:14px 16px;font-size:12.5px;overflow-x:auto;white-space:pre-wrap;word-break:break-all;font-family:ui-monospace,Menlo,Consolas,monospace}
.foot{max-width:820px;margin:0 auto;padding:0 22px 60px;color:#a39395;font-size:13px}
.foot a{color:#6D28D9;text-decoration:none}
@media(max-width:640px){.lanes{columns:1}h1{font-size:27px}}`;

function head(title, desc, canonical, ld) {
	return `<!doctype html><html lang="en"><head><meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>${esc(title)}</title>
<meta name="description" content="${esc(desc)}">
<link rel="canonical" href="${esc(canonical)}">
<meta property="og:title" content="${esc(title)}"><meta property="og:description" content="${esc(desc)}">
<meta property="og:type" content="website"><meta property="og:url" content="${esc(canonical)}">
<meta property="og:site_name" content="Tropesmith">
<meta property="og:image" content="https://r2-media-server.plotprose-scraper.workers.dev/tropesmith-assets/logo-og-image.png">
<meta name="twitter:card" content="summary_large_image">
<link rel="icon" type="image/png" href="https://r2-media-server.plotprose-scraper.workers.dev/tropesmith-assets/logo-icon-512.png">
<link rel="preconnect" href="https://fonts.googleapis.com"><link href="https://fonts.googleapis.com/css2?family=Fraunces:wght@600;700&family=Inter:wght@400;600;700&display=swap" rel="stylesheet">
${ld.map((o) => '<script type="application/ld+json">' + JSON.stringify(o) + '</script>').join('\n')}
<style>${CSS}</style>${TS_PX_TAG}${TS_PH_TAG}</head><body>
<div class="topnav"><div class="in">
<a href="/"><img src="https://r2-media-server.plotprose-scraper.workers.dev/tropesmith-assets/logo-header.png" alt="Tropesmith"></a>
<nav><a href="/free-tools/">Tools</a><a href="/trending/">Trope check</a><a href="/reader-demand/">Demand Signals</a><a href="/pricing/">Pricing</a><a class="cta" href="/intake/">Build my Map &rarr;</a></nav>
</div></div>`;
}

function foot() {
	return `<div class="foot">Scores are produced by the Tropesmith demand engine and move as the market moves. Published by Coral Hart Group.</div><style>footer.chgf{--ink:#231B20;--mute:#6E6268;--rule:#E5DACD;--bg:#F8F3EC;--band:#F1E9DE;container-type:inline-size;container-name:chgf;display:block;margin:0;padding:0;background:var(--bg);color:var(--ink);border:0;border-top:3px solid var(--acc);font:15px/1.5 -apple-system,BlinkMacSystemFont,"Segoe UI",Roboto,Helvetica,Arial,sans-serif;text-align:left;letter-spacing:normal;text-transform:none}
footer.chgf::before,footer.chgf::after{content:none!important;display:none!important}
footer.chgf *{box-sizing:border-box}
footer.chgf p,footer.chgf li,footer.chgf a,footer.chgf span,footer.chgf nav,footer.chgf div{letter-spacing:normal;word-spacing:normal}
footer.chgf a{color:inherit;text-decoration:none;font-weight:inherit;border:0;background:none}
footer.chgf a:hover,footer.chgf a:focus-visible{color:var(--acc);text-decoration:underline;text-underline-offset:3px}
footer.chgf .chgf-in{max-width:1200px;margin:0 auto;padding-left:32px;padding-right:32px}
footer.chgf .chgf-top{display:grid;grid-template-columns:minmax(240px,1.35fr) 3fr;gap:40px;padding-top:44px;padding-bottom:36px}
footer.chgf .chgf-logo{display:inline-flex;line-height:0}
footer.chgf .chgf-logo img{width:auto;max-width:100%;display:block}
footer.chgf .chgf-blurb{margin:14px 0 16px;padding:0;color:var(--mute);font-size:14px;line-height:1.5;max-width:36ch}
footer.chgf .chgf-sub{margin:0 0 16px;max-width:340px}
footer.chgf .chgf-sub-k{margin:0 0 6px;font-size:12px;font-weight:700;letter-spacing:.08em;text-transform:uppercase;color:var(--ink)}
footer.chgf .chgf-sub form{display:flex;flex-direction:row;flex-wrap:wrap;align-items:stretch;gap:6px;margin:0;padding:0;background:none;border:0;max-width:none}
footer.chgf .chgf-sub input[type=email]{flex:1 1 160px;min-width:0;min-height:0;max-height:none;height:40px;margin:0;border:1px solid var(--rule);background:#fff;border-radius:8px;padding:0 11px;font:14px/1 inherit;font-family:inherit;color:var(--ink);box-shadow:none}
footer.chgf .chgf-sub button{flex:none;min-height:0;max-width:none;height:40px;margin:0;border:0;border-radius:8px;background:var(--acc);color:#fff;font-family:inherit;font-size:13.5px;font-weight:600;letter-spacing:normal;text-transform:none;padding:0 16px;cursor:pointer;white-space:nowrap;box-shadow:none;width:auto}
footer.chgf .chgf-sub [role=status],footer.chgf .chgf-sub .pp-note{flex:1 1 100%;margin:4px 0 0;font-size:13px;color:var(--mute)}
footer.chgf .chgf-sub [data-pp-state=ok]{color:#0A7A54}
footer.chgf .chgf-sub [data-pp-state=err]{color:#B8384F}
footer.chgf .chgf-soc{display:flex;gap:8px;margin:0;padding:0}
footer.chgf .chgf-soc a{width:34px;height:34px;border-radius:50%;border:1px solid var(--rule);display:inline-flex;align-items:center;justify-content:center;background:#fff}
footer.chgf .chgf-soc svg{width:16px;height:16px;fill:var(--ink);display:block}
footer.chgf .chgf-soc a:hover svg,footer.chgf .chgf-soc a:focus-visible svg{fill:var(--acc)}
footer.chgf .chgf-cols{display:grid;grid-template-columns:repeat(var(--n),minmax(0,1fr));gap:28px;margin:0;padding:0}
footer.chgf .chgf-col h4{margin:2px 0 12px;padding:0;font-family:inherit;font-size:11.5px;line-height:1.3;font-weight:700;letter-spacing:.12em;text-transform:uppercase;color:var(--acc);border:0;background:none}
footer.chgf ul{list-style:none;margin:0;padding:0}
footer.chgf li{margin:0;padding:0;list-style:none;background:none}
footer.chgf li::before,footer.chgf li::after{content:none;display:none}
footer.chgf .chgf-col li{margin:0 0 8px;font-size:14.5px;line-height:1.35}
footer.chgf .chgf-group{background:var(--band);border-top:1px solid var(--rule)}
footer.chgf .chgf-group .chgf-in{padding-top:16px;padding-bottom:16px}
footer.chgf .chgf-gk{display:flex;align-items:center;justify-content:center;gap:12px;margin:0 auto;width:max-content;max-width:100%}
footer.chgf .chgf-gk small{font-size:11px;font-weight:700;letter-spacing:.14em;text-transform:uppercase;color:var(--mute)}
footer.chgf .chgf-gk img{height:34px;width:auto;display:block}
footer.chgf .chgf-legal{background:var(--band)}
footer.chgf .chgf-legal .chgf-in{display:flex;justify-content:space-between;gap:10px 24px;flex-wrap:wrap;padding-top:12px;padding-bottom:18px;border-top:1px solid var(--rule);font-size:13px;color:var(--mute)}
footer.chgf .chgf-ll{display:flex;gap:18px;flex-wrap:wrap;margin:0;padding:0;background:none;border:0}
footer.chgf.chgf-compact{background:var(--band)}
footer.chgf.chgf-compact .chgf-legal .chgf-in{border-top:0;padding-top:16px;padding-bottom:16px;align-items:center}
footer.chgf .chgf-cm{display:inline-flex;align-items:center;gap:10px}
footer.chgf .chgf-cm img{height:22px;width:auto;display:block}
footer.chgf .chgf-note{margin:0 0 6px;font-size:12.5px;color:var(--mute);max-width:none}
@container chgf (max-width:760px){
footer.chgf .chgf-in{padding-left:18px;padding-right:18px}
footer.chgf .chgf-top{grid-template-columns:1fr;gap:28px;padding-top:32px;padding-bottom:24px}
footer.chgf .chgf-cols{grid-template-columns:repeat(2,minmax(0,1fr));gap:22px 18px}
footer.chgf .chgf-legal .chgf-in{flex-direction:column}
}footer.chgf .chgf-grp{background:var(--band);border-top:1px solid var(--rule)}footer.chgf .chgf-grp .chgf-in{padding-top:8px;padding-bottom:8px}footer.chgf .chgf-gn{display:flex;flex-wrap:wrap;align-items:center;justify-content:center;gap:0 18px}footer.chgf .chgf-gt{font-size:11px;font-weight:700;letter-spacing:.14em;text-transform:uppercase;color:var(--mute)}footer.chgf .chgf-gn ul{display:flex;flex-wrap:wrap;align-items:center;justify-content:center;gap:0 2px;margin:0;padding:0}footer.chgf .chgf-gn li{margin:0;padding:0}footer.chgf .chgf-gn a{display:inline-flex;align-items:center;min-height:44px;padding:0 9px;font-size:13.5px;font-weight:600;color:var(--ink)}footer.chgf .chgf-gn a[aria-current]{color:var(--acc)}@container chgf (max-width:760px){footer.chgf .chgf-gt{flex:1 0 100%;text-align:center;padding-top:6px}}</style><footer class="chgf" style="--acc:#B0305F"><div class="chgf-in chgf-top"><div class="chgf-brand"><a class="chgf-logo" href="/"><img src="https://coralhart.com/cdn/coral-group/tropesmith.png" alt="TropeSmith" style="height:56px" height="56"></a><p class="chgf-blurb">Market intelligence for romance authors. We read the readers so you can write the book.</p><div class="chgf-soc"><a href="https://www.facebook.com/1127938723743976" target="_blank" rel="noopener" aria-label="TropeSmith on Facebook"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M22 12a10 10 0 1 0-11.56 9.88v-6.99H7.9V12h2.54V9.8c0-2.5 1.49-3.89 3.78-3.89 1.09 0 2.24.2 2.24.2v2.46H15.2c-1.24 0-1.63.77-1.63 1.56V12h2.78l-.44 2.89h-2.34v6.99A10 10 0 0 0 22 12z"/></svg></a><a href="https://www.instagram.com/tropesmith/" target="_blank" rel="noopener" aria-label="TropeSmith on Instagram"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 2.2c3.2 0 3.58 0 4.85.07 3.25.15 4.77 1.69 4.92 4.92.06 1.27.07 1.65.07 4.85s0 3.58-.07 4.85c-.15 3.23-1.66 4.77-4.92 4.92-1.27.06-1.64.07-4.85.07s-3.58 0-4.85-.07c-3.26-.15-4.77-1.7-4.92-4.92C2.17 15.58 2.16 15.2 2.16 12s0-3.58.07-4.85C2.38 3.92 3.9 2.38 7.15 2.23 8.42 2.17 8.8 2.16 12 2.16zm0 4.86a4.94 4.94 0 1 0 0 9.88 4.94 4.94 0 0 0 0-9.88zm0 8.15a3.21 3.21 0 1 1 0-6.42 3.21 3.21 0 0 1 0 6.42zm5.13-9.5a1.15 1.15 0 1 0 0 2.3 1.15 1.15 0 0 0 0-2.3z"/></svg></a></div></div><div class="chgf-cols" role="navigation" style="--n:4" aria-label="TropeSmith footer"><div class="chgf-col"><h4>Product</h4><ul><li><a href="/how-it-works/">How it works</a></li><li><a href="/sample/">Sample Maps</a></li><li><a href="/pricing/">Pricing</a></li><li><a href="/intake/">Build my Map</a></li></ul></div><div class="chgf-col"><h4>Tools</h4><ul><li><a href="/lane-score/">Lane Score</a></li><li><a href="/trope-demand/">Trope Demand</a></li><li><a href="/trope-pairs/">Trope Pairs</a></li><li><a href="/trend-radar/">Trend Radar</a></li><li><a href="/finder/">Opportunity Finder</a></li><li><a href="/trope-research-tool/">Trope research tool</a></li><li><a href="/free-tools/">All twelve</a></li></ul></div><div class="chgf-col"><h4>Read</h4><ul><li><a href="/romance-tropes/">Romance tropes</a></li><li><a href="/booktok-books/">BookTok books</a></li><li><a href="/market/">Market snapshots</a></li><li><a href="/blog/">Blog</a></li><li><a href="/tropesmith-review/">TropeSmith review</a></li></ul></div><div class="chgf-col"><h4>Company</h4><ul><li><!--email_off--><a href="mailto:support@tropesmith.com">Contact</a><!--/email_off--></li><li><a href="/privacy/">Privacy</a></li><li><a href="/terms/">Terms</a></li></ul></div></div></div><div class="chgf-grp"><div class="chgf-in"><nav class="chgf-gn" aria-label="The Coral Hart Group"><span class="chgf-gt">The Coral Hart Group</span><ul><li><a href="https://coralhart.com/" target="_blank" rel="noopener">Coral Hart</a></li><li><a href="https://plotprose.com/" target="_blank" rel="noopener">PlotProse</a></li><li><a href="https://perfectyearhq.com/" target="_blank" rel="noopener">Perfect Year</a></li><li><a href="https://tropesmith.com/" aria-current="page">TropeSmith</a></li><li><a href="https://bookadpack.com/" target="_blank" rel="noopener">BookAdPack</a></li><li><a href="https://authorsstarport.com/" target="_blank" rel="noopener">Authors Starport</a></li><li><a href="https://coralwire.ai/" target="_blank" rel="noopener">Coral Wire</a></li><li><a href="https://authorythm.ai/" target="_blank" rel="noopener">Authorythm</a></li></ul></nav></div></div><div class="chgf-legal"><div class="chgf-in"><div><span>&copy; 2026 TropeSmith &middot; a Coral Hart Group company</span></div><div class="chgf-ll" role="navigation" aria-label="Legal"><a href="/privacy/">Privacy</a><a href="/terms/">Terms</a></div></div></div></footer><script src="/chg-deals-promo.js" defer data-site="tropesmith" data-popup="on" data-nav="header.desk-header nav.desk-nav, .topnav nav" data-push="#desk-header" data-no-popup="(checkout|[/]cart|[/]basket|[/]pay(ment)?s?(?![a-z0-9_])|order|login|log-in|sign-?in|account|[/]hq(?![a-z0-9_])|[/]app(?![a-z0-9_])|classroom|[/]tools?(?![a-z0-9_])|dashboard|[/]studio(?![a-z0-9_])|^[/](pricing|find-your-lane|intake)(?![a-z0-9_-]))"></script></body></html>`;
}

/* SEO plan 2026-10-16: lanes whose trope has its own page link up to it (the lane-score pages were orphans of the trope pages). */
const TROPE_PAGE = {
	'romance.enemies_to_lovers': ['/enemies-to-lovers-trope/', 'Enemies to lovers trope'],
	'romance.contemporary.fake_dating': ['/fake-dating-trope/', 'Fake dating trope'],
	'romance.contemporary.second_chance': ['/second-chance-romance/', 'Second chance romance'],
	'romance.dark': ['/dark-romance-tropes/', 'Dark romance tropes'],
	'romance.paranormal': ['/paranormal-romance/', 'Paranormal romance'],
	'romance.historical': ['/historical-romance-tropes/', 'Historical romance tropes'],
	'romance.romantasy': ['/romantasy/', 'Romantasy tropes'],
	'romance.contemporary.small_town': ['/small-town-romance/', 'Small town romance']
};

function tropeLink(lane) {
	const p = TROPE_PAGE[lane];
	return p ? `<li><a href="${p[0]}">${p[1]}</a> &mdash; what readers want from this trope, with its share of demand signals.</li>` : '';
}

function tieBack(extra) {
	return `<h2>Keep going</h2>
<ul>
${extra || ''}
<li><a href="/romance-tropes/">Romance tropes list</a> &mdash; every romance trope, ranked by demand signals, each with its own page.</li>
<li><a href="/free-tools/">Every Tropesmith tool</a> &mdash; trope opportunity check, demand signals, category &amp; rank checker, lane scores, sample maps.</li>
<li><a href="${REPORT}">The 2026 Romance Demand Report</a> &mdash; the full year&rsquo;s read on which tropes romance readers named, from the same engine.</li>
<li><a href="/trending/">Romance Trope Opportunity Check</a> &mdash; the tropes with the most demand signals in this lane's latest trend-table month.</li>
<li><a href="/reader-demand/">Demand signals by subgenre</a> &mdash; which tropes readers actually name.</li>
<li><a href="/trope-demand/">Trope Demand Checker</a> &mdash; pick a genre and a trope, see the counted conversation volume.</li>
</ul>`;
}

function embedBlock(lane) {
	const snip = `<div id="tropesmith-live-board"></div>\n<script src="${SITE}/embed/live-board.js?lane=${encodeURIComponent(lane)}" async></script>`;
	return `<h2>Embed this on your site</h2>
<p class="note">Use it on any site, newsletter template or author blog. The widget renders live from the Tropesmith engine and must keep its visible &ldquo;Data: Tropesmith&rdquo; credit link &mdash; that attribution link back to tropesmith.com is the licence.</p>
<pre class="embed">${esc(snip)}</pre>
<p style="font-size:14px">Prefer an iframe? <code>&lt;iframe src="${esc(SITE + '/embed/live-board?lane=' + encodeURIComponent(lane))}" width="100%" height="320" style="border:0" loading="lazy" title="Tropesmith live lane board"&gt;&lt;/iframe&gt;</code></p>`;
}


/* TS-0578 — the collection every per-lane score belongs to. Published in full on the
   /lane-score/ index AND carried inline by each lane page's isPartOf, because a Dataset
   node that is only a name + a url is a Dataset with no description and no creator as
   far as Google is concerned — which is exactly the alert this fixes. Every clause below
   is a restatement of what the pages already publish, not a new claim. */
function laneScoreCollectionDataset() {
	/* Every lane in LANES is published at /lane-score/<lane>. LANES[k][1] is a different
	   fact - whether a /market/<slug>/ page exists to link on to - so it is the wrong number
	   to describe the dataset with. And "published" is not "scored": the opportunity engine
	   ranks across more lanes than the site publishes pages for (the lane pages themselves
	   print "rank N of 44"), so this figure describes what this dataset holds, not what the
	   engine covers. */
	const published = Object.keys(LANES).length;
	return {
		'@type': 'Dataset',
		'@id': LANE_SCORE_DATASET_ID,
		name: 'Tropesmith lane scores',
		description:
			'Lane score and market economics for each of the ' + published +
			' fiction subgenre lanes Tropesmith publishes a lane score for: opportunity score and rank across every scored lane, greenlight band with confidence, typical list price, Kindle Unlimited share, demand signals counted over the trailing 30 days, the reader heat-expectation mix and the length and series shape that sell in the lane. Every figure is counted from the Tropesmith corpus — Goodreads reviews and shelf signals, parsed demand signals, BookTok video metadata and Amazon category economics — and is restated when the corpus is recounted.',
		url: SITE + '/lane-score/',
		isAccessibleForFree: true,
		inLanguage: 'en',
		license: 'https://tropesmith.com/terms/',
		creator: ORG,
		publisher: ORG,
		keywords: ['lane score', 'subgenre opportunity', 'demand signals', 'Kindle Unlimited', 'book market data'],
		measurementTechnique:
			'Counted from the Tropesmith corpus: Goodreads reviews and shelf signals, parsed demand signals, BookTok video metadata and Amazon category economics, aggregated per subgenre lane. Counted rows, except revenue, which is modelled from sales rank.',
		/* No hasPart[]: listing each lane as a bare {'@type':'Dataset', name, url} would mint
		   one more Dataset node per lane with no description and no creator - the very defect this
		   fixes. The index page's ItemList already enumerates every lane. */
		variableMeasured: [
			{ '@type': 'PropertyValue', name: 'Subgenre lanes published', value: published, unitText: 'lanes', description: 'Fiction subgenre lanes with a published lane-score page' }
		]
	};
}

/* ---------- index page ------------------------------------------------------- */

function indexPage(stats) {
	const covered = Object.keys(LANES).filter((k) => LANES[k][1]);
	const canonical = SITE + '/lane-score/';
	const items = covered.map((id, i) => ({
		'@type': 'ListItem',
		position: i + 1,
		name: LANES[id][0] + ' lane score',
		url: SITE + '/lane-score/' + id
	}));
	const ld = [
		{
			'@context': 'https://schema.org',
			'@type': 'WebApplication',
			name: 'Tropesmith Lane Score',
			applicationCategory: 'BusinessApplication',
			operatingSystem: 'Any (web)',
			url: canonical,
			isAccessibleForFree: true,
			offers: { '@type': 'Offer', price: '0', priceCurrency: 'USD' },
			featureList: [
				'Opportunity score and rank for a subgenre lane',
				'Greenlight band with confidence',
				'Lane economics: typical price, Kindle Unlimited share, demand signals logged in 30 days',
				'Reader heat-level expectation mix',
				'Length and series-shape sweet spot'
			],
			publisher: ORG
		},
		{ '@context': 'https://schema.org', '@type': 'ItemList', name: 'Tropesmith lane scores', numberOfItems: covered.length, itemListElement: items },
		// TS-0578: the collection node lives at its own URL so the @id every lane page's
		// isPartOf carries resolves to a real, described, credited Dataset.
		Object.assign({ '@context': 'https://schema.org' }, laneScoreCollectionDataset()),
		{
			'@context': 'https://schema.org',
			'@type': 'BreadcrumbList',
			itemListElement: [
				{ '@type': 'ListItem', position: 1, name: 'Tropesmith', item: SITE + '/' },
				{ '@type': 'ListItem', position: 2, name: 'Tools', item: SITE + '/free-tools/' },
				{ '@type': 'ListItem', position: 3, name: 'Lane Score', item: canonical }
			]
		}
	];
	const s = stats || {};
	return (
		head(
			'Lane Score — is your subgenre worth writing? | Tropesmith',
			'Lane score for ' + covered.length + ' fiction subgenres: opportunity rank, greenlight band, typical price, Kindle Unlimited share and demand signals logged in 30 days — from the Tropesmith engine.',
			canonical,
			ld
		) +
		`<div class="wrap">
<div class="eyebrow">Tool &middot; Engine data, refreshed daily &middot; No card needed</div>
<h1>Lane Score &mdash; is this subgenre worth writing?</h1>
<p class="lede">One number per lane, built from what readers are actually doing. Pick a lane below and you get its opportunity score and rank, the greenlight band, the money shape of the lane (typical price, Kindle Unlimited share, 30-day demand), the heat level readers expect, and the length and series shape that sell there.</p>
<div class="grid">
<div class="cell"><span class="t">Lanes listed</span><span class="b">${covered.length}</span><span class="s">subgenres with a score</span></div>
<div class="cell"><span class="t">Records analyzed behind it</span><span class="b">${num(s.reader_signals_total) || '&mdash;'}</span><span class="s">reviews, shelves, BookTok and demand signals</span></div>
<div class="cell"><span class="t">Books analysed</span><span class="b">${num(s.books_analyzed) || '&mdash;'}</span><span class="s">titles tagged trope by trope</span></div>
</div>
<h2>Pick your lane</h2>
<ul class="lanes">${covered.map((id) => `<li><a href="/lane-score/${esc(id)}">${esc(LANES[id][0])}</a></li>`).join('')}</ul>
<h2>How the score is built</h2>
<p>Every lane score is composed from engines that already run nightly: relative opportunity across every covered lane, the absolute greenlight board used by the Opportunity Finder, the reader heat-expectation profile, and the length/series sweet spot. Nothing here is an opinion or an estimate typed in by hand &mdash; each number is counted from the corpus below (revenue is modelled from sales rank) and moves when the corpus moves.</p>
<div class="grid">
<div class="cell"><span class="t">Reviews read</span><span class="b">${num(s.reviews_analyzed) || '&mdash;'}</span><span class="s">Goodreads reviews held</span></div>
<div class="cell"><span class="t">Demand-signal records</span><span class="b">${num(s.demand_signals_analyzed) || '&mdash;'}</span><span class="s">from reviews, comments and posts</span></div>
<div class="cell"><span class="t">Tropes tracked</span><span class="b">${num(s.tropes_tracked) || '&mdash;'}</span><span class="s">distinct tropes in the tag set</span></div>
<div class="cell"><span class="t">BookTok videos</span><span class="b">${num(s.booktok_videos_analyzed) || '&mdash;'}</span><span class="s">parsed for what readers shout about</span></div>
</div>
${tieBack('<li><a href="/market/">Market snapshots for every lane</a> &mdash; the economics page behind each score.</li>')}
<div class="cta-row"><a class="btn" href="/intake/">Build my Map &rarr;</a> &nbsp; <a href="/pricing/">See pricing</a></div>
</div>` +
		foot()
	);
}

/* ---------- lane page -------------------------------------------------------- */

function lanePage(lane, name, d, stats, hasMarket) {
	const canonical = SITE + '/lane-score/' + lane;
	const o = d.opportunity || {};
	const g = d.greenlight || {};
	const e = d.economics || {};
	const h = d.heat || {};
	const len = d.length || {};
	const s = stats || {};

	const now = new Date();
	const from = new Date(now.getTime() - 30 * 86400000);
	const iso = (x) => x.toISOString().slice(0, 10);

	const vars = [];
	const pv = (n, v, unit, desc) => {
		if (v == null || v === '' || isNaN(Number(v))) return;
		const o2 = { '@type': 'PropertyValue', name: n, value: Number(v) };
		if (unit) o2.unitText = unit;
		if (desc) o2.description = desc;
		vars.push(o2);
	};
	pv('Opportunity score', o.score, 'score 0-100', 'Relative opportunity across every scored lane');
	pv('Opportunity rank', o.rank, 'rank', 'Rank of ' + (o.of || '') + ' scored lanes');
	pv('Greenlight score', g.score, 'score 0-100', 'Absolute greenlight score, band: ' + (g.band || 'n/a'));
	pv('Demand signals logged, last 30 days', e.demand_30d, 'signals', 'Demand signals Tropesmith logged for this lane in the last 30 days (counted when read, not when posted)');
	pv('Top-title monthly revenue', e.top_title_monthly_usd, 'USD/month', 'Modelled ceiling for a chart-topping title in this lane');
	pv('Typical list price', e.typical_price_usd, 'USD', 'Median list price of titles in this lane');
	pv('Kindle Unlimited share', e.kindle_unlimited_pct, 'percent', 'Share of titles in this lane enrolled in Kindle Unlimited');
	pv('Heat sample size', h.n, 'titles', 'Titles behind the reader heat-expectation mix');
	pv('Steamy or hotter', h.steamy_or_hotter_pct, 'percent', 'Share of the lane at steamy heat or above');

	const desc =
		name +
		' lane score: ' +
		(o.score != null ? 'opportunity ' + o.score + '/100' + (o.rank ? ' (rank ' + o.rank + ' of ' + o.of + ')' : '') : 'live opportunity read') +
		(g.band ? ', greenlight band ' + g.band : '') +
		(e.demand_30d != null ? ', ' + num(e.demand_30d) + ' demand signals logged in the last 30 days' : '') +
		'. No sign-up.';

	const ld = [
		{
			'@context': 'https://schema.org',
			'@type': 'Dataset',
			name: name + ' — lane score and market economics',
			description: desc,
			url: canonical,
			isAccessibleForFree: true,
			license: 'https://tropesmith.com/terms/',
			creator: ORG,
			publisher: ORG,
			temporalCoverage: iso(from) + '/' + iso(now),
			dateModified: now.toISOString(),
			keywords: [name, 'demand signals', 'subgenre opportunity', 'Kindle Unlimited', 'book market data'],
			measurementTechnique:
				'Counted from the Tropesmith corpus: Goodreads reviews and shelf signals, parsed demand signals, BookTok video metadata and Amazon category economics, aggregated per subgenre lane.',
			variableMeasured: vars,
			distribution: [
				{ '@type': 'DataDownload', encodingFormat: 'application/json', contentUrl: canonical + '?format=json' }
			],
			// TS-0578: this is a REFERENCE to the lane-score collection, but it is typed
			// Dataset, so Google validates it as one — name + url + licence alone read as a
			// Dataset missing description and creator. It now carries the collection node in
			// full (same @id as the copy published on /lane-score/), so the reference is
			// complete wherever it is read. Nothing is invented: every clause restates what
			// the index page and these lane pages already publish.
			isPartOf: laneScoreCollectionDataset()
		},
		{
			'@context': 'https://schema.org',
			'@type': 'WebApplication',
			name: 'Tropesmith Lane Score',
			applicationCategory: 'BusinessApplication',
			operatingSystem: 'Any (web)',
			url: canonical,
			isAccessibleForFree: true,
			offers: { '@type': 'Offer', price: '0', priceCurrency: 'USD' },
			featureList: [
				'Opportunity score and rank for a subgenre lane',
				'Greenlight band with confidence',
				'Lane economics: typical price, Kindle Unlimited share, demand signals logged in 30 days',
				'Reader heat-level expectation mix',
				'Length and series-shape sweet spot',
				'Embeddable widget with attribution'
			],
			publisher: ORG
		},
		{
			'@context': 'https://schema.org',
			'@type': 'BreadcrumbList',
			itemListElement: [
				{ '@type': 'ListItem', position: 1, name: 'Tropesmith', item: SITE + '/' },
				{ '@type': 'ListItem', position: 2, name: 'Tools', item: SITE + '/free-tools/' },
				{ '@type': 'ListItem', position: 3, name: 'Lane Score', item: SITE + '/lane-score/' },
				{ '@type': 'ListItem', position: 4, name: name, item: canonical }
			]
		}
	];

	const cells = [];
	if (o.score != null)
		cells.push(
			`<div class="cell"><span class="t">Opportunity score</span><span class="b">${o.score}/100</span><span class="s">${esc(o.label || '')}${o.rank ? ' &middot; rank ' + o.rank + ' of ' + o.of : ''}</span></div>`
		);
	if (g.score != null)
		cells.push(
			`<div class="cell"><span class="t">Greenlight</span><span class="b">${esc(g.band || g.score)}</span><span class="s">score ${g.score}/100${g.confidence ? ' &middot; ' + esc(g.confidence) : ''}</span></div>`
		);
	if (e.demand_30d != null)
		cells.push(`<div class="cell"><span class="t">Demand signals logged, 30 days</span><span class="b">${num(e.demand_30d)}</span><span class="s">read in this lane in the last 30 days (when read, not when posted)</span></div>`);
	if (e.typical_price_usd != null)
		cells.push(
			`<div class="cell"><span class="t">Typical list price</span><span class="b">${usd(e.typical_price_usd)}</span><span class="s">${e.kindle_unlimited_pct != null ? e.kindle_unlimited_pct + '% of the lane is in Kindle Unlimited' : 'median across the lane'}</span></div>`
		);
	if (e.top_title_monthly_usd != null)
		cells.push(
			`<div class="cell"><span class="t">Chart-topper ceiling</span><span class="b">${usd(e.top_title_monthly_usd)}</span><span class="s">per month, modelled at ${usd(e.typical_price_usd) || 'list price'}</span></div>`
		);

	let heatTable = '';
	if (h.distribution && h.distribution.length) {
		heatTable =
			`<h2>What heat level readers expect here</h2>
<p>Counted across ${num(h.n) || 'the'} titles in this lane${h.steamy_or_hotter_pct != null ? ' &mdash; <b>' + h.steamy_or_hotter_pct + '%</b> sit at steamy or hotter' : ''}.</p>
<table><thead><tr><th>Heat level</th><th>Share of the lane</th></tr></thead><tbody>` +
			h.distribution.filter((x) => x.heat_level != null && x.heat_level !== 'null').map((x) => `<tr><td>${esc(x.heat_level)}</td><td>${x.pct}%</td></tr>`).join('') +
			'</tbody></table>';
	}

	let lenBlock = '';
	if (len.trend || len.format || len.series) {
		const t = len.trend || {},
			f = len.format || {},
			se = len.series || {};
		const rows = [];
		if (f.kindle_median_pages != null) rows.push(['Median Kindle length', num(f.kindle_median_pages) + ' pages']);
		if (f.overall_median_pages != null) rows.push(['Median length, all formats', num(f.overall_median_pages) + ' pages']);
		if (t.recent_median_pages != null) rows.push(['Recent releases', num(t.recent_median_pages) + ' pages' + (t.older_median_pages != null ? ' (was ' + num(t.older_median_pages) + ')' : '')]);
		const trendRow = lengthTrendRow(t.direction);
		if (trendRow) rows.push(trendRow);
		if (t.recent_novella_pct != null) rows.push(['Novella-length share, recent', t.recent_novella_pct + '%' + (t.older_novella_pct != null ? ' (was ' + t.older_novella_pct + '%)' : '')]);
		if (se.dominant_shape) rows.push(['Dominant series shape', String(se.dominant_shape)]);
		if (rows.length)
			lenBlock =
				'<h2>Length and series shape that sell here</h2><table><tbody>' +
				rows.map((r) => `<tr><td>${esc(r[0])}</td><td><b>${esc(r[1])}</b></td></tr>`).join('') +
				'</tbody></table>';
	}

	return (
		head(name + ' — lane score & market data | Tropesmith', desc, canonical, ld) +
		`<div class="wrap">
<div class="eyebrow">Tool &middot; Engine data, refreshed daily &middot; No card needed</div>
<h1>${esc(name)} &mdash; lane score</h1>
<p class="lede">${esc(desc)}</p>
<div class="grid">${cells.join('')}</div>
${cleanReason(g.reason) ? '<div class="note"><b>Note:</b> ' + esc(cleanReason(g.reason)) + '</div>' : ''}
${
	o.demand_pctl != null
		? `<h2>Where the score comes from</h2>
<table><thead><tr><th>Component</th><th>Percentile among scored lanes</th></tr></thead><tbody>
<tr><td>Demand signals logged (all time)</td><td>${ordinal(o.demand_pctl * 100)}</td></tr>
<tr><td>Revenue (modelled)</td><td>${ordinal(o.revenue_pctl * 100)}</td></tr>
<tr><td>Fewer titles linked to the lane than other lanes</td><td>${ordinal(o.scarcity_pctl * 100)}</td></tr>
<tr><td>Top-100 chart turnover (where the lane is charted)</td><td>${ordinal(o.momentum_pctl * 100)}</td></tr>
</tbody></table>`
		: ''
}
${heatTable}
${lenBlock}
<h2>How this number is measured</h2>
<p>Counted from the Tropesmith corpus, and recounted as the corpus grows (revenue figures are modelled from sales rank): ${num(s.reviews_analyzed) || 'millions of'} Goodreads reviews, ${num(s.shelf_signals_analyzed) || 'over a million'} shelf signals, ${num(s.demand_signals_analyzed) || 'over a million'} demand-signal records and ${num(s.booktok_videos_analyzed) || 'tens of thousands of'} BookTok videos, across ${num(s.books_analyzed) || 'thousands of'} trope-tagged titles and ${num(s.tropes_tracked) || 'thousands of'} distinct tropes in ${num(s.romance_lanes_tracked) || '138'} demand lanes. The raw response for this lane is available as <a href="${esc(canonical)}?format=json">JSON</a>.</p>
${embedBlock(lane)}
${tieBack(tropeLink(lane) + (hasMarket ? `<li><a href="/market/${esc(marketSlug(lane))}/">${esc(name)} market snapshot</a> &mdash; price, Kindle Unlimited share, entrants and top tropes for this exact lane.</li>` : ''))}
<div class="cta-row"><a class="btn" href="/intake/">Build my ${esc(name)} Map &rarr;</a> &nbsp; <a href="/pricing/">See pricing</a> &nbsp; <a href="/lane-score/">All lane scores</a></div>
</div>` +
		foot()
	);
}

/* ---------- handler ---------------------------------------------------------- */

export async function handle(context) {
	const { request } = context;
	const url = new URL(request.url);
	const segs = [].concat(context.params.lane || []).filter(Boolean);
	const fmt = (url.searchParams.get('format') || '').toLowerCase();
	const accept = request.headers.get('accept') || '';
	// HTML IS THE DEFAULT, deliberately. Googlebot, ClaudeBot and GPTBot all send an
	// `Accept` of star-slash-star; the first cut of this Function read that as "a machine"
	// and served them raw JSON, so no crawler ever saw the page, the Dataset schema, the
	// canonical or the attribution — i.e. the link magnet earned nothing.
	// JSON now requires an EXPLICIT signal: ?format=json, or an Accept that asks for
	// application/json and does NOT accept text/html. Every JSON consumer in the estate was
	// moved onto ?format=json BEFORE this default flipped (self-heal monitor x2,
	// ai-radar/verify_all_findings.sh, and the two scripts that rewrite the monitor).
	const wantsJson = fmt === 'json' || (fmt !== 'html' && accept.includes('application/json') && !accept.includes('text/html'));
	const wantsHtml = !wantsJson;

	let raw = decodeURIComponent(segs[0] || url.searchParams.get('subgenre_id') || '').trim().toLowerCase();

	/* dashed alias -> canonical dotted id, 301 so the link equity lands on one URL */
	if (raw && !LANES[raw] && ALIAS[raw]) {
		return Response.redirect(SITE + '/lane-score/' + ALIAS[raw] + url.search, 301);
	}

	if (!raw) {
		if (!wantsHtml) return jsonResponse({ ok: false, error: 'valid subgenre_id required', lanes: Object.keys(LANES) }, 400);
		const st = await cachedJson(STATS, 'stats', 1800);
		return new Response(indexPage(st.data), {
			headers: { 'content-type': 'text/html; charset=utf-8', 'cache-control': 'public, max-age=600, s-maxage=3600, stale-while-revalidate=86400' }
		});
	}

	if (!/^[a-z0-9._-]{2,80}$/.test(raw)) {
		return wantsHtml
			? new Response(head('Lane not found | Tropesmith', 'That lane is not one we score.', SITE + '/lane-score/', []) +
					'<div class="wrap"><h1>That lane is not one we score</h1><p class="lede">Pick one from the <a href="/lane-score/">full list of scored lanes</a>.</p></div>' + foot(), {
					status: 404,
					headers: { 'content-type': 'text/html; charset=utf-8' }
			  })
			: jsonResponse({ ok: false, error: 'valid subgenre_id required' }, 400);
	}

	/* Fire both upstreams together: serialising them added the public-stats latency on
	   top of the lane-score cold start (25s measured on the first UAT run). */
	const stP = wantsHtml ? cachedJson(STATS, 'stats', 1800) : null;
	const up = await cachedJson(EDGE + '/' + encodeURIComponent(raw), 'ls-' + raw, 900, 21600);

	if (!wantsHtml) {
		/* passthrough — every existing JSON consumer keeps working (the greenlight reason goes through the same sentence filter as the page) */
		let body = up.raw != null ? up.raw : JSON.stringify({ ok: false, error: up.error || 'upstream unavailable' });
		if (up.data) {
			const j = JSON.parse(JSON.stringify(up.data));
			if (j.greenlight && j.greenlight.reason) j.greenlight.reason = cleanReason(j.greenlight.reason);
			if (j.heat && Array.isArray(j.heat.distribution)) j.heat.distribution = j.heat.distribution.filter((x) => x.heat_level != null && x.heat_level !== 'null');
			body = JSON.stringify(j);
		}
		return jsonResponse(body, up.data ? 200 : 502);
	}

	const d = up.data;
	if (!d || d.ok !== true) {
		const body =
			head('Lane score unavailable | Tropesmith', 'We do not have a score for this lane yet.', SITE + '/lane-score/' + raw, []) +
			`<div class="wrap"><h1>No score for this lane yet</h1>
<p class="lede">We score ${Object.keys(LANES).filter((k) => LANES[k][1]).length} lanes today and this is not one of them &mdash; or the engine is briefly unreachable. Nothing has been guessed in its place.</p>
<p><a href="/lane-score/">See every lane we do score &rarr;</a></p>${tieBack('')}</div>` +
			foot();
		return new Response(body, { status: d ? 404 : 503, headers: { 'content-type': 'text/html; charset=utf-8', 'cache-control': 'no-store', 'retry-after': '120' } });
	}

	const meta = LANES[raw];
	const name = (meta && meta[0]) || d.display_name || raw;
	/* IN-0800: never block the page on public-stats.
	   stP was fired in parallel above, but awaiting it outright put its full
	   AbortSignal.timeout(20000) on the visitor's critical path — 20.147s TTFB measured on
	   /lane-score/romance.dark, and the corpus paragraph then degraded to "millions of
	   Goodreads reviews" regardless, so the reader waited 20s AND got the vague copy.
	   Wait a short budget; if the numbers are not back, render without them and let the fetch
	   finish in the background so it warms the cache for the next visitor. */
	const STATS_BUDGET_MS = 1200;
	let st = { data: null };
	if (stP) {
		const settled = stP.catch(() => ({ data: null }));
		const raced = await Promise.race([
			settled,
			new Promise((res) => setTimeout(() => res(null), STATS_BUDGET_MS))
		]);
		if (raced) {
			st = raced;
		} else if (context && typeof context.waitUntil === 'function') {
			/* still in flight: keep it alive past this response so cachedJson's cache.put lands */
			context.waitUntil(settled);
		}
	}

	return new Response(lanePage(raw, name, d, st.data, !!(meta && meta[1])), {
		headers: {
			'content-type': 'text/html; charset=utf-8',
			'cache-control': 'public, max-age=600, s-maxage=3600, stale-while-revalidate=86400',
			'x-lane-score-origin': 'tropesmith-pages-function'
		}
	});
}
