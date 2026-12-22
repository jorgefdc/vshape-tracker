import React,{useEffect,useRef,useState} from 'react';
import * as THREE from 'three';
import {OrbitControls} from 'three/examples/jsm/controls/OrbitControls.js';
import {buildAnatomy,LAYERS} from './AnatomyLayers3D.js';

const DEFAULT_LAYERS={bones:true,cartilage:false,tendons:false,muscles:true,organs:false,fat:false,skin:false};
const readSettings=()=>{
 try{const x=JSON.parse(localStorage.getItem('personal_gorila_avatar_v04'));return {sex:x.sex==='female'?'female':'male',height:Number(x.height)||170,muscle:Number(x.muscle)||55,fat:Number(x.fat)||22,visible:{...DEFAULT_LAYERS,...x.visible}}}
 catch{return {sex:'male',height:170,muscle:55,fat:22,visible:{...DEFAULT_LAYERS}}}
};
export default function SkeletonAvatar(){
 const ref=useRef(null),objects=useRef(null);
 const [settings,setSettings]=useState(readSettings);
 const [status,setStatus]=useState('Preparando camadas anatômicas…');
 const set=(prop,value)=>setSettings(x=>({...x,[prop]:value}));
 useEffect(()=>{try{localStorage.setItem('personal_gorila_avatar_v04',JSON.stringify(settings))}catch{/* Private mode */}},[settings]);
 useEffect(()=>{
  const mount=ref.current;if(!mount)return;
  let disposed=false,frame=0,anatomy=null;
  let renderer;
  try{renderer=new THREE.WebGLRenderer({antialias:true,powerPreference:'low-power'});}catch{setStatus('O dispositivo não conseguiu iniciar WebGL.');return}
  renderer.setPixelRatio(Math.min(window.devicePixelRatio||1,1.5));
  renderer.outputColorSpace=THREE.SRGBColorSpace;
  mount.appendChild(renderer.domElement);
  const scene=new THREE.Scene();scene.background=new THREE.Color(0x101a28);
  const camera=new THREE.PerspectiveCamera(36,1,.05,100);
  const controls=new OrbitControls(camera,renderer.domElement);controls.enablePan=false;controls.enableDamping=true;controls.minDistance=2;controls.maxDistance=9;
  scene.add(new THREE.HemisphereLight(0xe4edff,0x334358,2.6));
  const lamp=new THREE.DirectionalLight(0xffffff,2.3);lamp.position.set(2,4,5);scene.add(lamp);
  const back=new THREE.DirectionalLight(0x91bad5,.9);back.position.set(-2,3,-4);scene.add(back);
  function resize(){const width=mount.clientWidth||320,height=mount.clientHeight||420;renderer.setSize(width,height,false);camera.aspect=width/height;camera.updateProjectionMatrix()}
  const observer=new ResizeObserver(resize);observer.observe(mount);resize();
  function rebuild(next){
   if(anatomy){scene.remove(anatomy.root);anatomy.root.userData.dispose?.()}
   anatomy=buildAnatomy(next);
   // Anatomical coordinates range from floor 0 to head 3.4.
   anatomy.root.position.y=-1.72*next.height/170;
   Object.entries(anatomy.groups).forEach(([key,g])=>{g.visible=next.visible[key]===true});
   scene.add(anatomy.root);
   camera.position.set(0,.05,6.15);
   controls.target.set(0,0,0);controls.update();
   setStatus('Modelo educativo interativo. Arraste para girar; amplie com dois dedos.');
  }
  objects.current={rebuild,updateVisibility:(visible)=>{if(!anatomy)return;Object.entries(anatomy.groups).forEach(([key,g])=>g.visible=visible[key]===true)}};
  rebuild(settings);
  function animate(){if(disposed)return;frame=requestAnimationFrame(animate);controls.update();renderer.render(scene,camera)}animate();
  return ()=>{disposed=true;cancelAnimationFrame(frame);observer.disconnect();controls.dispose();if(anatomy){scene.remove(anatomy.root);anatomy.root.userData.dispose?.()}renderer.dispose();renderer.domElement.remove();objects.current=null};
 },[]);
 useEffect(()=>{objects.current?.rebuild(settings)},[settings.sex,settings.height,settings.muscle,settings.fat]);
 useEffect(()=>{objects.current?.updateVisibility(settings.visible)},[settings.visible]);
 const toggle=(id)=>setSettings(x=>({...x,visible:{...x.visible,[id]:!x.visible[id]}}));
 return <section className="card avatar-card">
  <h2>Avatar anatômico 3D</h2>
  <p className="hint">Explore estruturas do corpo com camadas independentes. É uma representação esquemática educativa, não uma reconstrução médica ou medição do seu corpo.</p>
  <div className="avatar-fields">
   <label className="hint">Modelo corporal
    <select value={settings.sex} onChange={e=>set('sex',e.target.value)}>
     <option value="male">Masculino</option><option value="female">Feminino</option>
    </select>
   </label>
   <label className="hint">Altura de referência: {settings.height} cm
    <input type="range" min="145" max="200" step="1" value={settings.height} onChange={e=>set('height',Number(e.target.value))}/>
   </label>
   <label className="hint">Volume muscular ilustrativo: {settings.muscle}%
    <input type="range" min="10" max="100" step="5" value={settings.muscle} onChange={e=>set('muscle',Number(e.target.value))}/>
   </label>
   <label className="hint">Gordura ilustrativa: {settings.fat}%
    <input type="range" min="5" max="50" step="1" value={settings.fat} onChange={e=>set('fat',Number(e.target.value))}/>
   </label>
  </div>
  <div className="avatar-layer-switches" aria-label="Camadas anatômicas">
   {LAYERS.map(layer=><label key={layer.id} className={settings.visible[layer.id]?'avatar-layer checked':'avatar-layer'}>
    <input type="checkbox" checked={!!settings.visible[layer.id]} onChange={()=>toggle(layer.id)}/>
    <span className="avatar-layer-swatch" style={{background:layer.color}}/>{layer.label}
   </label>)}
  </div>
  <div ref={ref} className="avatar-viewport" aria-label="Modelo anatômico tridimensional com camadas ajustáveis"/>
  <p className="avatar-status" role="status">{status}</p>
  <p className="hint">As estruturas podem se sobrepor. Oculte a pele e a gordura para visualizar os músculos; oculte os músculos para examinar órgãos, tendões e esqueleto.</p>
  <p className="hint">As diferenças entre modelos masculino e feminino são médias ilustrativas de ombros, pelve e distribuição externa. Existe ampla variação individual; os controles não estimam percentual real de gordura ou massa muscular.</p>
  <details className="avatar-credit"><summary>Limitações e fonte</summary>
   <p>Camadas tridimensionais esquemáticas produzidas no próprio aplicativo com Three.js. O esqueleto original do Personal Gorila foi preservado e adaptado. Não indicado para diagnóstico, planejamento clínico ou avaliação corporal precisa.</p>
  </details>
 </section>;
}
