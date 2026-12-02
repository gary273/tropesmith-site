/* The one browser script (served at /check-your-trope/app.js). Plain ES5, no dependencies, no template literals inside the string.
   It never puts an email, a token or typed premise text into a URL, a log line or an analytics event. Events carry only the allowlisted keys below. */
export const CLIENT_JS = String.raw`(function(){
'use strict';
var SLUG=/^[a-z0-9._-]{2,80}$/, SRC=/^[a-z0-9:_-]{1,40}$/, UTM=/^[A-Za-z0-9._-]{1,40}$/;
var BASE='/check-your-trope/';
function $(r,s){return r.querySelector(s);}
function $$(r,s){return Array.prototype.slice.call(r.querySelectorAll(s));}
/* analytics: allowlisted keys only, posthog is the site's consent-gated snippet (absent until the visitor agrees) */
function ev(name,p){try{
  if(!window.posthog||typeof window.posthog.capture!=='function')return;
  var o={};
  if(p.lane&&SLUG.test(p.lane))o.lane=p.lane;
  if(p.trope&&SLUG.test(p.trope))o.trope=p.trope;
  if(p.source&&SRC.test(p.source))o.source=p.source;
  if(typeof p.matched_from_premise==='boolean')o.matched_from_premise=p.matched_from_premise;
  if(typeof p.not_called==='boolean')o.not_called=p.not_called;
  window.posthog.capture(name,o);
}catch(e){}}
function qs(){var o={};try{var q=location.search.replace(/^\?/,'').split('&');for(var i=0;i<q.length;i++){var kv=q[i].split('=');if(kv[0])o[kv[0]]=decodeURIComponent((kv[1]||'').replace(/\+/g,' '));}}catch(e){}return o;}
function utmFrom(){var q=qs(),o={},ks=['utm_source','utm_medium','utm_campaign'];for(var i=0;i<ks.length;i++){if(q[ks[i]]&&UTM.test(q[ks[i]]))o[ks[i]]=q[ks[i]];}return o;}
function post(url,body){return fetch(url,{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify(body)}).then(function(r){return r.json().then(function(j){return{status:r.status,body:j};});});}

/* ---- sign-up forms ---- */
function wireForm(f){
  if(f.__cyt)return;f.__cyt=1;
  var endpoint=f.getAttribute('data-endpoint'),msg=$(f,'[data-cyt-msg]'),btn=$(f,'button[type=submit]'),ft=null,ftAt=0;
  function getFt(){
    if(ft&&Date.now()-ftAt<5400000)return Promise.resolve(ft);
    return fetch(endpoint+'?ft=1').then(function(r){return r.json();}).then(function(j){ft=j&&j.ft||null;ftAt=Date.now();return ft;}).catch(function(){return null;});
  }
  f.addEventListener('focusin',function(){getFt();},{once:true});
  f.addEventListener('submit',function(e){
    e.preventDefault();
    var email=$(f,'[name=email]').value.trim(),ok=$(f,'[name=consent]').checked,hp=$(f,'[name=company_url]').value;
    msg.className='msg';
    if(!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(email)||email.length>200){msg.textContent=__W.error_email;return;}
    if(!ok){msg.textContent=__W.error_consent;return;}
    btn.disabled=true;msg.textContent=__W.sending;
    var u=utmFrom(),page=f.getAttribute('data-page'),qq=qs();
    var embedSrc=document.body.getAttribute('data-embed-source')||'';
    getFt().then(function(tok){
      return post(endpoint,{action:'submit',email:email,lane:f.getAttribute('data-lane'),trope:f.getAttribute('data-trope'),page:page,
        utm_source:u.utm_source||embedSrc||undefined,utm_medium:u.utm_medium||(page==='embed'?'embed':undefined),utm_campaign:u.utm_campaign||undefined,
        consent:true,consent_version:f.getAttribute('data-consent-version'),ft:tok,company_url:hp});
    }).then(function(r){
      btn.disabled=false;
      if(r.status===200&&r.body&&r.body.ok){
        msg.className='msg ok';msg.textContent=__W.success.replace('{email}',email);
        ev('email_submitted',{lane:f.getAttribute('data-lane'),trope:f.getAttribute('data-trope'),source:'trope-check:'+page});
        btn.style.display='none';
      }else if(r.body&&r.body.error==='invalid_email'){msg.textContent=__W.error_email;}
      else if(r.body&&(r.body.error==='consent_version'||r.body.error==='form_token')){ft=null;msg.textContent=__W.error_stale;}
      else{msg.textContent=__W.error_generic;}
    }).catch(function(){btn.disabled=false;msg.textContent=__W.error_generic;});
  });
}

/* ---- result card shown: one trope_checked event per card ---- */
function seenResult(root,matched){
  var r=$(root,'[data-cyt-result]');if(!r||r.__seen)return;r.__seen=1;
  ev('trope_checked',{lane:r.getAttribute('data-lane'),trope:r.getAttribute('data-trope'),matched_from_premise:!!matched,not_called:r.getAttribute('data-not-called')==='1'});
}

/* ---- landing picker ---- */
function wirePicker(p){
  var laneSel=$(p,'[name=lane]'),tIn=$(p,'[name=trope]'),dl=document.getElementById('cyt-tropes'),matchedP=$(p,'[data-cyt-matched]'),pm=$(p,'[data-cyt-pmsg]'),slot=$(document,'[data-cyt-slot]');
  var list=[],listLane='';
  function loadList(){
    var lane=laneSel.value;if(lane===listLane)return Promise.resolve();
    pm.className='msg';pm.textContent=__W.list_loading;
    return fetch(BASE+'data?list=1&lane='+encodeURIComponent(lane)).then(function(r){return r.json();}).then(function(j){
      if(!j||!j.ok)throw 0;list=j.tropes;listLane=lane;dl.innerHTML='';
      list.forEach(function(t){var o=document.createElement('option');o.value=t.name;dl.appendChild(o);});pm.textContent='';
    }).catch(function(){listLane='';pm.textContent=__W.list_failed;});
  }
  laneSel.addEventListener('change',function(){tIn.value='';matchedP.textContent='';slot.innerHTML='';loadList();});
  loadList();
  function norm(s){return s.toLowerCase().replace(/[^a-z0-9]+/g,' ').trim();}
  function exact(v){var n=norm(v);for(var i=0;i<list.length;i++){if(norm(list[i].name)===n||list[i].slug===v.trim().toLowerCase())return list[i];}return null;}
  function show(slug,matched){
    return fetch(BASE+'fragment?lane='+encodeURIComponent(laneSel.value)+'&trope='+encodeURIComponent(slug)).then(function(r){if(!r.ok)throw 0;return r.text();}).then(function(h){
      slot.innerHTML=h;$$(slot,'[data-cyt-form]').forEach(wireForm);seenResult(slot,matched);
      var form=$(slot,'[data-cyt-form]');if(form){form.setAttribute('data-page',p.getAttribute('data-page'));}
      try{history.replaceState(null,'',BASE+encodeURIComponent(laneSel.value)+'/'+encodeURIComponent(slug)+location.search);}catch(e){}
      postHeight();
    });
  }
  p.addEventListener('submit',function(e){
    e.preventDefault();var v=tIn.value.trim();matchedP.textContent='';pm.className='msg';pm.textContent='';
    if(!v){pm.textContent=__W.pick_from_list;return;}
    loadList().then(function(){
      var hit=exact(v);
      if(hit){return show(hit.slug,false);}
      return post(BASE+'match',{lane:laneSel.value,q:v}).then(function(r){
        var b=r.body;
        if(r.status===200&&b&&b.ok&&b.slug){matchedP.textContent=__W.matched_prefix+' '+b.name+'. '+__W.matched_pick;tIn.value=b.name;return show(b.slug,true);}
        pm.textContent=__W.pick_from_list;
      });
    }).catch(function(){pm.textContent=__W.check_failed;});
  });
}

/* ---- confirm page: the token arrived in the #fragment, was moved into window.__cyt by the first script in <head>, and the address bar is already clean ---- */
function wireConfirm(root){
  var raw=window.__cyt||'';try{delete window.__cyt;}catch(e){window.__cyt=undefined;}
  var tok='',m=/(?:^|&)t=([A-Za-z0-9._-]{40,300})(?:&|$)/.exec(raw);if(m)tok=m[1];
  var btn=$(root,'[data-cyt-cbtn]'),msg=$(root,'[data-cyt-cmsg]'),out=$(root,'[data-cyt-cresult]');
  if(!tok){msg.textContent=__W.no_token;btn.disabled=true;return;}
  btn.addEventListener('click',function(){
    btn.disabled=true;msg.textContent=__W.working;
    post(BASE+'confirm',{t:tok}).then(function(r){
      var b=r.body||{};
      if(r.status===200&&b.ok){
        $(root,'[data-cyt-cbox]').style.display='none';$(root,'[data-cyt-ch]').style.display='none';$(root,'[data-cyt-cl]').style.display='none';
        out.innerHTML=b.html;
        ev('confirmed',{lane:b.lane,trope:b.trope,source:b.source});
        if(b.pairs_shown)ev('result_viewed_with_pairs',{lane:b.lane,trope:b.trope,source:b.source});
        try{window.scrollTo(0,0);}catch(e){}
      }else{btn.disabled=false;msg.textContent=b.message||__W.failed;if(b.reason==='expired'||b.reason==='invalid')btn.style.display='none';}
    }).catch(function(){btn.disabled=false;msg.textContent=__W.failed;});
  });
}

/* ---- embed: tell the host page how tall we are (the host script only reads a number) ---- */
function postHeight(){try{if(window.parent!==window)window.parent.postMessage({tropesmithCheck:'height',h:document.documentElement.scrollHeight},'*');}catch(e){}}

function boot(){
  $$(document,'[data-cyt-form]').forEach(wireForm);
  var p=$(document,'[data-cyt-picker]');if(p)wirePicker(p);
  var c=$(document,'[data-cyt-confirm]');if(c)wireConfirm(c);
  if($(document,'[data-cyt-resultpage]'))seenResult(document,false);
  postHeight();if(window.ResizeObserver){try{new ResizeObserver(postHeight).observe(document.body);}catch(e){}}
}
if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',boot);else boot();
})();`;
