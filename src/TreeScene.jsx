import React, { useEffect, useRef, useState } from 'react';
import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { createSoftwareTree } from './SoftwareTree';

export const ORNAMENTS = [
  { id: 'ball', label: 'Bauble', glyph: '●' },
  { id: 'star', label: 'Star', glyph: '★' },
  { id: 'heart', label: 'Heart', glyph: '♥' },
  { id: 'gift', label: 'Present', glyph: '🎁' },
  { id: 'bell', label: 'Bell', glyph: '🔔' },
  { id: 'snowflake', label: 'Snowflake', glyph: '❄' },
  { id: 'candy', label: 'Candy cane', glyph: '🍭' },
  { id: 'lantern', label: 'Lantern', glyph: '✦' },
];
export const COLORS = { red: '#dc4554', gold: '#ecc267', green: '#40b997', blue: '#5e96ea', purple: '#aa85d9', silver: '#dbeaf0' };

function seeded(seed = 42) {
  let n = seed >>> 0;
  return () => ((n = (Math.imul(n, 1664525) + 1013904223) >>> 0) / 4294967296);
}

const Y = new THREE.Vector3(0, 1, 0);
function mesh(geometry, material, parent) {
  const m = new THREE.Mesh(geometry, material);
  parent.add(m);
  return m;
}
function shapeGeometry(points, depth=.09) {
  const shape = new THREE.Shape();
  points.forEach(([x,y], i) => i ? shape.lineTo(x,y) : shape.moveTo(x,y));
  shape.closePath();
  return new THREE.ExtrudeGeometry(shape, { depth, bevelEnabled: true, bevelThickness: .025, bevelSize: .025, bevelSegments: 2, steps: 1 });
}
function starGeometry(radius=.26, inner=.12, depth=.08) {
  return shapeGeometry(Array.from({length:10}, (_,i) => {
    const a = Math.PI/2 + i*Math.PI/5;
    return [Math.cos(a)*(i%2?inner:radius), Math.sin(a)*(i%2?inner:radius)];
  }), depth);
}
function cylinderBetween(a,b,r,mat,parent) {
  const d = b.clone().sub(a);
  const m=mesh(new THREE.CylinderGeometry(r,r,d.length(),7),mat,parent);
  m.position.copy(a).add(b).multiplyScalar(.5);
  m.quaternion.setFromUnitVectors(Y,d.normalize());
  return m;
}
function makeOrnament(kind, color) {
  const g = new THREE.Group();
  const tint = new THREE.Color(COLORS[color] || COLORS.red);
  const m = new THREE.MeshStandardMaterial({color:tint,metalness:.45,roughness:.27,emissive:tint.clone().multiplyScalar(.09)});
  const brass = new THREE.MeshStandardMaterial({color:0xeac77b,metalness:.7,roughness:.25});
  const white = new THREE.MeshStandardMaterial({color:0xfff5dc,roughness:.35,metalness:.15});
  let top=.24;
  switch(kind) {
    case 'star': mesh(starGeometry(.25,.115),m,g); break;
    case 'heart': {
      const s = new THREE.Shape();s.moveTo(0,-.23);s.bezierCurveTo(-.42,.015,-.25,.38,0,.18);s.bezierCurveTo(.25,.38,.42,.015,0,-.23);
      mesh(new THREE.ExtrudeGeometry(s,{depth:.085,bevelEnabled:true,bevelSize:.025,bevelThickness:.025,bevelSegments:2}),m,g);break;
    }
    case 'gift': {
      mesh(new THREE.BoxGeometry(.38,.38,.38),m,g);
      mesh(new THREE.BoxGeometry(.43,.065,.43),m,g).position.y=.205;
      mesh(new THREE.BoxGeometry(.075,.43,.402),brass,g);
      mesh(new THREE.BoxGeometry(.402,.43,.075),brass,g);
      mesh(new THREE.TorusGeometry(.075,.022,7,18),brass,g).position.set(-.065,.28,0);
      mesh(new THREE.TorusGeometry(.075,.022,7,18),brass,g).position.set(.065,.28,0);
      top=.34;break;
    }
    case 'bell': {
      const pts=[[.03,.24],[.085,.23],[.12,.15],[.155,.045],[.18,-.09],[.225,-.16],[.23,-.21],[.205,-.22]].map(([x,y])=>new THREE.Vector2(x,y));
      mesh(new THREE.LatheGeometry(pts,24),m,g);
      mesh(new THREE.SphereGeometry(.061,12,10),brass,g).position.y=-.22;break;
    }
    case 'snowflake': {
      for(let i=0;i<6;i++){
        const a=i*Math.PI/3;const dir=new THREE.Vector3(Math.sin(a),Math.cos(a),0);
        cylinderBetween(new THREE.Vector3(),dir.clone().multiplyScalar(.25),.026,m,g);
        for(const sign of [-1,1]){
          const start=dir.clone().multiplyScalar(.145);
          const end=start.clone().add(new THREE.Vector3(Math.sin(a+sign*.85),Math.cos(a+sign*.85),0).multiplyScalar(.105));
          cylinderBetween(start,end,.02,m,g);
        }
      }
      break;
    }
    case 'candy': {
      const points=[new THREE.Vector3(-.08,-.24,0),new THREE.Vector3(-.08,.08,0),new THREE.Vector3(-.05,.23,0),new THREE.Vector3(.085,.25,0),new THREE.Vector3(.15,.13,0)];
      const path=new THREE.CatmullRomCurve3(points);
      mesh(new THREE.TubeGeometry(path,32,.064,9,false),white,g);
      for(let j=0;j<11;j+=2){
        const a=path.getPoint(j/11),b=path.getPoint(Math.min(1,(j+.78)/11));
        cylinderBetween(a,b,.066,m,g);
      }
      break;
    }
    case 'lantern': {
      const glass=new THREE.MeshStandardMaterial({color:tint,emissive:tint,emissiveIntensity:1.8,roughness:.35});
      mesh(new THREE.CylinderGeometry(.13,.16,.34,6),glass,g);
      mesh(new THREE.CylinderGeometry(.19,.15,.065,6),brass,g).position.y=.2;
      mesh(new THREE.CylinderGeometry(.15,.19,.065,6),brass,g).position.y=-.2;
      for(let j=0;j<6;j++){const a=j*Math.PI/3;mesh(new THREE.CylinderGeometry(.018,.018,.36,6),brass,g).position.set(.145*Math.cos(a),0,.145*Math.sin(a))}
      break;
    }
    default: {
      mesh(new THREE.SphereGeometry(.2,22,16),m,g);
      const band=mesh(new THREE.TorusGeometry(.192,.012,6,32),brass,g);band.rotation.x=Math.PI/2;
      break;
    }
  }
  mesh(new THREE.CylinderGeometry(.06,.075,.06,10),brass,g).position.y=top;
  mesh(new THREE.TorusGeometry(.042,.011,6,14),brass,g).position.y=top+.07;
  return g;
}

