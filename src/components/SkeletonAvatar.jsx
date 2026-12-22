import React,{useEffect,useRef,useState} from 'react';
import * as THREE from 'three';
import {GLTFLoader} from 'three/examples/jsm/loaders/GLTFLoader.js';
import {OrbitControls} from 'three/examples/jsm/controls/OrbitControls.js';
import {buildInternalSkeleton} from './InternalSkeleton3D.js';

const MODEL_URL='https://tevy.dev/models/skeleton/v1/lod1.glb';
const MODEL_CACHE='personal-gorila-3d-cc0-v1';
const modelRequest=()=>new Request(MODEL_URL,{mode:'cors'});
async function loadSkeletonBytes(){
 if('caches' in window){
  const cache=await caches.open(MODEL_CACHE);
  const hit=await cache.match(modelRequest());
  if(hit)return hit.arrayBuffer();
  const response=await fetch(MODEL_URL,{mode:'cors'});
  if(!response.ok)throw new Error('Falha ao buscar modelo externo');
  await cache.put(modelRequest(),response.clone());
  return response.arrayBuffer();
 }
 const response=await fetch(MODEL_URL);
 if(!response.ok)throw new Error('Arquivo 3D indisponível');
 return response.arrayBuffer();
}
function release(root){
 root?.traverse(object=>{
  if(object.geometry)object.geometry.dispose?.();
  if(object.material){
   const materials=Array.isArray(object.material)?object.material:[object.material];
   materials.forEach(mat=>{Object.values(mat).forEach(v=>{if(v?.isTexture)v.dispose()});mat.dispose?.()});
  }
 });
 root?.userData?.dispose?.();
}
export default function SkeletonAvatar(){
 const mount=useRef(null),[status,setStatus]=useState('Carregando esqueleto 3D…'),[source,setSource]=useState(''),[angle,setAngle]=useState('frente');
 useEffect(()=>{
  const node=mount.current;if(!node)return;
  let disposed=false,sceneRoot=null,animation=null,frame=0;
  const scene=new THREE.Scene();
  scene.background=new THREE.Color(0x101a28);
  const camera=new THREE.PerspectiveCamera(37,1,.01,100);
  const renderer=new THREE.WebGLRenderer({antialias:true,alpha:false,powerPreference:'low-power'});
  renderer.setPixelRatio(Math.min(window.devicePixelRatio||1,1.6));
  renderer.outputColorSpace=THREE.SRGBColorSpace;
  node.appendChild(renderer.domElement);
  scene.add(new THREE.HemisphereLight(0xe8f2ff,0x243446,2.4));
  const light=new THREE.DirectionalLight(0xffe7b1,2.3);light.position.set(3,4,6);scene.add(light);
  const backLight=new THREE.DirectionalLight(0x8aabc8,.9);backLight.position.set(-3,2,-4);scene.add(backLight);
  const controls=new OrbitControls(camera,renderer.domElement);
  controls.enablePan=false;controls.enableDamping=true;controls.dampingFactor=.08;controls.minDistance=1.2;controls.maxDistance=9;
  function fit(root){
   const bounds=new THREE.Box3().setFromObject(root),size=bounds.getSize(new THREE.Vector3()),center=bounds.getCenter(new THREE.Vector3()),height=Math.max(size.y,.3);
   root.position.sub(center);
   const group=new THREE.Group();group.add(root);scene.add(group);sceneRoot=group;
   camera.position.set(0,height*.16,height*2.1);
   controls.target.set(0,0,0);controls.minDistance=height*.6;controls.maxDistance=height*4;controls.update();
  }
  function fallback(){
   if(disposed)return;
   try{
    const root=buildInternalSkeleton();fit(root);setSource('Modelo interno de reserva');setStatus('Modelo externo indisponível: esqueleto interno exibido.');
   }catch{setStatus('Não foi possível abrir o visualizador 3D neste dispositivo.')}
  }
  const clock=new THREE.Clock();
  const resize=()=>{
   if(disposed)return;
   const width=node.clientWidth||320,height=node.clientHeight||420;
   renderer.setSize(width,height,false);camera.aspect=width/height;camera.updateProjectionMatrix();
  };
  const observer=new ResizeObserver(resize);observer.observe(node);resize();
  const tick=()=>{
   if(disposed)return;
   frame=requestAnimationFrame(tick);
   const delta=Math.min(clock.getDelta(),.05);
   animation?.update(delta);controls.update();renderer.render(scene,camera);
  };tick();
  loadSkeletonBytes().then(bytes=>new Promise((resolve,reject)=>{
   new GLTFLoader().parse(bytes,'',resolve,reject);
  })).then(gltf=>{
   if(disposed){release(gltf.scene);return}
   fit(gltf.scene);
   const idle=gltf.animations?.find(a=>/idle/i.test(a.name));
   if(idle){animation=new THREE.AnimationMixer(gltf.scene);animation.clipAction(idle).play()}
   setSource('Walking Skeleton · CC0 1.0');setStatus('Modelo 3D carregado. Arraste para girar e use dois dedos para ampliar.');
  }).catch(fallback);
  return ()=>{disposed=true;cancelAnimationFrame(frame);observer.disconnect();controls.dispose();animation?.stopAllAction();if(sceneRoot)release(sceneRoot);renderer.dispose();renderer.domElement.remove()};
 },[]);
 // A view change can be handled without unmounting the Three.js canvas.
 const rotationTarget=angle==='costas'?Math.PI:angle==='lado'?Math.PI/2:0;
 useEffect(()=>{const node=mount.current;if(!node)return;const canvas=node.querySelector('canvas');if(canvas)canvas.style.setProperty('--avatar-view',String(rotationTarget))},[rotationTarget]);
 return <section className="card avatar-card">
   <h2>Avatar anatômico 3D</h2>
   <p className="hint">Visualização do esqueleto humano para explorar postura e anatomia. Não representa o desenvolvimento muscular individual.</p>
   <div ref={mount} className="avatar-viewport" aria-label="Esqueleto humano em visualização tridimensional interativa"/>
   <p className="avatar-status" role="status">{status}</p>
   <p className="hint">Gire arrastando o modelo. Amplie com gesto de pinça. O arquivo externo, após carregado com sucesso, é guardado no dispositivo para usos posteriores offline.</p>
   <details className="avatar-credit"><summary>Fonte e licença do modelo</summary><p>Modelo: {source||'Walking Skeleton'}, criado e disponibilizado por tevy. Licença CC0 1.0. <a href="https://tevy.dev/models/skeleton" target="_blank" rel="noopener noreferrer">Ver fonte e licença</a>.</p></details>
 </section>;
}
