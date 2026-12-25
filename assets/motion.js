// Bars and transit lines play once as they come into view.
// Nothing is hidden beforehand, so a page is complete if this file never runs. The styles are in motion.css.
// Figures never count up: a paused tab would leave a wrong number on the page.
if(!matchMedia("(prefers-reduced-motion: reduce)").matches&&"IntersectionObserver" in window){
 const BAR=".meter i,.sbr i,.br i,.cb .tr i",LINE=".prj .ln,.ilist .ln,.sbar";let first=true;
 const io=new IntersectionObserver(es=>{let n=0;for(const {target:el,isIntersecting:on} of es){if(!on)continue;io.unobserve(el);
  if(first)continue; // already on screen when the page opened: leave it
  const bar=el.matches(BAR),o={duration:bar?700:900,delay:Math.min(n++*40,240),easing:"cubic-bezier(.16,1,.3,1)",fill:"backwards"};
  if(bar){el.style.transformOrigin="left";el.animate({scale:["0 1","1 1"]},o)}
  else el.animate({clipPath:["inset(-4px 100% -4px -4px)","inset(-4px -4px -4px -4px)"]},o)}
  first=false});
 document.querySelectorAll(BAR+","+LINE).forEach(el=>io.observe(el));
 // photos further down the page fade in when they arrive. Aerial map tiles and the home page's own cards are left alone
 document.addEventListener("load",e=>{const i=e.target;if(i.tagName==="IMG"&&i.loading==="lazy"&&!i.closest(".aer,.xm,.maplibregl-map"))i.animate({opacity:[0,1]},{duration:350,easing:"ease-out"})},true);
}
