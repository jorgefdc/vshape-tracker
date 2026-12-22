import React,{useEffect,useMemo,useRef,useState} from 'react';
import * as THREE from 'three';
import {OrbitControls} from 'three/examples/jsm/controls/OrbitControls.js';
import {buildHumanAvatar,MEASURES,DEFAULT_MEASURES,validMeasures} from './HumanAvatar3D.js';
import {loadRealisticHuman,deformRealisticHuman,disposeRealisticHuman,MODEL_PROVENANCE} from './RealisticHuman3D.js';

import {MarchingCubes} from 'three/examples/jsm/objects/MarchingCubes.js';
const KEY='personal-gorila-avatar-v05'; // keep existing saved measurements across versions
const today=()=>new Date().toISOString().slice(0,10);
const parseNumber=value=>Number(String(value).replace(',','.'));
function loadPreferences(){
 try{
  const current=JSON.parse(localStorage.getItem(KEY));
  if(current&&['male','female'].includes(current.sex))return current;
  const old=JSON.parse(localStorage.getItem('personal-gorila-avatar-v04'));
  if(old&&['male','female'].includes(old.sex))return {sex:old.sex,values:{...DEFAULT_MEASURES[old.sex],height:old.height||DEFAULT_MEASURES[old.sex].height}};
 }catch{}
 return {sex:'male',values:{...DEFAULT_MEASURES.male}};
}
export default function SkeletonAvatar({records=[],onSave}){
 const mount=useRef(null),viewerRef=useRef(null),latestValues=useRef(null);
 const [settings,setSettings]=useState(loadPreferences);
 const [status,setStatus]=useState('Carregando o corpo 3D…'),[source,setSource]=useState('local');
 const [savedMessage,setSavedMessage]=useState('');
 const [measurementDate,setMeasurementDate]=useState(today);
 const latest=useMemo(()=>[...records].filter(r=>r&&r.values).sort((a,b)=>String(b.date).localeCompare(String(a.date)))[0],[records]);
 const sex=settings.sex==='female'?'female':'male';
 const values={...DEFAULT_MEASURES[sex],...settings.values};
 const valid=validMeasures(values);
 latestValues.current=values;
 useEffect(()=>{try{localStorage.setItem(KEY,JSON.stringify(settings))}catch{}},[settings]);
 useEffect(()=>{
  const node=mount.current;if(!node)return;
  let renderer=null,controls=null,observer=null,frame=0,disposed=false,onResize=null;
  const scene=new THREE.Scene();scene.background=new THREE.Color(0x121e2d);
  const camera=new THREE.PerspectiveCamera(36,1,.01,100);
  const holder=new THREE.Group();scene.add(holder);
  const releaseModel=(model,real)=>{if(!model)return;try{if(real)disposeRealisticHuman(model);else model.userData.dispose?.()}catch{}};
  const fit=(resetCamera=false)=>{
   holder.position.set(0,0,0);
   const b=new THREE.Box3().setFromObject(holder);
   if(b.isEmpty())return;
   const center=b.getCenter(new THREE.Vector3()),size=b.getSize(new THREE.Vector3());
   holder.position.sub(center);
   const distance=Math.max(size.y,size.x/camera.aspect)*1.72+size.z*.5;
   controls.minDistance=size.y*.55;controls.maxDistance=Math.max(size.y*4,distance*1.5);
   if(resetCamera){camera.position.set(0,0,distance);controls.target.set(0,0,0)}
   else camera.position.sub(controls.target).setLength(distance).add(controls.target);
   controls.update();
  };
  try{
   renderer=new THREE.WebGLRenderer({antialias:true,powerPreference:'high-performance'});
   renderer.outputColorSpace=THREE.SRGBColorSpace;
   renderer.setPixelRatio(Math.min(window.devicePixelRatio||1,1.5));
   renderer.toneMapping=THREE.ACESFilmicToneMapping;
   renderer.toneMappingExposure=1.25;
   node.appendChild(renderer.domElement);
   scene.add(new THREE.HemisphereLight(0xf5f5ff,0x3e4a61,2.4));
   const key=new THREE.DirectionalLight(0xfff0e1,2.0);key.position.set(3,5,6);scene.add(key);
   const rim=new THREE.DirectionalLight(0x9eb6d9,1.35);rim.position.set(-4,3,-5);scene.add(rim);
   controls=new OrbitControls(camera,renderer.domElement);
   controls.enablePan=false;controls.enableDamping=true;controls.dampingFactor=.10;
   controls.enableZoom=true;
   // Never render the schematic fallback before the high-quality model arrives.
   const state={holder,model:null,real:false,sex,fit,releaseModel};viewerRef.current=state;
   onResize=()=>{if(disposed)return;const w=node.clientWidth||320,h=node.clientHeight||440;renderer.setSize(w,h,false);camera.aspect=w/h;camera.updateProjectionMatrix();if(state.model)fit()};
   if(typeof ResizeObserver!=='undefined'){observer=new ResizeObserver(onResize);observer.observe(node)}
   else window.addEventListener('resize',onResize);
   onResize();
   const loop=()=>{if(disposed)return;frame=requestAnimationFrame(loop);controls.update();renderer.render(scene,camera)};loop();
   setStatus('Preparando modelo humano com malha contínua…');
   setSource('local');
   if(sex==='female'){
    const body=sculptFemale(latestValues.current);
    holder.add(body);state.model=body;state.initial=latestValues.current;fit(true);
    setStatus('Modelo feminino 3D • Proporções aproximadas.');
   }else loadRealisticHuman(sex).then(real=>{
    if(disposed){disposeRealisticHuman(real);return}
    deformRealisticHuman(real,latestValues.current,sex);
    real.scale.y=(Number(latestValues.current.height)||DEFAULT_MEASURES[sex].height)/DEFAULT_MEASURES[sex].height;
    if(state.model){holder.remove(state.model);releaseModel(state.model,state.real)}
    holder.add(real);state.model=real;state.real=true;
    fit(true);
    setSource('cc0');setStatus('Medidas em centímetros. A aparência é uma aproximação.');
   }).catch(()=>{
    if(disposed)return;
    // Offline emergency fallback, shown only if loading the complete model fails.
    const fallback=buildHumanAvatar({sex,measures:latestValues.current});
    holder.add(fallback);state.model=fallback;state.real=false;fit(true);
    setSource('local');setStatus('Modelo 3D externo indisponível. Versão de reserva exibida, com suas medidas preservadas.');
   });
  }catch{
   setStatus('Não foi possível iniciar a visualização 3D neste navegador.');
  }
  return ()=>{
   disposed=true;cancelAnimationFrame(frame);observer?.disconnect();
   if(!observer&&onResize)window.removeEventListener('resize',onResize);
   controls?.dispose();
   const state=viewerRef.current;
   if(state?.sex===sex){releaseModel(state.model,state.real);viewerRef.current=null}
   renderer?.dispose();renderer?.domElement?.remove();
  };
 },[sex]);
 useEffect(()=>{
  const state=viewerRef.current;
  if(!state||state.sex!==sex||!state.model)return;
  const current=latestValues.current;
  if(state.real){
   deformRealisticHuman(state.model,current,sex);
   state.model.scale.y=(Number(current.height)||DEFAULT_MEASURES[sex].height)/DEFAULT_MEASURES[sex].height;
  }else{
   if(state.initial===current)return;
   const fresh=localBody({sex,measures:current});
   state.holder.remove(state.model);state.releaseModel(state.model,false);
   state.holder.add(fresh);state.model=fresh;
  }
  state.fit(false);
 },[sex,settings.values]);
 function changeSex(value){
  setSettings(current=>({sex:value,values:{...DEFAULT_MEASURES[value],height:current.values?.height||DEFAULT_MEASURES[value].height}}));
  setSavedMessage('');
 }
 function changeMeasure(field,value){
  setSettings(current=>({...current,values:{...current.values,[field]:value}}));
  setSavedMessage('');
 }
 function loadLast(){
  if(!latest)return;
  setSettings(current=>({sex:current.sex,values:{...DEFAULT_MEASURES[current.sex],...current.values,...Object.fromEntries(MEASURES.filter(([id])=>latest.values?.[id]!=null&&latest.values[id]>0).map(([id])=>[id,latest.values[id]]))}}));
  setSavedMessage('Últimas medidas carregadas para ajuste.');
 }
 function save(){
  if(!valid){setSavedMessage('Confira os valores: algumas medidas estão fora dos limites indicados.');return}
  if(!/^\\d{4}-\\d{2}-\\d{2}$/.test(measurementDate)){setSavedMessage('Informe uma data válida.');return}
  if(!onSave){setSavedMessage('Medidas mantidas somente neste aparelho.');return}
  onSave({id:'avatar-'+Date.now(),date:measurementDate,createdAt:new Date().toISOString(),values:Object.fromEntries(MEASURES.map(([id])=>[id,parseNumber(values[id])]))});
  setSavedMessage('Medidas registradas no histórico corporal deste aparelho.');
 }
 return <section className="card avatar-card">
  <h2>Meu corpo em 3D · V.09</h2>
  <style>{`
   .body-editor{display:grid;grid-template-columns:minmax(0,1fr) minmax(116px,40%);grid-template-rows:minmax(0,1fr);height:min(60dvh,570px);gap:8px;margin-top:12px}
   .body-editor .avatar-viewport{height:100%;max-height:none}
   .body-editor aside{overflow-y:auto;overscroll-behavior:contain;scroll-padding:6px}
   .body-editor .avatar-measure{padding:6px;margin-bottom:8px;overflow-wrap:anywhere}
   .body-editor input[type=number]{appearance:textfield;padding:6px;text-align:center}
   .body-editor input::-webkit-inner-spin-button{appearance:none}
   .body-editor .adjust{display:flex;gap:6px}
   .body-editor .adjust button{flex:1;min-width:0;padding:0;height:42px;font-size:22px}
   .body-editor small{white-space:nowrap;flex:none;color:#f2c43d;font-weight:bold}
   @media(max-width:480px){.card.avatar-card{padding:8px}}
  `}</style>
  <div className="avatar-choices" role="group" aria-label="Modelo de proporções">
   <button className={sex==='male'?'primary':'outline'} onClick={()=>changeSex('male')}>Masculino</button>
   <button className={sex==='female'?'primary':'outline'} onClick={()=>changeSex('female')}>Feminino</button>
  </div>
  <div className="body-editor">
  <div className="avatar-model-container"><div ref={mount} className="avatar-viewport" aria-label="Modelo tridimensional de corpo humano completo"/>{status.startsWith('Preparando')&&<div className="avatar-loading" role="status"><span className="avatar-loading-spinner"/>Carregando avatar 3D…</div>}</div>
   <aside aria-label="Medidas em centímetros">
    {MEASURES.map(([id,label,unit,min,max])=>{
     const value=values[id]??'';
     const base=value===''?DEFAULT_MEASURES[sex][id]:parseNumber(value);
     const adjust=delta=>changeMeasure(id,Math.max(min,Math.min(max,Math.round((base+delta)*10)/10)));
     return <div key={id} className="avatar-measure">
      <span>{label}</span>
      <div className="avatar-measure-input"><input aria-label={label+' em '+unit} type="number" inputMode="decimal" min={min} max={max} step=".5" value={value} onChange={e=>changeMeasure(id,e.target.value)}/><small>{unit}</small></div>
      <div className="adjust">{[-.5,.5].map(delta=><button type="button" className="outline" aria-label={(delta<0?'Diminuir ':'Aumentar ')+label+' em 0,5 cm'} key={delta} onClick={()=>adjust(delta)}>{delta<0?'−':'+'}</button>)}</div>
     </div>
    })}
   </aside>
  </div>
  <p className="avatar-status" role="status">{status}</p>
  <div className="avatar-save-panel">
   <label className="avatar-date">Data da medição<input type="date" value={measurementDate} onChange={e=>setMeasurementDate(e.target.value)}/></label>
   <button className="primary" disabled={!valid} onClick={save}>Salvar medidas no histórico</button>
  </div>
  {latest&&<button className="outline full" onClick={loadLast}>Usar última medição registrada ({new Date(latest.date+'T12:00:00').toLocaleDateString('pt-BR')})</button>}
  {savedMessage&&<p className="avatar-status" role="status">{savedMessage}</p>}
  <p className="hint">As proporções típicas de cada modelo são apenas pontos de partida; suas medidas individuais têm prioridade. O corpo usa uma malha 3D contínua quando disponível; as mudanças de circunferência são aproximações e não garantem correspondência biométrica.</p>
  <details className="avatar-credit"><summary>Origem e licença do modelo 3D</summary><p>{sex==='female'?'Modelo feminino gerado no aparelho com base nas medidas.':<>Modelo masculino da biblioteca Mint (CC0). <a href={MODEL_PROVENANCE[sex]} target="_blank" rel="noopener noreferrer">Consultar fonte e licença</a>.</>}</p></details>\n </section>;
}

