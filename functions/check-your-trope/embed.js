/* /embed/check-your-trope.js : one script tag for coralhart.com and plotprose.com.
   <script src="https://tropesmith.com/embed/check-your-trope.js" data-utm-source="coralhart" data-lane="romance"></script>
   It puts an iframe of /check-your-trope/embed/ where the tag sits. The sign-up form lives in the frame (our origin, our consent rules);
   this script reads only its own data-* attributes and the frame's height message. Installing it on those sites is another lane's job. */
export const EMBED_JS = String.raw`(function(){
var s=document.currentScript;if(!s)return;
var SAFE=/^[A-Za-z0-9._-]{1,64}$/,LANE=/^[a-z0-9._-]{2,80}$/,ORIGIN='https://tropesmith.com';
function a(n){var v=s.getAttribute('data-'+n);return v&&SAFE.test(v)?v:'';}
var q=[],src=a('utm-source'),med=a('utm-medium')||'embed',cam=a('utm-campaign')||'check-your-trope',lane=s.getAttribute('data-lane')||'';
if(lane&&LANE.test(lane))q.push('lane='+encodeURIComponent(lane));
if(src)q.push('utm_source='+encodeURIComponent(src));
q.push('utm_medium='+encodeURIComponent(med));q.push('utm_campaign='+encodeURIComponent(cam));
var f=document.createElement('iframe');
f.src=ORIGIN+'/check-your-trope/embed/?'+q.join('&');
f.title='Check your trope';f.loading='lazy';f.setAttribute('scrolling','no');
f.style.cssText='width:100%;max-width:560px;height:620px;border:0;display:block;margin:0 auto';
s.parentNode.insertBefore(f,s);
window.addEventListener('message',function(e){
  if(e.origin!==ORIGIN||e.source!==f.contentWindow)return;
  var d=e.data;if(d&&d.tropesmithCheck==='height'&&typeof d.h==='number'&&d.h>200&&d.h<4000)f.style.height=Math.ceil(d.h)+'px';
});
})();`;
