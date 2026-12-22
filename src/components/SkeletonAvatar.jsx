import React,{useEffect,useRef,useState} from 'react';
import * as THREE from 'three';
import {OrbitControls} from 'three/examples/jsm/controls/OrbitControls.js';
import {buildAnatomy,LAYERS} from './AnatomyLayers3D.js';

// An educational, locally generated atlas. No download, personal health inference, or medical accuracy claim.
const DEFAULT={sex:'male',height:170,muscle:55,fat:22,opacity:65,visible:{bones:true,cartilage:false,tendons:true,muscles:true,organs:false,fat:false,skin:false}};
const PRESETS={
 exterior:{skin:true,fat:false,muscles:false,tendons:false,cartilage:false,organs:false,bones:false},
 muscular:{skin:false,fat:false,muscles:true,tendons:true,cartilage:true,organs:false,bones:true},
 interno:{skin:false,fat:false,muscles:false,tendons:false,cartilage:true,organs:true,bones:true},
 composicao:{skin:true,fat:true,muscles:true,tendons:false,cartilage:false,organs:false,bones:false}
};
const localKey='personal-gorila-avatar-v04';
function saved(){try{const d=JSON.parse(localStorage.getItem(localKey));return d&&typeof d==='object'?{...DEFAULT,...d,visible:{...DEFAULT.visible,...d.visible}}:DEFAULT}catch{return DEFAULT}}
export default function SkeletonAvatar(){
 const [config,setConfig]=useState(saved),[message,setMessage]=useState('Preparando visualização anatômica…'),mount=useRef(null),groupsRef=useRef(null);
 useEffect(()=>{try{localStorage.setItem(localKey,JSON.stringify(config))}catch{}},[config]);
 useEffect(()=>{
  const node=mount.current;if(!node)return;
  let renderer,controls,frame=0,observer=null,disposed=false,anatomy;
  const scene=new THREE.Scene();scene.background=new THREE.Color('#101a28');
  const camera=new THREE.PerspectiveCamera(36,1,.01,80);
  try{
   renderer=new THREE.WebGLRenderer({antialias:true,powerPreference:'low-power'});
   renderer.outputColorSpace=THREE.SRGBColorSpace;
   renderer.setPixelRatio(Math.min(window.devicePixelRatio||1,1.4));
   node.appendChild(renderer.domElement);
   scene.add(new THREE.HemisphereLight(0xe7f1ff,0x27354b,2.4));
   const light=new THREE.DirectionalLight(0xffe8c6,2.2);light.position.set(2,5,5);scene.add(light);
   const rim=new THREE.DirectionalLight(0x92bde3,1);rim.position.set(-3,2,-4);scene.add(rim);
   anatomy=buildAnatomy({sex:config.sex,height:config.height,muscle:config.muscle,fat:config.fat});
   scene.add(anatomy.root);groupsRef.current=anatomy.groups;
   const bounds=new THREE.Box3().setFromObject(anatomy.root),center=bounds.getCenter(new THREE.Vector3()),size=bounds.getSize(new THREE.Vector3());
   anatomy.root.position.sub(center);
   camera.position.set(0,size.y*.12,size.y*1.95);
   controls=new OrbitControls(camera,renderer.domElement);
   controls.enableDamping=true;controls.dampingFactor=.09;controls.enablePan=false;
   controls.minDistance=size.y*.6;controls.maxDistance=size.y*3.7;controls.target.set(0,0,0);controls.update();
   const resize=()=>{if(disposed)return;const w=node.clientWidth||320,h=node.clientHeight||420;renderer.setSize(w,h,false);camera.aspect=w/h;camera.updateProjectionMatrix()};
   if(typeof ResizeObserver!=='undefined'){observer=new ResizeObserver(resize);observer.observe(node)}else window.addEventListener('resize',resize);
   resize();
   const draw=()=>{if(disposed)return;frame=requestAnimationFrame(draw);controls.update();renderer.render(scene,camera)};draw();
   setMessage('Modelo anatômico ilustrativo pronto. Arraste para girar e amplie com dois dedos.');
  }catch(err){setMessage('O dispositivo não conseguiu iniciar o visualizador 3D. Tente um navegador com WebGL.');}
  return ()=>{disposed=true;cancelAnimationFrame(frame);observer?.disconnect();controls?.dispose();if(anatomy){scene.remove(anatomy.root);anatomy.root.userData.dispose?.();}groupsRef.current=null;renderer?.dispose();renderer?.domElement?.remove()};
 },[config.sex,config.height,config.muscle,config.fat]);
 useEffect(()=>{
  if(!groupsRef.current)return;
  for(const layer of LAYERS){
   const group=groupsRef.current[layer.id];if(!group)continue;
   group.visible=!!config.visible[layer.id];
   if(layer.id==='bones')continue;
   group.traverse(obj=>{if(!obj.isMesh)return;
    // Preserve each material's anatomical base transparency.
    const mat=obj.material;
    if(mat.userData.baseOpacity===undefined)mat.userData.baseOpacity=mat.opacity;
    const factor=layer.id==='skin'||layer.id==='fat'?config.opacity/100:1;
    mat.opacity=mat.userData.baseOpacity*factor;mat.transparent=mat.opacity<1;mat.depthWrite=mat.opacity>=1;
   });
  }
 },[config]);
 function choosePreset(id){setConfig(c=>({...c,visible:{...PRESETS[id]}}))}
 return <section className="card avatar-card">
  <h2>Avatar anatômico 3D</h2>
  <p className="hint">Camadas didáticas independentes. O modelo é esquemático e não representa fielmente todas as estruturas ou uma anatomia individual.</p>
  <div className="avatar-choices" role="group" aria-label="Modelo anatômico">
   <button className={config.sex==='male'?'primary':'outline'} onClick={()=>setConfig(c=>({...c,sex:'male'}))}>Masculino</button>
   <button className={config.sex==='female'?'primary':'outline'} onClick={()=>setConfig(c=>({...c,sex:'female'}))}>Feminino</button>
  </div>
  <div ref={mount} className="avatar-viewport" aria-label="Visualização tridimensional didática de corpo humano com camadas anatômicas"/>
  <p className="avatar-status" role="status">{message}</p>
  <div className="avatar-presets">
   <button className="outline" onClick={()=>choosePreset('exterior')}>Externo</button>
   <button className="outline" onClick={()=>choosePreset('muscular')}>Muscular</button>
   <button className="outline" onClick={()=>choosePreset('interno')}>Interno</button>
   <button className="outline" onClick={()=>choosePreset('composicao')}>Composição</button>
  </div>
  <h3>Camadas visíveis</h3>
  <div className="avatar-layers">{LAYERS.map(item=><label key={item.id} className="avatar-layer">
   <input type="checkbox" checked={!!config.visible[item.id]} onChange={e=>setConfig(c=>({...c,visible:{...c.visible,[item.id]:e.target.checked}}))}/>
   <span className="avatar-dot" style={{background:item.color}}/>
   <span>{item.label}</span>
  </label>)}</div>
  <label className="avatar-range">Transparência da pele e gordura: {config.opacity}%
   <input type="range" min="15" max="100" step="5" value={config.opacity} onChange={e=>setConfig(c=>({...c,opacity:Number(e.target.value)}))}/>
  </label>
  <details className="avatar-advanced"><summary>Personalizar proporções</summary>
   <p className="hint">Diferenças de proporções são médias ilustrativas e não determinam o corpo de uma pessoa.</p>
   <label>Altura de referência: {config.height} cm<input type="range" min="140" max="205" step="1" value={config.height} onChange={e=>setConfig(c=>({...c,height:Number(e.target.value)}))}/></label>
   <label>Volume muscular ilustrativo: {config.muscle}%<input type="range" min="0" max="100" step="5" value={config.muscle} onChange={e=>setConfig(c=>({...c,muscle:Number(e.target.value)}))}/></label>
   <label>Gordura ilustrativa: {config.fat}%<input type="range" min="5" max="55" step="1" value={config.fat} onChange={e=>setConfig(c=>({...c,fat:Number(e.target.value)}))}/></label>
  </details>
  <p className="hint">Esta visualização não calcula percentual de gordura, massa muscular ou medidas reais. Todos os elementos são gerados no próprio aparelho e podem funcionar offline após o aplicativo estar armazenado.</p>
  <details className="avatar-credit"><summary>Origem do modelo</summary><p>Atlas geométrico ilustrativo gerado pelo próprio aplicativo com Three.js, aproveitando o esqueleto interno anterior. Não utiliza nem afirma possuir um atlas médico de tecidos reais.</p></details>
 </section>;
}