// Profiles use centimetres from the floor, horizontal/depth radii and offsets.
// Smooth union of cross sections keeps joints continuous under edits.
function femaleBody(values){
 const base=DEFAULT_MEASURES.female;
 const ratio=k=>Math.max(.78,Math.min(1.24,(Number(values[k])||base[k])/base[k]));
 const w=ratio('waist'), h=ratio('hips'), c=ratio('chest'), s=ratio('shoulders');
 const n=112, half=90, step=2*half/n, field=new Float32Array(n**3).fill(-10);
 const coord=i=>(i-n/2)*step;
 const arms=new Uint8Array(field.length);
 function profile(rows,blend=2,isArm=false){
  for(let j=1;j<n-1;j++){
   const y=coord(j)+82;
   const b=rows.findIndex(r=>r[0]>=y);
   if(b<=0)continue;
   const a=b-1,t=(y-rows[a][0])/(rows[b][0]-rows[a][0]);
   function at(k){
    const get=i=>rows[Math.max(0,Math.min(rows.length-1,i))][k]||0;
    const p=get(a),q=get(b);
    return p+(q-p)*t*t*(3-2*t)+.5*t*(1-t)*((1-t)*(q-get(a-1))-t*(get(b+1)-p));
   }
   const rx=Math.max(.2,at(1)),rz=Math.max(.2,at(2)),x=at(3),z=at(4);
   for(let k=1;k<n-1;k++){
    const dz=(coord(k)-z)/rz;
    if(Math.abs(coord(k)-z)>rz+9)continue;
    for(let i=1;i<n-1;i++){
     const dx=(coord(i)-x)/rx;
     const d=(1-Math.sqrt(dx*dx+dz*dz))*Math.min(rx,rz);
     const idx=i+n*(j+n*k),old=field[idx];
     if(d>old)arms[idx]=isArm?1:0;
     field[idx]=Math.max(old,d)+Math.max(0,blend-Math.abs(old-d))**2/(4*blend);
    }
   }
  }
 }
 profile([[74,1,1],[77,9*h,8*h],[82,16*h,12*h,0,-1],[88,18*h,13*h,0,-1],[94,16*h,11.8*h],[102,13*w,10*w],[107,12.7*w,9.7*w],[116,14*c,10*c],[124,15.5*c,11*c],[130,16*s,10],[135,17*s,8.6],[138,13*s,7],[141,6,5.6],[145,4.6,5],[150,4.9,5],[152,1,1]]);
 profile([[144,1,1,0,5],[146,4,6,0,3],[150,6.5,8.7,0,1],[156,7.6,9.4],[161,7,8.6],[165,4,5],[166,0,0]],1);
 profile([[156,1,1,0,-9],[159,4,4,0,-10],[163,5,5,0,-10],[167,3,3,0,-10],[168,0,0,0,-10]],1);
 for(const sign of [-1,1]){
  const side=sign>0?'Left':'Right',th=ratio('thigh'+side),cal=ratio('calf'+side),arm=ratio('arm'+side);
  const leg=sign*(8.6*h+.6),foot=sign*10;
  profile([[0,2,7,foot,5],[2,4.5,12,foot,5],[5,4.4,10,foot,4],[9,3.3,5,foot],[14,3.1,3.9,foot],[22,4.6*cal,5*cal,foot,-1],[31,5.8*cal,6.3*cal,foot,-1.6],[38,5*cal,5.6*cal,foot,-.6],[44,4.8,5.4,foot,1],[49,5.6*th,6.1*th,foot,1],[60,7*th,8.4*th,leg,1],[71,8.5*th,10*th,leg],[79,8.7*th,10.6*th,leg,-1],[85,7*h,9*h,leg,-1],[90,1,1,leg]],3.2);
  const x=sign*17*s, hand=sign*(Math.max(18*h,17*s)+10);
  profile([[68,.4,.6,hand,3],[70,1.5,3,hand,3],[77,2.1,4,hand,2],[82,2,2.8,hand,1],[91,3.2*arm,3.8*arm,hand*.94],[100,3.7*arm,4.2*arm,hand*.9,-1],[105,3.4*arm,3.8*arm,(hand+x)/2,-2],[116,4.4*arm,5*arm,x+sign*4,-1],[128,5.2*arm,5.7*arm,x+sign*2],[134,5,5.6,x],[138,2.6,3,x],[139,0,0,x]],3.5,true);
  profile([[115,1,1,sign*6*c,7],[119,6*c,5*c,sign*6*c,8*c],[123,7*c,6*c,sign*6*c,8*c],[128,6*c,4*c,sign*6*c,7*c],[132,1,1,sign*6*c,6]],3);
 }
 return {field,n,half,ratio,arms};
}
function sculptFemale(values){
 const {field,n,half,ratio,arms}=femaleBody(values);
 const material=new THREE.MeshStandardMaterial({vertexColors:true,roughness:.69,side:THREE.DoubleSide});
 const iso=new MarchingCubes(n,material,false,false,60000);
 iso.field.set(field);iso.isolation=0;iso.update();
 const geometry=new THREE.BufferGeometry(), count=iso.geometry.drawRange.count;
 for(const key of ['position','normal']){
  geometry.setAttribute(key,new THREE.BufferAttribute(iso.geometry.attributes[key].array.slice(0,count*3),3));
 }
 iso.geometry.dispose();
 const colors=new Float32Array(count*3),p=geometry.attributes.position;
 const palette=[0xc88f70,0x222940,0x11586a,0xf2bd53,0x271c24,0xeae7dc].map(v=>new THREE.Color(v));
 for(let i=0;i<count;i++){
  const y=p.getY(i)*half+82,x=Math.abs(p.getX(i)*half),z=p.getZ(i)*half;
  const index=t=>Math.round((t+1)*n/2);
  const arm=y<129&&arms[index(p.getX(i))+n*(index(p.getY(i))+n*index(p.getZ(i)))];
  let color=0;
  if(y<9)color=5;
  else if(y<105&&!arm)color=y>102?3:1;
  else if(y>112&&y<139&&!arm&&y<130+x*.97)color=y<115?3:2;
  if(y>145&&(y>157+z*.48||z< -3&&y>149))color=4;
  palette[color].toArray(colors,i*3);
 }
 geometry.setAttribute('color',new THREE.BufferAttribute(colors,3));
 const mesh=new THREE.Mesh(geometry,material);
 mesh.scale.set(.9,.9*ratio('height'),.9);
 mesh.userData.dispose=()=>{geometry.dispose();material.dispose()};
 return mesh;
}
function localBody({sex,measures}){
 return sex==='female'?sculptFemale(measures):buildHumanAvatar({sex,measures});
}
