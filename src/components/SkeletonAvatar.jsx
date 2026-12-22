import React,{useEffect,useMemo,useRef,useState} from 'react';
import * as THREE from 'three';
import {OrbitControls} from 'three/examples/jsm/controls/OrbitControls.js';
import {buildHumanAvatar,MEASURES,DEFAULT_MEASURES,validMeasures} from './HumanAvatar3D.js';

const KEY='personal-gorila-avatar-v05';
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
 const mount=useRef(null);
 const [settings,setSettings]=useState(loadPreferences);
 const [status,setStatus]=useState('Carregando o corpo 3D…');
 const [savedMessage,setSavedMessage]=useState('');
 const [measurementDate,setMeasurementDate]=useState(today);
 const latest=useMemo(()=>[...records].filter(r=>r&&r.values).sort((a,b)=>String(b.date).localeCompare(String(a.date)))[0],[records]);
 // Preserve manually chosen values; old measurement records may be applied explicitly.
 const sex=settings.sex==='female'?'female':'male';
 const values={...DEFAULT_MEASURES[sex],...settings.values};
 const valid=validMeasures(values);
 useEffect(()=>{try{localStorage.setItem(KEY,JSON.stringify(settings))}catch{}},[settings]);
 useEffect(()=>{
  const node=mount.current;if(!node)return;
  let renderer,controls,model,observer,frame=0,disposed=false;
  let onResize=null;
  const scene=new THREE.Scene();scene.background=new THREE.Color(0x121e2d);
  const camera=new THREE.PerspectiveCamera(36,1,.01,80);
  try{
   renderer=new THREE.WebGLRenderer({antialias:true,powerPreference:'low-power'});
   renderer.setPixelRatio(Math.min(window.devicePixelRatio||1,1.5));
   renderer.outputColorSpace=THREE.SRGBColorSpace;
   renderer.toneMapping=THREE.ACESFilmicToneMapping;
   renderer.toneMappingExposure=1.34;
   node.appendChild(renderer.domElement);
   scene.add(new THREE.HemisphereLight(0xf7f9ff,0x4b4a50,2.5));
   const light=new THREE.DirectionalLight(0xfff0de,2.0);light.position.set(3,5,6);scene.add(light);
   const rim=new THREE.DirectionalLight(0x99b5d2,1.2);rim.position.set(-4,3,-5);scene.add(rim);
   model=buildHumanAvatar({sex,measures:values});
   scene.add(model);
   const bounds=new THREE.Box3().setFromObject(model),size=bounds.getSize(new THREE.Vector3()),center=bounds.getCenter(new THREE.Vector3());
   model.position.sub(center);
   camera.position.set(0,size.y*.1,size.y*1.95);
   controls=new OrbitControls(camera,renderer.domElement);
   controls.enableDamping=true;controls.dampingFactor=.1;controls.enablePan=false;controls.enableZoom=true;
   controls.minDistance=size.y*.65;controls.maxDistance=size.y*3.1;
   controls.target.set(0,0,0);controls.update();
   onResize=()=>{if(disposed)return;const w=node.clientWidth||320,h=node.clientHeight||440;renderer.setSize(w,h,false);camera.aspect=w/h;camera.updateProjectionMatrix()};
   if(typeof ResizeObserver!=='undefined'){observer=new ResizeObserver(onResize);observer.observe(node)}
   else window.addEventListener('resize',onResize);
   onResize();
   const loop=()=>{if(disposed)return;frame=requestAnimationFrame(loop);controls.update();renderer.render(scene,camera)};loop();
   setStatus('Corpo 3D pronto. Arraste para girar; use dois dedos para ampliar.');
  }catch{setStatus('Não foi possível abrir o avatar 3D neste dispositivo.');}
  return ()=>{
   disposed=true;cancelAnimationFrame(frame);observer?.disconnect();
   if(!observer&&onResize)window.removeEventListener('resize',onResize);
   controls?.dispose();
   if(model){scene.remove(model);model.userData.dispose?.();}
   renderer?.dispose();renderer?.domElement?.remove();
  };
 },[sex,...MEASURES.map(([field])=>parseNumber(values[field])||0)]);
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
  if(!/^\d{4}-\d{2}-\d{2}$/.test(measurementDate)){setSavedMessage('Informe uma data válida.');return}
  if(!onSave){setSavedMessage('Medidas mantidas somente neste aparelho.');return}
  onSave({id:'avatar-'+Date.now(),date:measurementDate,createdAt:new Date().toISOString(),values:Object.fromEntries(MEASURES.map(([id])=>[id,parseNumber(values[id])]))});
  setSavedMessage('Medidas registradas no histórico corporal deste aparelho.');
 }
 return <section className="card avatar-card">
  <h2>Meu corpo em 3D</h2>
  <p className="hint">Visualize o corpo completo e ajuste suas medidas. O avatar representa a aparência externa; nenhuma camada anatômica precisa ser selecionada.</p>
  <div className="avatar-choices" role="group" aria-label="Modelo de proporções">
   <button className={sex==='male'?'primary':'outline'} onClick={()=>changeSex('male')}>Masculino</button>
   <button className={sex==='female'?'primary':'outline'} onClick={()=>changeSex('female')}>Feminino</button>
  </div>
  <div ref={mount} className="avatar-viewport" aria-label="Modelo tridimensional de corpo humano completo"/>
  <p className="avatar-status" role="status">{status}</p>
  <h3>Minhas medidas</h3>
  <p className="hint">Preencha os valores da fita métrica em centímetros. O modelo reage às alterações, mas é uma aproximação visual, não um escaneamento do corpo.</p>
  <div className="avatar-measure-grid">
   {MEASURES.map(([id,label,unit,min,max])=><label key={id} className="avatar-measure">
    <span>{label}</span>
    <div className="avatar-measure-input"><input type="number" inputMode="decimal" min={min} max={max} step=".5" value={values[id]??''} onChange={e=>changeMeasure(id,e.target.value)}/><small>{unit}</small></div>
   </label>)}
  </div>
  <div className="avatar-save-panel">
   <label className="avatar-date">Data da medição<input type="date" value={measurementDate} onChange={e=>setMeasurementDate(e.target.value)}/></label>
   <button className="primary" disabled={!valid} onClick={save}>Salvar medidas no histórico</button>
  </div>
  {latest&&<button className="outline full" onClick={loadLast}>Usar última medição registrada ({new Date(latest.date+'T12:00:00').toLocaleDateString('pt-BR')})</button>}
  {savedMessage&&<p className="avatar-status" role="status">{savedMessage}</p>}
  <p className="hint">As proporções típicas de cada modelo são apenas pontos de partida; suas medidas individuais têm prioridade. O avatar usa formas 3D estilizadas e não reproduz pele, tendões, músculos e órgãos com precisão clínica.</p>
 </section>;
}
