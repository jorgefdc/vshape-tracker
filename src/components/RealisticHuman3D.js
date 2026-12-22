import * as THREE from 'three';
import {GLTFLoader} from 'three/examples/jsm/loaders/GLTFLoader.js';
import {DEFAULT_MEASURES} from './HumanAvatar3D.js';

// Two lightweight, continuous-body GLBs offered under CC0 by Mint.
// Source records are kept here for provenance and license review.
// Male: https://mint.gg/pt/modelos-3d-gratis/corpo-masculino-realista
// Female: https://mint.gg/pt/modelos-3d-gratis/corpo-feminino-realista
const SOURCES={
 male:'https://cdn.mint.gg/owned-artifacts/9cac30e546625e245083cfa106f9b263fbd166582b8c48ba0afaa549f6f3f3cc',
 female:'https://cdn.mint.gg/owned-artifacts/6c292244283ecd1c8cbc659dd661c2f9b15518a9e480154d097d3869433f7635'
};
const CACHE_NAME='personal-gorila-modelos-cc0-v06';
const clamp=(v,min,max)=>Math.max(min,Math.min(max,v));
const gaussian=(t,center,width)=>Math.exp(-.5*Math.pow((t-center)/width,2));
const measure=(values,base,key)=>clamp((Number(values[key])||base[key])/base[key],.75,1.28);

// Detect cropped/incomplete exports before showing them in the avatar.
// Two separated legs must be present in the lower-body band of the normalized world bounding box.
function hasCompleteLegs(root){
 root.updateMatrixWorld(true);
 const box=new THREE.Box3().setFromObject(root);
 const size=box.getSize(new THREE.Vector3()),center=box.getCenter(new THREE.Vector3());
 if(!Number.isFinite(size.y)||size.y<=0||size.y/Math.max(size.x,size.z)<1.4)return false;
 let left=0,right=0,total=0;
 const point=new THREE.Vector3();
 root.traverse(obj=>{
  if(!obj.isMesh||!obj.geometry?.attributes?.position)return;
  const positions=obj.geometry.attributes.position;
  const stride=Math.max(1,Math.floor(positions.count/6000));
  for(let i=0;i<positions.count;i+=stride){
   point.fromBufferAttribute(positions,i).applyMatrix4(obj.matrixWorld);
   const yn=(point.y-box.min.y)/size.y;
   if(yn<.12||yn>.36)continue;
   total++;
   const xn=(point.x-center.x)/size.x;
   if(xn<-.065)left++;
   if(xn>.065)right++;
  }
 });
 return total>=30&&left>=12&&right>=12;
}

