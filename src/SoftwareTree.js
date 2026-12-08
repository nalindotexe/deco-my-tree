// Canvas 2D renderer of the same orbiting 3D scene for browsers without WebGL.
// All objects use world-space coordinates; the camera rotates around the tree.
const TAU=Math.PI*2;
const clamp=(v,a,b)=>Math.max(a,Math.min(b,v));
const rng=(seed)=>()=>((seed=(Math.imul(seed,1664525)+1013904223)>>>0)/4294967296);
const add=(a,b)=>a.map((v,i)=>v+b[i]);
const sub=(a,b)=>a.map((v,i)=>v-b[i]);
const mul=(a,k)=>a.map(v=>v*k);
const dot=(a,b)=>a.reduce((s,v,i)=>s+v*b[i],0);
const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
const unit=a=>mul(a,1/Math.hypot(...a));
const polar=(r,y,a)=>[r*Math.cos(a),y,r*Math.sin(a)];
const pineRadius=y=>Math.max(.15,2.2*(1-(y-.43)/5.45));
const rgb=(r,g,b)=>`rgb(${r|0},${g|0},${b|0})`;
function pathPoly(ctx,p){ctx.beginPath();p.forEach(([x,y],i)=>i?ctx.lineTo(x,y):ctx.moveTo(x,y));ctx.closePath()}
function starPath(ctx,x,y,r,n=5){ctx.beginPath();for(let j=0;j<n*2;j++){const a=-Math.PI/2+j*Math.PI/n;const radius=j%2?r*.45:r;const u=x+radius*Math.cos(a),v=y+radius*Math.sin(a);j?ctx.lineTo(u,v):ctx.moveTo(u,v)}ctx.closePath()}
function paintOrnament(ctx,x,y,r,kind,color){
  ctx.save();ctx.translate(x,y);ctx.scale(r/18,r/18);ctx.shadowColor='#001820b0';ctx.shadowBlur=4;ctx.shadowOffsetY=2;
  const grad=ctx.createLinearGradient(-15,-18,15,18);grad.addColorStop(0,'#fff5df');grad.addColorStop(.27,color);grad.addColorStop(1,'#183938');
  ctx.fillStyle=grad;ctx.strokeStyle='#fff7dd66';ctx.lineWidth=.8;
  switch(kind){
    case 'star':starPath(ctx,0,0,18);ctx.fill();ctx.stroke();break;
    case 'heart':ctx.beginPath();ctx.moveTo(0,17);ctx.bezierCurveTo(-31,-4,-16,-26,0,-11);ctx.bezierCurveTo(16,-26,31,-4,0,17);ctx.fill();ctx.stroke();break;
    case 'gift':ctx.fillRect(-14,-13,28,29);ctx.fillRect(-16,-16,32,6);ctx.fillStyle='#f6d994';ctx.fillRect(-3,-16,6,32);ctx.fillRect(-15,-2,30,5);ctx.strokeStyle='#f6d994';ctx.lineWidth=3;ctx.beginPath();ctx.ellipse(-6,-17,7,4,-.5,0,TAU);ctx.ellipse(6,-17,7,4,.5,0,TAU);ctx.stroke();break;
    case 'bell':ctx.beginPath();ctx.moveTo(-5,-16);ctx.bezierCurveTo(-15,-12,-8,5,-19,12);ctx.quadraticCurveTo(0,20,19,12);ctx.bezierCurveTo(8,5,15,-12,5,-16);ctx.closePath();ctx.fill();ctx.stroke();ctx.fillStyle='#f4d391';ctx.beginPath();ctx.arc(0,16,4,0,TAU);ctx.fill();break;
    case 'snowflake':ctx.shadowBlur=6;ctx.shadowColor=color;ctx.strokeStyle=color;ctx.lineWidth=3;ctx.lineCap='round';for(let j=0;j<6;j++){ctx.save();ctx.rotate(j*Math.PI/3);ctx.beginPath();ctx.moveTo(0,0);ctx.lineTo(0,-18);ctx.moveTo(-5,-11);ctx.lineTo(0,-7);ctx.lineTo(5,-11);ctx.stroke();ctx.restore()}break;
    case 'candy':ctx.lineWidth=9;ctx.strokeStyle='#fffae8';ctx.lineCap='round';ctx.beginPath();ctx.moveTo(-5,18);ctx.lineTo(-5,-6);ctx.bezierCurveTo(-5,-24,15,-22,15,-8);ctx.stroke();ctx.strokeStyle=color;ctx.lineWidth=7;ctx.setLineDash([5,6]);ctx.stroke();ctx.setLineDash([]);break;
    case 'lantern':ctx.shadowBlur=16;ctx.shadowColor=color;ctx.fillStyle=color;ctx.beginPath();ctx.roundRect(-10,-13,20,28,4);ctx.fill();ctx.shadowBlur=0;ctx.strokeStyle='#ffe3a2';ctx.lineWidth=2;ctx.strokeRect(-10,-13,20,28);ctx.beginPath();ctx.moveTo(0,-13);ctx.lineTo(0,15);ctx.stroke();ctx.fillStyle='#ddba72';ctx.fillRect(-13,-16,26,5);ctx.fillRect(-13,14,26,4);break;
    default:{const bulb=ctx.createRadialGradient(-6,-8,1,2,4,21);bulb.addColorStop(0,'#fff8de');bulb.addColorStop(.22,color);bulb.addColorStop(.75,color);bulb.addColorStop(1,'#143d40');ctx.fillStyle=bulb;ctx.beginPath();ctx.arc(0,0,16,0,TAU);ctx.fill();ctx.strokeStyle='#fce3a3a0';ctx.lineWidth=1.2;ctx.beginPath();ctx.ellipse(0,2,15,4,0,0,TAU);ctx.stroke()}
  }
  ctx.shadowBlur=0;ctx.fillStyle='#dfbf7c';ctx.fillRect(-4,-19,8,4);ctx.strokeStyle='#f7df9e';ctx.lineWidth=1.2;ctx.beginPath();ctx.arc(0,-21,3,0,TAU);ctx.stroke();ctx.restore();
}
export function createSoftwareTree(container,onSelect,colors){
  const canvas=document.createElement('canvas');const ctx=canvas.getContext('2d');
  if(!ctx)return null;
  canvas.setAttribute('aria-label','Interactive 3D Christmas tree. Drag to rotate, scroll or pinch to zoom.');container.appendChild(canvas);
  let w=1,h=1,dpr=1;
  const resize=()=>{w=container.clientWidth;h=container.clientHeight;dpr=Math.min(1.7,devicePixelRatio||1);canvas.width=w*dpr;canvas.height=h*dpr;canvas.style.width=w+'px';canvas.style.height=h+'px'};
  const observer=new ResizeObserver(resize);observer.observe(container);resize();
  const random=rng(2026);
  const branchFaces=[],twigLines=[],garland=[],bulbs=[],forest=[],mountains=[],sky=[],snow=[];
  // Every bough is a shaded triangular volume. Add fine needles for an irregular silhouette.
  for(let tier=0;tier<22;tier++){
    const y=.73+tier*.214,r=pineRadius(y);
    const count=Math.round(17-tier*.42);
    for(let j=0;j<count;j++){
      const a=j*TAU/count+tier*2.399+random()*.14;
      const root=polar(r*.15,y+.34,a),tip=polar(r*(.96+random()*.12),y-.07,a);
      const side=[-Math.sin(a),0,Math.cos(a)];const middle=add(mul(root,.38),mul(tip,.62));
      const wide=.17+r*.12,top=add(middle,[0,.16+r*.025,0]);
      const l=add(middle,mul(side,wide)),rr=add(middle,mul(side,-wide)),lower=add(middle,[0,-.12,0]);
      const tone=38+random()*23;
      for(const [vs,k] of [[[root,l,top],.83],[[top,l,tip],1.1],[[top,tip,rr],.88],[[root,top,rr],.7],[[tip,l,lower],.64],[[tip,lower,rr],.55]]){
        branchFaces.push({vs,center:mul(vs.reduce(add,[0,0,0]),1/3),color:rgb(tone*.53*k,tone*1.58*k,tone*1.15*k)});
      }
      for(let n=0;n<10;n++){
        const q=.35+n*.061,base=add(mul(root,1-q),mul(tip,q));
        for(let sign of [-1,1]){
          const length=(.18+r*.12)*(1-q*.42)*(0.7+random()*.45);
          const end=add(add(base,mul(side,sign*length)),[Math.cos(a)*.11,-.028,Math.sin(a)*.11]);
          twigLines.push({a:base,b:end,center:end,color:rgb(35+random()*24,92+random()*38,67+random()*23)});
        }
      }
    }
  }
  for(let i=0;i<=360;i++){const t=i/360,y=.78+t*4.34,a=t*TAU*5.2,point=polar(pineRadius(y)+.06,y,a);garland.push(point);if(i%4===0)bulbs.push({p:point,color:i%12===0?'#ffe2a0':i%20===0?'#ffaaa3':'#d5efed',phase:random()*TAU})}
  for(let i=0;i<54;i++){const a=i*TAU/54+random()*.08;forest.push({base:polar(12.5+random()*21,0,a),height:2+random()*5,shade:random()})}
  for(let i=0;i<25;i++){const a=i*TAU/25;mountains.push({base:polar(27+random()*8,0,a),height:4+random()*7,width:5+random()*5})}
  for(let i=0;i<270;i++){const a=random()*TAU;sky.push({p:polar(38+random()*10,4+random()*40,a),s:.35+random()*1.2,a:.25+random()*.65})}
  for(let i=0;i<150;i++)snow.push({p:[(random()-.5)*30,random()*11,(random()-.5)*30],speed:.25+random()*.85});
  let yaw=.94,pitch=.10,dist=11.4,targetYaw=yaw,targetPitch=pitch,targetDist=dist;
  let messages=[],ornaments=[],hits=[],raf,prev=performance.now(),lastRender=0,drag=null,touches=new Map(),pinch=null;
  const controls={autoRotate:false};
  function setOrnaments(list){
    messages=list;
    const sorted=[...list].sort((a,b)=>String(a.createdAt||'').localeCompare(String(b.createdAt||''))||String(a.id).localeCompare(String(b.id)));
    const scale=Math.min(1,Math.max(.42,Math.sqrt(44/Math.max(44,sorted.length))));
    ornaments=sorted.map((msg,i)=>{const a=i*2.399963229728653+.62,y=.95+((i*.4142135623730951+.27)%1)*3.48;return {msg,p:polar(pineRadius(y)+.19*scale,y,a),scale}});
  }
  function reset(){targetYaw=.94;targetPitch=.10;targetDist=11.4}
  function pointerDown(e){canvas.setPointerCapture(e.pointerId);touches.set(e.pointerId,[e.clientX,e.clientY]);if(touches.size===2){const [a,b]=[...touches.values()];pinch={length:Math.hypot(a[0]-b[0],a[1]-b[1]),dist:targetDist};drag=null;return}drag={x:e.clientX,y:e.clientY,lastX:e.clientX,lastY:e.clientY,moved:false}}
  function pointerMove(e){if(!touches.has(e.pointerId))return;touches.set(e.pointerId,[e.clientX,e.clientY]);if(touches.size===2&&pinch){const [a,b]=[...touches.values()];targetDist=clamp(pinch.dist*pinch.length/Math.max(1,Math.hypot(a[0]-b[0],a[1]-b[1])),8,22);return}if(!drag)return;const dx=e.clientX-drag.lastX,dy=e.clientY-drag.lastY;if(Math.hypot(e.clientX-drag.x,e.clientY-drag.y)>5)drag.moved=true;targetYaw-=dx*.008;targetPitch=clamp(targetPitch+dy*.004,-.11,.84);drag.lastX=e.clientX;drag.lastY=e.clientY}
  function pointerUp(e){touches.delete(e.pointerId);if(touches.size<2)pinch=null;if(drag&&!drag.moved&&e.type==='pointerup'){const rect=canvas.getBoundingClientRect(),x=e.clientX-rect.left,y=e.clientY-rect.top;const hit=hits.find(hit=>Math.hypot(x-hit.x,y-hit.y)<hit.r+5);if(hit)onSelect(hit.id)}drag=null}
  function wheel(e){e.preventDefault();targetDist=clamp(targetDist*(1+e.deltaY*.0012),8,22)}
  canvas.addEventListener('pointerdown',pointerDown);canvas.addEventListener('pointermove',pointerMove);canvas.addEventListener('pointerup',pointerUp);canvas.addEventListener('pointercancel',pointerUp);canvas.addEventListener('wheel',wheel,{passive:false});
  function render(now){
    raf=requestAnimationFrame(render);
    if(now-lastRender<32||!w||!h)return;
    const dt=Math.min(.08,(now-prev)/1000);prev=now;lastRender=now;
    if(controls.autoRotate&&!drag)targetYaw+=dt*.21;
    yaw+=(targetYaw-yaw)*.16;pitch+=(targetPitch-pitch)*.16;dist+=(targetDist-dist)*.17;
    const target=[0,2.81,0],cam=add(target,[Math.sin(yaw)*Math.cos(pitch)*dist,Math.sin(pitch)*dist,Math.cos(yaw)*Math.cos(pitch)*dist]);
    const forward=unit(sub(target,cam)),right=unit(cross(forward,[0,1,0])),up=unit(cross(right,forward));
    const f=Math.min(h*1.35,w*2.1),cy=h*.51;
    const projection=p=>{const delta=sub(p,cam),z=dot(delta,forward);if(z<.15)return null;const s=f/z;return {x:w/2+dot(delta,right)*s,y:cy-dot(delta,up)*s,z,s}};
    const p2=p=>{const a=projection(p);return a&&[a.x,a.y]};
    const poly=(points,fill,stroke=null)=>{const p=points.map(p2);if(p.some(x=>!x))return;pathPoly(ctx,p);ctx.fillStyle=fill;ctx.fill();if(stroke){ctx.strokeStyle=stroke;ctx.lineWidth=.65;ctx.stroke()}};
    ctx.setTransform(dpr,0,0,dpr,0,0);
    const horizon=clamp(cy+Math.tan(pitch)*f,0,h);
    const skyGradient=ctx.createLinearGradient(0,0,0,h);
    skyGradient.addColorStop(0,'#07192e');skyGradient.addColorStop(.50,'#245265');skyGradient.addColorStop(1,'#b4cdd3');
    ctx.fillStyle=skyGradient;ctx.fillRect(0,0,w,h);
    // Star field is anchored in the world, not on top of the screen.
    for(const s of sky){const p=projection(s.p);if(!p||p.y>horizon-40)continue;ctx.globalAlpha=s.a;ctx.fillStyle='#e9f6ff';ctx.beginPath();ctx.arc(p.x,p.y,s.s,0,TAU);ctx.fill()}
    ctx.globalAlpha=1;
    const aurora=ctx.createRadialGradient(w*.48,horizon-30,0,w*.48,horizon-30,w*.55);aurora.addColorStop(0,'#7dbfa61e');aurora.addColorStop(1,'#7dbfa600');ctx.fillStyle=aurora;ctx.fillRect(0,0,w,h);
    // Distant mountain silhouettes and snowy ridges project at actual world distance.
    for(const m of mountains.filter(m=>projection(m.base)).sort((a,b)=>projection(b.base).z-projection(a.base).z)){
      const b=projection(m.base);if(!b||b.z<6)continue;
      const top=projection(add(m.base,[0,m.height,0]));if(!top)continue;const half=m.width*b.s;
      ctx.fillStyle='#284b5c';pathPoly(ctx,[[b.x-half,b.y+8],[top.x,top.y],[b.x+half,b.y+8]]);ctx.fill();
      ctx.fillStyle='#7299a7';pathPoly(ctx,[[top.x,top.y],[top.x+half*.28,top.y+(b.y-top.y)*.28],[top.x+half*.05,top.y+(b.y-top.y)*.24],[top.x-half*.16,top.y+(b.y-top.y)*.34]]);ctx.fill();
    }
    const groundGradient=ctx.createLinearGradient(0,horizon-20,0,h);groundGradient.addColorStop(0,'#7298a4');groundGradient.addColorStop(1,'#a5c8d1');ctx.fillStyle=groundGradient;ctx.fillRect(0,horizon-1,w,h-horizon+1);
    for(const t of forest.filter(t=>projection(t.base)).sort((a,b)=>projection(b.base).z-projection(a.base).z)){
      const p=projection(t.base);if(!p||p.z<3.5)continue;
      for(let j=0;j<4;j++){
        const y=t.height*(.21+j*.21),top=projection(add(t.base,[0,y+t.height*.39,0])),b=projection(add(t.base,[0,y-t.height*.14,0]));
        if(!top||!b)continue;const ww=t.height*(.27-j*.047)*b.s;
        ctx.fillStyle=t.shade>.4?'#1b4650':'#285864';pathPoly(ctx,[[top.x,top.y],[b.x-ww,b.y],[b.x+ww,b.y]]);ctx.fill();
        ctx.fillStyle='#b8d3d18c';pathPoly(ctx,[[top.x,top.y],[b.x-ww*.75,b.y-2],[b.x-ww*.46,b.y-6],[top.x+ww*.10,top.y+12]]);ctx.fill();
      }
    }
    // Snow-covered display island, ground contact shadow and trunk.
    const ringPoints=Array.from({length:70},(_,j)=>polar(2.56,.065,j*TAU/70));poly(ringPoints,'#cee1df','#b0cbcb');
    poly(Array.from({length:55},(_,j)=>polar(2.16,.08,j*TAU/55)),'#7eaaa7');
    const shadowCenter=projection([0,.10,0]);
    if(shadowCenter){const shadow=ctx.createRadialGradient(shadowCenter.x,shadowCenter.y,0,shadowCenter.x,shadowCenter.y,2.1*shadowCenter.s);shadow.addColorStop(0,'#1b474caa');shadow.addColorStop(1,'#1b474c00');ctx.save();ctx.translate(shadowCenter.x,shadowCenter.y);ctx.scale(1,.22+pitch*.37);ctx.translate(-shadowCenter.x,-shadowCenter.y);ctx.fillStyle=shadow;ctx.beginPath();ctx.arc(shadowCenter.x,shadowCenter.y,2.1*shadowCenter.s,0,TAU);ctx.fill();ctx.restore()}
    for(let j=0;j<10;j++){let a=j*TAU/10,b=(j+1)*TAU/10;poly([polar(.26,.12,a),polar(.26,.12,b),polar(.17,.98,b),polar(.17,.98,a)],j%2?'#5b4232':'#735239')}
    // Painter's algorithm sorts tree bough volumes, needle lines, garland and ornaments
    // together so the back of the tree correctly disappears as the camera rotates.
    const draw=[];
    for(const face of branchFaces){const p=projection(face.center);if(p)draw.push({kind:'face',z:p.z,face})}
    for(const line of twigLines){const p=projection(line.center);if(p)draw.push({kind:'twig',z:p.z,line})}
    for(let i=1;i<garland.length;i++){const p=projection(garland[i]);if(p)draw.push({kind:'garland',z:p.z,a:garland[i-1],b:garland[i]})}
    for(const bulb of bulbs){const p=projection(bulb.p);if(p)draw.push({kind:'bulb',z:p.z,p,bulb})}
    for(const orn of ornaments){const p=projection(orn.p);if(p)draw.push({kind:'ornament',z:p.z-.09,p,orn})}
    draw.sort((a,b)=>b.z-a.z);
    hits=[];
    for(const item of draw){
      if(item.kind==='face'){poly(item.face.vs,item.face.color);continue}
      if(item.kind==='twig'||item.kind==='garland'){const a=projection(item.line?.a||item.a),b=projection(item.line?.b||item.b);if(!a||!b)continue;ctx.beginPath();ctx.moveTo(a.x,a.y);ctx.lineTo(b.x,b.y);ctx.strokeStyle=item.line?.color||'#d9bc7a';ctx.lineWidth=item.kind==='twig'?Math.max(.55,b.s*.009):Math.max(.8,b.s*.018);ctx.stroke();continue}
      if(item.kind==='bulb'){const {p,bulb}=item;const glow=2.5+Math.sin(now*.0016+bulb.phase)*1.35;ctx.save();ctx.shadowBlur=9+glow;ctx.shadowColor=bulb.color;ctx.fillStyle=bulb.color;ctx.globalAlpha=.75+Math.sin(now*.0016+bulb.phase)*.2;ctx.beginPath();ctx.arc(p.x,p.y,Math.max(1.7,p.s*.041),0,TAU);ctx.fill();ctx.restore();continue}
      const {p,orn}=item,r=p.s*.205*orn.scale;
      paintOrnament(ctx,p.x,p.y,r,orn.msg.ornament||'ball',colors[orn.msg.color]||colors.red);
      // Only count forward-facing ornaments as hit targets.
      if(dot([orn.p[0],0,orn.p[2]],[cam[0],0,cam[2]])>0)hits.unshift({x:p.x,y:p.y,r,id:orn.msg.id});
    }
    const star=projection([0,5.54,0]);
    if(star){ctx.save();ctx.shadowBlur=28;ctx.shadowColor='#ffd47a';const g=ctx.createLinearGradient(star.x-15,star.y-20,star.x+16,star.y+20);g.addColorStop(0,'#fff5c6');g.addColorStop(.5,'#eac16c');g.addColorStop(1,'#9c672c');ctx.fillStyle=g;starPath(ctx,star.x,star.y,star.s*.40);ctx.fill();ctx.shadowBlur=0;ctx.strokeStyle='#fff1ab';ctx.lineWidth=1;ctx.stroke();ctx.restore()}
    for(const flake of snow){flake.p[1]-=dt*flake.speed;flake.p[0]+=.14*dt;if(flake.p[1]<0)flake.p[1]=11;const p=projection(flake.p);if(!p||p.z<1||p.x<0||p.x>w||p.y<0||p.y>h)continue;ctx.fillStyle='#effcffbb';ctx.beginPath();ctx.arc(p.x,p.y,clamp(p.s*.024,.6,3.4),0,TAU);ctx.fill()}
    const vignette=ctx.createRadialGradient(w/2,h*.48,Math.min(w,h)*.19,w/2,h*.48,Math.max(w,h)*.74);vignette.addColorStop(0,'#051b2400');vignette.addColorStop(1,'#04172477');ctx.fillStyle=vignette;ctx.fillRect(0,0,w,h);
  }
  raf=requestAnimationFrame(render);
  return {setOrnaments,controls,reset,cleanup(){cancelAnimationFrame(raf);observer.disconnect();canvas.remove()}};
}