function dispose(root) {
  const geometries=new Set(),materials=new Set();
  root.traverse(obj=>{if(obj.geometry)geometries.add(obj.geometry); if(obj.material)for(const m of [].concat(obj.material))materials.add(m)});
  geometries.forEach(g=>g.dispose());materials.forEach(m=>m.dispose());
}

function createScene(container, onSelect, setReady, setFallback) {
  const scene=new THREE.Scene();
  scene.background=new THREE.Color('#081b2c');
  scene.fog=new THREE.FogExp2(0x0a2031,.036);
  let renderer;
  try { renderer=new THREE.WebGLRenderer({antialias:true,alpha:false,powerPreference:'high-performance'}); }
  catch {const software=createSoftwareTree(container,onSelect,COLORS);if(software){setReady(true);return software}setFallback(true);return null}
  renderer.setPixelRatio(Math.min(window.devicePixelRatio||1,1.8));
  renderer.outputColorSpace=THREE.SRGBColorSpace;
  renderer.toneMapping=THREE.ACESFilmicToneMapping;renderer.toneMappingExposure=1.2;
  container.appendChild(renderer.domElement);
  renderer.domElement.setAttribute('aria-label','Interactive 3D Christmas tree. Drag to rotate, scroll or pinch to zoom.');
  const camera=new THREE.PerspectiveCamera(39,1,.1,100);
  camera.position.set(9.1,3.95,6.72);
  const controls=new OrbitControls(camera,renderer.domElement);
  controls.target.set(0,2.85,0);controls.enableDamping=true;controls.dampingFactor=.07;
  controls.minDistance=8;controls.maxDistance=22;controls.minPolarAngle=.55;controls.maxPolarAngle=Math.PI*.54;
  controls.enablePan=false;controls.autoRotateSpeed=.65;controls.update();
  scene.add(new THREE.HemisphereLight(0xb8ddff,0x304235,2.15));
  const moon=new THREE.DirectionalLight(0xbdd7ff,3.1);moon.position.set(-8,14,6);scene.add(moon);
  const warm=new THREE.PointLight(0xffbc68,42,16,2);warm.position.set(3,4,5);scene.add(warm);
  const rim=new THREE.DirectionalLight(0x5ac8ad,1.4);rim.position.set(2,5,-7);scene.add(rim);
  const rand=seeded(72026);

  // The landscape, snow, stars, forest, and tree all inhabit the same scene.
  const floor=mesh(new THREE.CircleGeometry(65,96),new THREE.MeshStandardMaterial({color:0xa0c7cf,roughness:1}),scene);floor.rotation.x=-Math.PI/2;
  const shadow=mesh(new THREE.CircleGeometry(2.65,48),new THREE.MeshBasicMaterial({color:0x0c3441,transparent:true,opacity:.35}),scene);
  shadow.rotation.x=-Math.PI/2;shadow.position.y=.013;
  const plinth=mesh(new THREE.CylinderGeometry(2.65,2.9,.22,64),new THREE.MeshStandardMaterial({color:0xe5f3f2,roughness:.86}),scene);plinth.position.y=.06;
  const ring=mesh(new THREE.TorusGeometry(2.55,.025,8,80),new THREE.MeshStandardMaterial({color:0xc9e7e9,roughness:.9}),scene);ring.rotation.x=Math.PI/2;ring.position.y=.18;
  const skyStars=new Float32Array(900*3);
  for(let i=0;i<900;i++){const a=rand()*Math.PI*2,r=30+rand()*32;skyStars.set([Math.sin(a)*r,5+rand()*40,Math.cos(a)*r],i*3)}
  const skyGeo=new THREE.BufferGeometry();skyGeo.setAttribute('position',new THREE.BufferAttribute(skyStars,3));
  scene.add(new THREE.Points(skyGeo,new THREE.PointsMaterial({color:0xd9eaf9,size:.075,transparent:true,opacity:.8})));
  const farMat=new THREE.MeshStandardMaterial({color:0x143c4b,flatShading:true});
  const snowMat=new THREE.MeshStandardMaterial({color:0xadc5d1,flatShading:true});
  for(let i=0;i<17;i++){
    const a=i*Math.PI*2/17;const radius=27+rand()*9;const h=3+rand()*6;
    const mountain=mesh(new THREE.ConeGeometry(5+rand()*5,h,5),farMat,scene);mountain.position.set(Math.sin(a)*radius,h/2-.2,Math.cos(a)*radius);
    const peak=mesh(new THREE.ConeGeometry(2.1,h*.31,5),snowMat,scene);peak.position.copy(mountain.position);peak.position.y+=h*.345;
  }
  const forestMat=new THREE.MeshStandardMaterial({color:0x164a4b,flatShading:true});
  for(let i=0;i<33;i++){
    const a=i*Math.PI*2/33+rand()*.07,r=13+rand()*13,h=2+rand()*3.8;
    const p=new THREE.Group();p.position.set(Math.sin(a)*r,0,Math.cos(a)*r);scene.add(p);
    for(let j=0;j<3;j++){const c=mesh(new THREE.ConeGeometry(h*(.28-j*.055),h*.48,9),forestMat,p);c.position.y=h*(.27+j*.23)}
  }

  const trunk=mesh(new THREE.CylinderGeometry(.19,.28,1.05,12),new THREE.MeshStandardMaterial({color:0x5b3b28,roughness:1}),scene);trunk.position.y=.59;
  // Core layers plus instanced branch tips. Slightly irregular radial silhouettes.
  const foliage=new THREE.MeshStandardMaterial({color:0x2b785f,roughness:.94,flatShading:true});
  const coreMat=new THREE.MeshStandardMaterial({color:0x154b3d,roughness:1,flatShading:true});
  for(let j=0;j<13;j++){
    const y=.73+j*.355;const r=2.14*(1-(y-.45)/5.7);
    const core=mesh(new THREE.ConeGeometry(Math.max(.17,r*.78),1.1,18),coreMat,scene);core.position.y=y+.27;core.rotation.y=j*.63;
  }
  const branches=[];
  function branch(start,end,radius,color){
    const d=end.clone().sub(start);const mid=start.clone().add(end).multiplyScalar(.5);
    const q=new THREE.Quaternion().setFromUnitVectors(Y,d.clone().normalize());
    branches.push({matrix:new THREE.Matrix4().compose(mid,q,new THREE.Vector3(radius,d.length(),radius)),color});
  }
  for(let tier=0;tier<19;tier++){
    const y=.73+tier*.25;const radius=Math.max(.15,2.2*(1-(y-.43)/5.45));
    const count=Math.round(15-tier*.45);
    for(let j=0;j<count;j++){
      const a=(j/count)*Math.PI*2+tier*2.399+rand()*.15;
      const forward=new THREE.Vector3(Math.cos(a),0,Math.sin(a));
      const side=new THREE.Vector3(-Math.sin(a),0,Math.cos(a));
      const start=forward.clone().multiplyScalar(radius*.17);start.y=y+.33;
      const end=forward.clone().multiplyScalar(radius*(.94+rand()*.15));end.y=y-.06+rand()*.1;
      const c=new THREE.Color().setHSL(.41+rand()*.035,.47+rand()*.18,.18+rand()*.12);
      branch(start,end,.19+radius*.039,c);
      for(let q=0;q<5;q++){
        const t=.34+q*.12;
        const base=start.clone().lerp(end,t);
        for(const sign of [-1,1]){
          const tip=base.clone().addScaledVector(side,sign*radius*(.20-.019*q)).addScaledVector(forward,radius*.13);
          tip.y-=.055+rand()*.055;
          branch(base,tip,.075+radius*.027,c.clone().multiplyScalar(.8+rand()*.4));
        }
      }
    }
  }
  const geometry=new THREE.ConeGeometry(1,1,5);
  const needles=new THREE.InstancedMesh(geometry,foliage,branches.length);
  branches.forEach((b,i)=>{needles.setMatrixAt(i,b.matrix);needles.setColorAt(i,b.color)});
  scene.add(needles);
  const starMat=new THREE.MeshStandardMaterial({color:0xffd681,emissive:0xffb94f,emissiveIntensity:1.6,metalness:.5,roughness:.25});
  const topper=mesh(starGeometry(.43,.20,.15),starMat,scene);topper.position.set(0,5.55,0);
  const topperSide=mesh(starGeometry(.43,.20,.15),starMat,scene);topperSide.position.copy(topper.position);topperSide.rotation.y=Math.PI/2;
  const topperGlow=new THREE.PointLight(0xffbd58,13,5,2);topperGlow.position.set(0,5.35,0);scene.add(topperGlow);
  const garlandMat=new THREE.MeshStandardMaterial({color:0xe2b75d,metalness:.65,roughness:.38});
  const points=[];
  for(let i=0;i<=320;i++){const t=i/320,y=.76+t*4.38,a=t*Math.PI*2*5.2;const r=Math.max(.18,2.15*(1-(y-.43)/5.45))+.035;points.push(new THREE.Vector3(Math.cos(a)*r,y,Math.sin(a)*r))}
  mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(points),320,.021,6,false),garlandMat,scene);
  const bulbs=[];
  const bulbGeo=new THREE.SphereGeometry(.047,10,7);
  for(let i=0;i<points.length;i+=3){
    const color=i%7===0?0xff7474:i%5===0?0xd2efff:0xffd480;
    const mat=new THREE.MeshStandardMaterial({color,emissive:color,emissiveIntensity:2.2,roughness:.3});
    const bulb=mesh(bulbGeo,mat,scene);bulb.position.copy(points[i]);bulbs.push({mat,phase:rand()*6});
  }
  // World-space falling snow. Not attached to the camera.
  const snowN=520,snowPositions=new Float32Array(snowN*3),snowVel=[];
  for(let i=0;i<snowN;i++){snowPositions.set([(rand()-.5)*35,rand()*13,(rand()-.5)*35],i*3);snowVel.push(.35+rand()*.8)}
  const snowGeo=new THREE.BufferGeometry();snowGeo.setAttribute('position',new THREE.BufferAttribute(snowPositions,3));
  scene.add(new THREE.Points(snowGeo,new THREE.PointsMaterial({color:0xf2f9ff,size:.055,transparent:true,opacity:.85,depthWrite:false})));
  const ornaments=new THREE.Group();scene.add(ornaments);

  function setOrnaments(messages) {
    dispose(ornaments);ornaments.clear();
    const sorted=[...messages].sort((a,b)=>String(a.createdAt||'').localeCompare(String(b.createdAt||''))||String(a.id).localeCompare(String(b.id)));
    const count=sorted.length;
    // Use a low-discrepancy sequence around the circumference; height cycles through
    // usable levels. For crowded trees gradually scale decorations rather than hiding them.
    const scale=Math.min(1,Math.max(.45,Math.sqrt(44/Math.max(44,count))));
    sorted.forEach((msg,i)=>{
      const angle=i*2.399963229728653+.62;
      const level=((i*0.4142135623730951+.27)%1);
      const y=.95+level*3.48;
      const radius=Math.max(.28,2.2*(1-(y-.43)/5.45))+.18*scale;
      const o=makeOrnament(msg.ornament||'ball',msg.color);
      o.position.set(Math.cos(angle)*radius,y,Math.sin(angle)*radius);
      o.rotation.y=Math.PI/2-angle;
      o.scale.setScalar(scale);o.userData.messageId=msg.id;
      ornaments.add(o);
    });
  }
  const ray=new THREE.Raycaster(),pointer=new THREE.Vector2();
  let down=null;
  const onDown=e=>{down={x:e.clientX,y:e.clientY}};
  const onUp=e=>{
    if(!down || Math.hypot(e.clientX-down.x,e.clientY-down.y)>7)return;
    const rect=renderer.domElement.getBoundingClientRect();
    pointer.set((e.clientX-rect.left)/rect.width*2-1,-(e.clientY-rect.top)/rect.height*2+1);
    ray.setFromCamera(pointer,camera);
    // Ignore ornaments hidden on the far side by stopping at the first tree-core hit.
    const hit=ray.intersectObjects(ornaments.children,true)[0];
    if(!hit)return;
    let obj=hit.object;while(obj&&!obj.userData.messageId)obj=obj.parent;
    if(obj){
      const visible=obj.position.clone().sub(new THREE.Vector3(0,obj.position.y,0)).dot(camera.position)>0;
      if(visible)onSelect(obj.userData.messageId);
    }
  };
  renderer.domElement.addEventListener('pointerdown',onDown);renderer.domElement.addEventListener('pointerup',onUp);
  function resize(){const w=container.clientWidth,h=container.clientHeight;if(!w||!h)return;camera.aspect=w/h;camera.fov=camera.aspect<.8?Math.min(63,39*.8/camera.aspect):39;camera.updateProjectionMatrix();renderer.setSize(w,h,false);}
  const observer=new ResizeObserver(resize);observer.observe(container);resize();
  let raf,lastTime=performance.now();
  function animate(now){
    const dt=Math.min(.05,(now-lastTime)/1000);lastTime=now;controls.update();
    for(let i=0;i<snowN;i++){snowPositions[i*3+1]-=snowVel[i]*dt;snowPositions[i*3]+=.14*dt;if(snowPositions[i*3+1]<.1)snowPositions[i*3+1]=13;}
    snowGeo.attributes.position.needsUpdate=true;
    bulbs.forEach(b=>{b.mat.emissiveIntensity=1.65+.55*Math.sin(now*.0015+b.phase)});
    renderer.render(scene,camera);raf=requestAnimationFrame(animate);
  }
  raf=requestAnimationFrame(animate);setReady(true);
  return {setOrnaments,controls,reset(){camera.position.set(9.1,3.95,6.72);controls.target.set(0,2.85,0);controls.update()},cleanup(){cancelAnimationFrame(raf);observer.disconnect();controls.dispose();renderer.domElement.removeEventListener('pointerdown',onDown);renderer.domElement.removeEventListener('pointerup',onUp);dispose(scene);renderer.dispose();renderer.domElement.remove()}};
}
export default function TreeScene({messages=[],onSelect=()=>{},autoRotate=false,resetKey=0}) {
  const host=useRef(null),scene=useRef(null),selectRef=useRef(onSelect);
  const [ready,setReady]=useState(false),[fallback,setFallback]=useState(false);
  selectRef.current=onSelect;
  useEffect(()=>{
    scene.current=createScene(host.current,id=>selectRef.current(id),setReady,setFallback);
    return ()=>{scene.current?.cleanup();scene.current=null};
  },[]);
  useEffect(()=>{scene.current?.setOrnaments(messages)},[messages,ready]);
  useEffect(()=>{if(scene.current)scene.current.controls.autoRotate=autoRotate},[autoRotate,ready]);
  useEffect(()=>{scene.current?.reset()},[resetKey]);
  return <div className="tree-scene" ref={host}>
    {!ready&&!fallback&&<div className="scene-loading">Preparing the winter forest…</div>}
    {fallback&&<div className="scene-fallback"><div className="fallback-tree">🎄</div><p>3D isn't supported on this device. You can still open decorations below.</p><div className="fallback-ornaments">{messages.map(m=><button key={m.id} style={{color:COLORS[m.color]}} onClick={()=>onSelect(m.id)}>{ORNAMENTS.find(o=>o.id===m.ornament)?.glyph||'●'}</button>)}</div></div>}
  </div>;
}
