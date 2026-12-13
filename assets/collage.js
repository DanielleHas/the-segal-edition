/* Dancing collage: alpha-packed video (left = premultiplied colour, right = alpha) drawn on a transparent WebGL canvas
   over the static disco tiles. The poster image (same pose as the first frame shown) stays until the first frame is drawn,
   and remains as the fallback if WebGL / autoplay / video are unavailable or reduced motion is requested. */
(function(){
var box=document.querySelector('[data-collage]');if(!box)return;
var v=box.querySelector('video'),cv=box.querySelector('canvas'),poster=box.querySelector('.poster');
var reduce=window.matchMedia&&matchMedia('(prefers-reduced-motion: reduce)').matches;
if(reduce||!v||!cv){if(v)v.remove();return}
var START=70/24; // poster = dance frame 150 -> 70 frames into the loop clip
var gl=null;try{gl=cv.getContext('webgl',{alpha:true,premultipliedAlpha:true,antialias:false,depth:false,stencil:false})}catch(e){}
if(!gl){v.remove();return}
function sh(t,s){var o=gl.createShader(t);gl.shaderSource(o,s);gl.compileShader(o);return gl.getShaderParameter(o,gl.COMPILE_STATUS)?o:null}
var vs=sh(gl.VERTEX_SHADER,'attribute vec2 p;varying vec2 u;void main(){u=p*.5+.5;gl_Position=vec4(p,0.,1.);}');
var fs=sh(gl.FRAGMENT_SHADER,'precision mediump float;varying vec2 u;uniform sampler2D t;void main(){vec2 q=vec2(u.x*.5,1.-u.y);vec3 c=texture2D(t,q).rgb;float a=texture2D(t,q+vec2(.5,0.)).r;gl_FragColor=vec4(min(c,vec3(a)),a);}');
if(!vs||!fs){v.remove();return}
var pr=gl.createProgram();gl.attachShader(pr,vs);gl.attachShader(pr,fs);gl.linkProgram(pr);
if(!gl.getProgramParameter(pr,gl.LINK_STATUS)){v.remove();return}
gl.useProgram(pr);
var buf=gl.createBuffer();gl.bindBuffer(gl.ARRAY_BUFFER,buf);gl.bufferData(gl.ARRAY_BUFFER,new Float32Array([-1,-1,1,-1,-1,1,1,1]),gl.STATIC_DRAW);
var loc=gl.getAttribLocation(pr,'p');gl.enableVertexAttribArray(loc);gl.vertexAttribPointer(loc,2,gl.FLOAT,false,0,0);
var tex=gl.createTexture();gl.bindTexture(gl.TEXTURE_2D,tex);
[gl.TEXTURE_WRAP_S,gl.TEXTURE_WRAP_T].forEach(function(k){gl.texParameteri(gl.TEXTURE_2D,k,gl.CLAMP_TO_EDGE)});
gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.LINEAR);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MAG_FILTER,gl.LINEAR);
gl.clearColor(0,0,0,0);
var dead=false,started=false,inview=true,last=-1,shown=false;
function fail(){if(dead)return;dead=true;try{v.pause()}catch(e){}box.classList.remove('live');cv.style.display='none'}
cv.addEventListener('webglcontextlost',function(e){e.preventDefault();fail()});
function size(){var dpr=Math.min(window.devicePixelRatio||1,2);var w=Math.min(1200,Math.max(320,Math.round(box.clientWidth*dpr)));cv.width=w;cv.height=Math.round(w*842/1200);gl.viewport(0,0,cv.width,cv.height);last=-1}
size();window.addEventListener('resize',size);
v.muted=true;v.defaultMuted=true;v.loop=true;v.playsInline=true;
function tick(){
  if(dead)return;requestAnimationFrame(tick);
  if(!started||v.readyState<2||v.seeking)return;
  var ct=v.currentTime;if(ct===last)return;
  try{gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,gl.RGBA,gl.UNSIGNED_BYTE,v)}catch(e){fail();return}
  gl.clear(gl.COLOR_BUFFER_BIT);gl.drawArrays(gl.TRIANGLE_STRIP,0,4);last=ct;
  if(!shown){shown=true;box.classList.add('live')}
}
function play(){var p=v.play();if(p&&p.catch)p.catch(function(){if(!shown)fail()})}
function begin(){if(started)return;started=true;try{v.currentTime=START}catch(e){}play();requestAnimationFrame(tick)}
v.addEventListener('error',function(){if(!shown)fail()},true);
if(v.readyState>=2)begin();else{v.addEventListener('loadeddata',begin,{once:true});v.addEventListener('canplay',begin,{once:true});if(v.networkState===0){try{v.load()}catch(e){fail()}}}
setTimeout(function(){if(!shown&&!started)fail()},15000);
if('IntersectionObserver' in window)new IntersectionObserver(function(es){inview=es[0].isIntersecting;if(!started||dead)return;inview?play():v.pause()},{rootMargin:'150px'}).observe(box);
document.addEventListener('visibilitychange',function(){if(!started||dead)return;document.hidden?v.pause():(inview&&play())});
})();