export async function loadRealisticHuman(sex){
 const url=SOURCES[sex==='female'?'female':'male'];
 let buffer;
 if(typeof caches!=='undefined'){
  try{
   const cache=await caches.open(CACHE_NAME);
   const match=await cache.match(url);
   if(match)buffer=await match.arrayBuffer();
  }catch{/* Some browsers block persistent cross-origin cache. */}
 }
 if(!buffer){
  const response=await fetch(url,{mode:'cors'});
  if(!response.ok)throw new Error('Arquivo GLB não disponível: '+response.status);
  buffer=await response.arrayBuffer();
  if(buffer.byteLength>12_000_000||buffer.byteLength<1000)throw new Error('Tamanho inesperado do modelo 3D');
  if(typeof caches!=='undefined')try{
   const cache=await caches.open(CACHE_NAME);
   await cache.put(url,new Response(buffer.slice(0),{headers:{'Content-Type':'model/gltf-binary'}}));
  }catch{/* Cache is optional. */}
 }
 const gltf=await new Promise((resolve,reject)=>new GLTFLoader().parse(buffer,'',resolve,reject));
 if(!gltf.scene)throw new Error('GLB sem malha humana');
 const root=gltf.scene;
 // Hold immutable vertex snapshots so edits do not accumulate distortions.
 root.updateMatrixWorld(true);
 const bounds=new THREE.Box3().setFromObject(root);
 const size=bounds.getSize(new THREE.Vector3());
 if(!(size.y>0.2))throw new Error('Modelo humano 3D inválido');
 if(!hasCompleteLegs(root)){disposeRealisticHuman(root);throw new Error('Modelo GLB cortado: pernas ausentes ou malha incompatível')}
 const references=[];
 root.traverse(obj=>{
  if(!obj.isMesh||obj.isSkinnedMesh||!obj.geometry?.attributes?.position)return;
  obj.geometry=obj.geometry.clone();
  references.push({mesh:obj,baseline:new Float32Array(obj.geometry.attributes.position.array)});
 });
 const cacheMeta={bounds,refs:references,sex};
 root.userData.personalGorilaRealistic=cacheMeta;
 return root;
}
export function deformRealisticHuman(root,values,sex){
 const metadata=root.userData.personalGorilaRealistic;
 if(!metadata)return;
 const base=DEFAULT_MEASURES[sex]||DEFAULT_MEASURES.male;
 const normalized={};
 for(const key of ['shoulders','chest','waist','hips','armLeft','armRight','thighLeft','thighRight','calfLeft','calfRight'])normalized[key]=measure(values,base,key);
 const bounds=metadata.bounds;
 const height=bounds.max.y-bounds.min.y,center=bounds.getCenter(new THREE.Vector3());
 root.updateMatrixWorld(true);
 for(const {mesh,baseline} of metadata.refs){
  const attr=mesh.geometry.attributes.position;
  const localToRoot=new THREE.Matrix4().copy(root.matrixWorld).invert().multiply(mesh.matrixWorld);
  const rootToLocal=localToRoot.clone().invert();
  const v=new THREE.Vector3();
  for(let i=0;i<attr.count;i++){
   v.fromArray(baseline,i*3).applyMatrix4(localToRoot);
   const y=clamp((v.y-bounds.min.y)/height,0,1);
   const x=v.x-center.x,z=v.z-center.z;
   // Smooth overlapping radial influence bands avoid gaps, joints and volume seams.
   const shoulder=gaussian(y,.76,.073),chest=gaussian(y,.68,.09);
   const waist=gaussian(y,.57,.065),hips=gaussian(y,.47,.075);
   const thigh=gaussian(y,.32,.105),calf=gaussian(y,.16,.07);
   const armInfluence=gaussian(y,.61,.14)*clamp((Math.abs(x)/Math.max(.2,bounds.max.x-center.x)-.34)*2.4,0,1);
   const side=x<0?'Left':'Right';
   const ratioArm=normalized['arm'+side];
   const ratioThigh=normalized['thigh'+side],ratioCalf=normalized['calf'+side];
   const radial=1+(normalized.shoulders-1)*shoulder*.55+(normalized.chest-1)*chest*.45+
    (normalized.waist-1)*waist*.54+(normalized.hips-1)*hips*.50+
    (ratioThigh-1)*thigh*.35+(ratioCalf-1)*calf*.35+(ratioArm-1)*armInfluence*.25;
   const sx=clamp(radial,.80,1.25),sz=clamp(radial,.80,1.25);
   v.x=center.x+x*sx;v.z=center.z+z*sz;
   v.applyMatrix4(rootToLocal);
   attr.setXYZ(i,v.x,v.y,v.z);
  }
  attr.needsUpdate=true;mesh.geometry.computeVertexNormals();mesh.geometry.computeBoundingSphere();
 }
}
export function disposeRealisticHuman(root){
 const usedGeo=new Set(),usedMat=new Set(),usedTex=new Set();
 root.traverse(obj=>{
  if(obj.geometry)usedGeo.add(obj.geometry);
  for(const mat of (Array.isArray(obj.material)?obj.material:obj.material?[obj.material]:[])){
   usedMat.add(mat);
   for(const val of Object.values(mat))if(val?.isTexture)usedTex.add(val);
  }
 });
 for(const x of usedGeo)x.dispose();
 for(const x of usedTex)x.dispose();
 for(const x of usedMat)x.dispose();
}
export const MODEL_PROVENANCE={
 male:'https://mint.gg/pt/modelos-3d-gratis/corpo-masculino-realista',
 female:'https://mint.gg/pt/modelos-3d-gratis/corpo-feminino-realista'
};
