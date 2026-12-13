/* Spinning disco balls: each <img class="ball"> in a [data-disco] section is redrawn as a real 3-D mirror ball
   (lat/long tiles rotating about a tilted vertical axis, fixed key light, facet glints) on one WebGL canvas per section.
   The <img> elements stay as the layout source and as the fallback (no WebGL / reduced motion). */
(function(){
var reduce=window.matchMedia&&matchMedia('(prefers-reduced-motion: reduce)').matches;
if(reduce)return;
var VS='attribute vec2 q;uniform vec2 res;uniform vec3 b;varying vec2 p;void main(){p=q;vec2 px=b.xy+q*b.z;vec2 c=px/res*2.-1.;gl_Position=vec4(c.x,-c.y,0.,1.);}';
var FS=[
'precision highp float;varying vec2 p;uniform vec3 b;uniform float spin,tilt,seed,mode,shA,dpr;uniform vec3 shC;',
'float h(vec2 v){return fract(sin(dot(v,vec2(127.1,311.7))+seed*17.3)*43758.5453);}',
'void main(){',
' if(mode>.5){', // soft drop shadow (premultiplied)
'  float d=length(p);float a=shA*(1.-smoothstep(.62,1.,d));a*=a>0.?1.:0.;gl_FragColor=vec4(shC*a,a);return;}',
' float d=length(p);float rpx=b.z;float aa=1.6/rpx;',
' if(d>1.)discard;',
' vec3 n=vec3(p.x,-p.y,sqrt(max(0.,1.-d*d)));',
' float ct=cos(tilt),st=sin(tilt);vec3 m=vec3(n.x,ct*n.y-st*n.z,st*n.y+ct*n.z);',
' float R=27.;float lat=asin(clamp(m.y,-1.,1.));float lon=atan(m.x,m.z)+spin;',
' float rv=(lat/3.14159265+.5)*R;float ri=floor(rv);float fv=fract(rv);',
' float C=88.;float cv=lon/6.2831853*C;float ci=floor(cv);float fu=fract(cv);',
' float ci2=mod(ci,C);vec2 id=vec2(ci2,ri);float hh=h(id),h2=h(id+31.7);',
' float latc=((ri+.5)/R-.5)*3.14159265;float lonc=(ci+.5)/C*6.2831853-spin;',
' vec3 tm=vec3(cos(latc)*sin(lonc),sin(latc),cos(latc)*cos(lonc));',
' vec3 tn=vec3(tm.x,ct*tm.y+st*tm.z,-st*tm.y+ct*tm.z);', // back to view space
' vec3 L=normalize(vec3(-.55,.6,.62));vec3 V=vec3(0.,0.,1.);vec3 rf=reflect(-V,tn);',
' float dif=max(dot(tn,L),0.);',
' float g=.50+.36*hh;',
' float env=.5+.5*sin(dot(rf,vec3(5.3,7.9,3.1))+h2*6.2831);',
' vec3 col=vec3(g*(.42+.62*dif)+.12*env*dif);',
' col=mix(col,col*vec3(.93,.95,1.04),.6);',
' float glow=pow(max(dot(n,L),0.),6.);col+=vec3(.78,.82,.92)*glow*.42;',
' float spec=pow(max(dot(rf,L),0.),40.);float spec2=pow(max(dot(rf,normalize(vec3(.7,.2,.7))),0.),90.);',
' float bright=step(.93,hh);col=mix(col,vec3(.97,.98,1.),bright*(.45+.55*dif));',
' col+=vec3(1.)*(spec*.9+spec2*.5);',
' float tw=rpx*6.2831853/C*max(m.z,.04);float th=rpx*3.14159265/R*max(cos(lat),.04);',
' float eu=min(fu,1.-fu)*tw,ev=min(fv,1.-fv)*th;float gw=.42*dpr;',
' float grout=1.-smoothstep(gw*.5,gw*1.6,min(eu,ev));',
' col=mix(col,vec3(.16,.16,.19),grout*.7);',
' float rim=smoothstep(.80,1.,d);col*=1.-.45*rim*(.45+.55*(p.x*.5+p.y*.5+.5));',
' float ol=smoothstep(1.-2.2*aa,1.-.6*aa,d);col=mix(col,vec3(.09,.09,.11),ol*.9);',
' float a=1.-smoothstep(1.-aa,1.,d);gl_FragColor=vec4(col*a,a);',
'}'].join('\n');
function setup(sec){
  var imgs=[].slice.call(sec.querySelectorAll('img.ball'));if(!imgs.length)return;
  var cv=document.createElement('canvas');cv.className='disco-gl';cv.setAttribute('aria-hidden','true');
  var gl=null;try{gl=cv.getContext('webgl',{alpha:true,premultipliedAlpha:true,antialias:false,depth:false,stencil:false})}catch(e){}
  if(!gl)return;
  function sh(t,s){var o=gl.createShader(t);gl.shaderSource(o,s);gl.compileShader(o);if(!gl.getShaderParameter(o,gl.COMPILE_STATUS)){console.warn(gl.getShaderInfoLog(o));return null}return o}
  var vs=sh(gl.VERTEX_SHADER,VS),fs=sh(gl.FRAGMENT_SHADER,FS);if(!vs||!fs)return;
  var pr=gl.createProgram();gl.attachShader(pr,vs);gl.attachShader(pr,fs);gl.linkProgram(pr);if(!gl.getProgramParameter(pr,gl.LINK_STATUS))return;
  gl.useProgram(pr);
  var buf=gl.createBuffer();gl.bindBuffer(gl.ARRAY_BUFFER,buf);gl.bufferData(gl.ARRAY_BUFFER,new Float32Array([-1,-1,1,-1,-1,1,1,1]),gl.STATIC_DRAW);
  var lq=gl.getAttribLocation(pr,'q');gl.enableVertexAttribArray(lq);gl.vertexAttribPointer(lq,2,gl.FLOAT,false,0,0);
  var U={};['res','b','spin','tilt','seed','mode','shA','shC','dpr'].forEach(function(k){U[k]=gl.getUniformLocation(pr,k)});
  gl.enable(gl.BLEND);gl.blendFunc(gl.ONE,gl.ONE_MINUS_SRC_ALPHA);gl.clearColor(0,0,0,0);
  var dark=sec.hasAttribute('data-disco-dark');
  var shC=dark?[0,0,0]:[74/255,20/255,30/255];
  var extra=+(sec.getAttribute('data-disco-overflow')||0);
  sec.appendChild(cv);
  var balls=[],W=0,H=0,dpr=1,ox=0,oy=0;
  imgs.forEach(function(im,i){
    var tr=getComputedStyle(im).transform,rot=0;
    if(tr&&tr!=='none'){var mm=tr.match(/matrix\(([^)]+)\)/);if(mm){var v=mm[1].split(',').map(parseFloat);rot=Math.atan2(v[1],v[0])}}
    balls.push({im:im,front:im.classList.contains('front'),seed:i*1.37+.3,tilt:.06+.05*Math.sin(i*2.1),
      speed:(.30+.06*Math.sin(i*1.7)),ph:i*.9})
  });
  balls.sort(function(a,b){return (a.front?1:0)-(b.front?1:0)});
  function layout(){
    var sr=sec.getBoundingClientRect();dpr=Math.min(window.devicePixelRatio||1,2);
    W=sec.clientWidth;H=sec.offsetHeight+extra;
    cv.style.width=W+'px';cv.style.height=H+'px';cv.width=Math.round(W*dpr);cv.height=Math.round(H*dpr);gl.viewport(0,0,cv.width,cv.height);
    balls.forEach(function(B){
      var r=B.im.getBoundingClientRect();var s=B.im.offsetWidth;
      B.x=r.left+r.width/2-sr.left;B.y=r.top+r.height/2-sr.top;B.r=s/2*.995;
      B.front?(B.sy=22*s/205,B.sa=.45):(B.sy=16*s/205,B.sa=.34);if(dark){B.sa=.42}
    });
  }
  var t0=performance.now(),running=false,inview=true,first=true;
  function draw(now){
    var t=(now-t0)/1000;
    gl.clear(gl.COLOR_BUFFER_BIT);gl.uniform2f(U.res,cv.width,cv.height);gl.uniform1f(U.dpr,dpr);gl.uniform3fv(U.shC,shC);
    balls.forEach(function(B){
      gl.uniform1f(U.seed,B.seed);gl.uniform1f(U.tilt,B.tilt);gl.uniform1f(U.spin,B.ph+t*B.speed);
      gl.uniform1f(U.mode,1);gl.uniform1f(U.shA,B.sa);
      gl.uniform3f(U.b,B.x*dpr,(B.y+B.sy)*dpr,B.r*1.18*dpr);gl.drawArrays(gl.TRIANGLE_STRIP,0,4);
      gl.uniform1f(U.mode,0);gl.uniform3f(U.b,B.x*dpr,B.y*dpr,B.r*dpr);gl.drawArrays(gl.TRIANGLE_STRIP,0,4);
    });
    if(first){first=false;sec.classList.add('gl-on')}
  }
  function loop(now){if(!running)return;draw(now);requestAnimationFrame(loop)}
  function start(){if(running||!inview||document.hidden)return;running=true;requestAnimationFrame(loop)}
  function stop(){running=false}
  layout();draw(performance.now());start();
  var rt;function re(){clearTimeout(rt);rt=setTimeout(function(){layout();draw(performance.now())},60)}
  window.addEventListener('resize',re);if(window.ResizeObserver)new ResizeObserver(re).observe(sec);
  if(document.fonts&&document.fonts.ready)document.fonts.ready.then(re);
  if('IntersectionObserver' in window)new IntersectionObserver(function(es){inview=es[0].isIntersecting;inview?start():stop()},{rootMargin:'200px'}).observe(sec);
  document.addEventListener('visibilitychange',function(){document.hidden?stop():start()});
  cv.addEventListener('webglcontextlost',function(e){e.preventDefault();stop();sec.classList.remove('gl-on');cv.style.display='none'});
}
function init(){[].forEach.call(document.querySelectorAll('[data-disco]'),setup)}
if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',init);else init();
})();
