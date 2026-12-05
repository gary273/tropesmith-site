/*
 * Tropesmith analytics — Google Analytics 4 (GA4) with consent.
 * Self-contained: cookie-consent banner + Consent Mode v2 + auto-wired
 * conversion events. Drop this file in and add ONE script tag per page:
 *   <script src="/assets/analytics.js?v=YYYYMMDD" defer></script>
 *
 * GA loads ONLY after the visitor clicks "Accept" — matches the privacy
 * policy. Declining keeps everything off. Measurement ID: G-VBSQTCMLFP.
 */
(function () {
  'use strict';

  var GA_ID = 'G-VBSQTCMLFP';
  var CONSENT_KEY = 'ts_analytics_consent'; // 'granted' | 'denied'

  // --- gtag + Consent Mode v2 defaults (set BEFORE GA loads) ---
  window.dataLayer = window.dataLayer || [];
  function gtag() { window.dataLayer.push(arguments); }
  window.gtag = window.gtag || gtag;

  gtag('consent', 'default', {
    ad_storage: 'denied',
    ad_user_data: 'denied',
    ad_personalization: 'denied',
    analytics_storage: 'denied',
    wait_for_update: 500
  });

  function readConsent() {
    try { return localStorage.getItem(CONSENT_KEY); } catch (e) { return null; }
  }
  function writeConsent(v) {
    try { localStorage.setItem(CONSENT_KEY, v); } catch (e) {}
  }
  // TS-1201: the same choice as a first-party cookie, so the server can leave the Ahrefs, Cloudflare and page-counter
  // tags out of the page for a UK/EEA visitor who has not said yes. 'yes' | 'no'.
  function writeCookie(v) {
    try { document.cookie = 'ts_consent=' + v + ';max-age=31536000;path=/;secure;samesite=lax'; } catch (e) {}
  }
  function cookieIs(v) {
    try { return (';' + document.cookie.replace(/\s/g, '')).indexOf(';ts_consent=' + v) >= 0; } catch (e) { return false; }
  }

  var gaLoaded = false;
  function loadGA() {
    if (gaLoaded) return;
    gaLoaded = true;
    var s = document.createElement('script');
    s.async = true;
    s.src = 'https://www.googletagmanager.com/gtag/js?id=' + GA_ID;
    document.head.appendChild(s);
    gtag('js', new Date());
    // anonymize_ip: IP anonymisation (promised in the privacy policy)
    gtag('config', GA_ID, { anonymize_ip: true });
  }

  // BUYER SOURCE (5 Dec 2026, Head ruling): the first visit is kept ONLY once the visitor has accepted (the same moment GA may load), as the
  // sending site's host only (never its path or query), the landing path and that page's campaign tags. A sale copies it into its payment details.
  // Nothing is stored before Accept, or ever after Decline.
  // Head ruling 06:20Z: only a visitor the TS-1201 gate holds (UK/EEA and unknown places, no 'yes' yet) waits for Accept. The gate puts
  // <script data-ts-consent-gate> into every page it serves such a visitor (normal and fallback path) and leaves every other page untouched.
  // Any error reads as gated, so a fault can only keep something from being stored.
  function gatedPage() {
    try { return !!document.querySelector('script[data-ts-consent-gate]'); } catch (e) { return true; }
  }
  window.tsGatedPage = gatedPage;
  function recordFirstVisit() {
    try {
      if (localStorage.getItem('tsm_first_visit')) return;
      var bare = function (x) { return String(x || '').toLowerCase().replace(/^www\./, ''); };
      var host = null;
      try { if (document.referrer) { var h = new URL(document.referrer).hostname; if (h && bare(h) !== bare(window.location.hostname)) host = h; else return; } } catch (e) { return; }
      // ^ only an ENTRY page is a first visit: when the visitor came from another page of this site, this page is not where they arrived, so
      //   nothing is kept (a wrong source is worse than none); the next arrival from outside, or typed in, is recorded instead.
      var rec = { referrer_host: host, landing_path: window.location.pathname, captured_at: new Date().toISOString() };
      var q = new URLSearchParams(window.location.search);
      ['utm_source', 'utm_medium', 'utm_campaign'].forEach(function (k) { var v = q.get(k); if (v) rec[k] = v.slice(0, 100); });
      localStorage.setItem('tsm_first_visit', JSON.stringify(rec));
    } catch (e) {}
  }

  function grantConsent() {
    gtag('consent', 'update', {
      ad_storage: 'denied',          // Tropesmith runs no ads
      ad_user_data: 'denied',
      ad_personalization: 'denied',
      analytics_storage: 'granted'
    });
    recordFirstVisit();
    loadGA();
    wireConversions();
    // TS-1066: the Meta Pixel is consent-gated too; pages define window.tsMetaPixel.
    try { if (window.tsMetaPixel) window.tsMetaPixel(); } catch (e) {}
  }

  // --- Public helper: fire a GA4 event (no-op until consent granted) ---
  function track(name, params) {
    if (readConsent() !== 'granted') return;
    gtag('event', name, params || {});
  }
  window.tsTrack = track;

  // --- PostHog click/checkout events (TS-1128). Same consent as the pageviews: nothing is sent
  // unless the visitor accepted AND the page's PostHog snippet loaded (it does not load on sign-in,
  // intake, order or token pages). Callers pass a product id and a quantity only.
  window.tsPh = function (name, productId, quantity) {
    try {
      if (readConsent() !== 'granted') return;
      var ph = window.posthog;
      if (ph && ph.capture) ph.capture(name, { product_id: String(productId), quantity: quantity || 1 }, { transport: 'sendBeacon' });
    } catch (e) { /* analytics must never break a checkout */ }
  };

  // --- Auto-wired conversion events (page-based, markup-agnostic) ---
  var conversionsWired = false;
  function wireConversions() {
    if (conversionsWired) return;
    conversionsWired = true;

    var path = location.pathname.replace(/\/index\.html$/, '/');

    // Purchase — the "Payment received" page.
    // transaction_id = the Stripe Checkout session id from the return URL
    // (?session_id=). It dedupes repeat/refresh loads so GA4 records ONE
    // purchase per order (previously every reload counted again). Post-discount
    // revenue is not available client-side; add `value` via a session-status
    // lookup when value-based bidding is needed. (WO PP-3904)
    if (path.indexOf('/order-complete') === 0) {
      var _txn = null;
      try { _txn = new URLSearchParams(location.search).get('session_id'); } catch (e) {}
      var _purchase = { currency: 'USD' };
      if (_txn) _purchase.transaction_id = _txn;
      track('purchase', _purchase);
    }

    // Ran a Map — successful intake redirects here with ?map_id=
    if (path.indexOf('/status') === 0) {
      var hasMap = false;
      try { hasMap = !!new URLSearchParams(location.search).get('map_id'); } catch (e) {}
      if (hasMap) track('ran_map', { method: 'intake' });
    }

    // Sign-in — the magic-link verify page is the actual login moment
    if (path.indexOf('/verify') === 0) {
      track('login', { method: 'magic_link' });
    }
  }

  // Newsletter signup — fires when the Trope Pulse opt-in box is ticked at
  // intake. Delegated submit listener so it survives markup changes.
  document.addEventListener('submit', function (e) {
    var form = e.target;
    if (!form || form.id !== 'intake-form') return;
    var cb = form.querySelector('#newsletter_opt_in');
    if (cb && cb.checked) track('newsletter_signup', { list: 'trope_pulse' });
  }, true);

  // --- Cookie-consent banner ---
  function showBanner() {
    if (document.getElementById('ts-consent')) return;

    var bar = document.createElement('div');
    bar.id = 'ts-consent';
    bar.setAttribute('role', 'dialog');
    bar.setAttribute('aria-label', 'Cookie consent');
    bar.innerHTML =
      '<div class="ts-consent-inner">' +
        '<p class="ts-consent-text">We use Google Analytics, the Meta Pixel and PostHog only if you accept. ' +
          'Ahrefs, Cloudflare and our own page counter count page views; in the UK and EEA they also wait for your yes. ' +
          '<a href="/privacy/">Privacy policy</a>.</p>' +
        '<div class="ts-consent-btns">' +
          '<button type="button" id="ts-consent-decline" class="ts-consent-btn ts-consent-decline">Decline</button>' +
          '<button type="button" id="ts-consent-accept" class="ts-consent-btn ts-consent-accept">Accept</button>' +
        '</div>' +
      '</div>';

    var css = document.createElement('style');
    css.textContent =
      '#ts-consent{position:fixed;left:0;right:0;bottom:0;z-index:2147483000;' +
        'background:#fff;border-top:1px solid rgba(0,0,0,.12);' +
        'box-shadow:0 -6px 24px rgba(0,0,0,.10);font-family:inherit;' +
        'animation:tsConsentUp .35s ease-out}' +
      '@keyframes tsConsentUp{from{transform:translateY(100%)}to{transform:translateY(0)}}' +
      '.ts-consent-inner{max-width:1100px;margin:0 auto;padding:14px 20px;' +
        'display:flex;align-items:center;gap:18px;flex-wrap:wrap;justify-content:center}' +
      '.ts-consent-text{margin:0;font-size:14px;line-height:1.5;color:#2b2b3a;flex:1 1 360px}' +
      '.ts-consent-text a{color:#e0518d;text-decoration:underline}' +
      '.ts-consent-btns{display:flex;gap:10px;flex:0 0 auto}' +
      '.ts-consent-btn{cursor:pointer;border-radius:999px;padding:10px 22px;' +
        'font-size:14px;font-weight:600;border:1px solid transparent;font-family:inherit}' +
      '.ts-consent-decline{background:transparent;border-color:rgba(0,0,0,.20);color:#2b2b3a}' +
      '.ts-consent-decline:hover{background:rgba(0,0,0,.04)}' +
      '.ts-consent-accept{background:#e0518d;color:#fff}' +
      '.ts-consent-accept:hover{background:#cc417c}' +
      '@media(max-width:560px){.ts-consent-inner{padding:10px 14px;gap:8px}.ts-consent-text{font-size:12.5px;line-height:1.4;flex-basis:100%}.ts-consent-btns{width:100%;gap:8px}.ts-consent-btn{flex:1;padding:8px 14px;font-size:13.5px}}';
    document.head.appendChild(css);

    function close() { if (bar.parentNode) bar.parentNode.removeChild(bar); }

    bar.querySelector('#ts-consent-accept').addEventListener('click', function () {
      writeConsent('granted');
      writeCookie('yes');
      grantConsent();
      close();
    });
    bar.querySelector('#ts-consent-decline').addEventListener('click', function () {
      writeConsent('denied');
      writeCookie('no');
      close();
    });

    document.body.appendChild(bar);
  }

  // --- Boot ---
  var consent = readConsent();
  if (consent === 'granted') {
    if (!cookieIs('yes')) writeCookie('yes');
    grantConsent();
  } else if (consent === 'denied') {
    if (!cookieIs('no')) writeCookie('no');
    // stay off
  } else {
    // not chosen yet: outside the gated set the first visit is kept now (as campaign tags are today); a gated visitor waits for Accept
    var boot = function () { showBanner(); if (!gatedPage()) recordFirstVisit(); };
    if (document.readyState === 'loading') {
      document.addEventListener('DOMContentLoaded', boot);
    } else {
      boot();
    }
  }
})();

// TS-1128: every desk-theme page needs the signed-in menu (My library / Sign out). This file is on
// those pages, including the rebuilt ones, so it loads session-nav.js where a page does not. Not on
// /verify/: that page is still signing the visitor in.
(function () {
  'use strict';
  function loadSessionNav() {
    if (!document.getElementById('desk-header') || /^\/verify(\/|$)/.test(window.location.pathname)) return;
    if (document.querySelector('script[src*="session-nav.js"]')) return;
    var s = document.createElement('script');
    s.src = '/assets/session-nav.js?v=20261128';
    document.head.appendChild(s);
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', loadSessionNav);
  else loadSessionNav();
})();
