import React,{useEffect,useMemo,useRef,useState} from 'react';
import * as THREE from 'three';
import {OrbitControls} from 'three/examples/jsm/controls/OrbitControls.js';
import {buildHumanAvatar,MEASURES,DEFAULT_MEASURES,validMeasures} from './HumanAvatar3D.js';
import {loadRealisticHuman,deformRealisticHuman,disposeRealisticHuman,MODEL_PROVENANCE} from './RealisticHuman3D.js';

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
   loadRealisticHuman(sex).then(real=>{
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
   const fresh=buildHumanAvatar({sex,measures:current});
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
  <h2>Meu corpo em 3D · V.08</h2>
  <style>{`
   .body-editor{display:grid;grid-template-columns:minmax(0,1fr) minmax(116px,40%);grid-template-rows:minmax(0,1fr);height:min(60dvh,570px);gap:8px;margin-top:12px}
   .body-editor .avatar-viewport{height:100%;max-height:none}
   .body-editor aside{overflow-y:auto;overscroll-behavior:contain;scroll-padding:6px}
   .body-editor .avatar-measure{padding:6px;margin-bottom:8px;overflow-wrap:anywhere}
   .body-editor input[type=number]{appearance:textfield;padding:6px;text-align:center}
   .body-editor input::-webkit-inner-spin-button{appearance:none}
   .body-editor .adjust{display:flex;gap:6px}
   .body-editor .adjust button{flex:1;min-width:0;padding:0;height:42px;font-size:22px}
   .body-editor small{color:#f2c43d;font-weight:bold}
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
  <details className="avatar-credit"><summary>Origem e licença do modelo 3D</summary><p>Modelos de corpo masculino e feminino da biblioteca Mint (CC0), carregados por CDN. O modelo local estilizado é usado quando a fonte externa estiver indisponível. <a href={MODEL_PROVENANCE[sex]} target="_blank" rel="noopener noreferrer">Consultar fonte e licença</a>.</p></details>\n </section>;
}
