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
 let root=gltf.scene;
 // Hold immutable vertex snapshots so edits do not accumulate distortions.
 root.updateMatrixWorld(true);
 const bounds=new THREE.Box3().setFromObject(root);
 const size=bounds.getSize(new THREE.Vector3());
 if(!(size.y>0.2))throw new Error('Modelo humano 3D inválido');
 if(sex==='female'&&(size.y/size.x<1.85||!hasCompleteLegs(root))){
  root=finishLegs(root,bounds);
  bounds.setFromObject(root);
 }else if(!hasCompleteLegs(root)){disposeRealisticHuman(root);throw new Error('Modelo GLB cortado: pernas ausentes ou malha incompatível')}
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

// The Mint female asset ends at mid-thigh. Sample its two cut surfaces
// before fitting the lower limbs in the same coordinate system.
function finishLegs(root,bounds){
 const H=bounds.max.y-bounds.min.y, mid=bounds.getCenter(new THREE.Vector3());
 const points=[[],[]], texels=[];
 const v=new THREE.Vector3();
 root.traverse(m=>{
  if(!m.isMesh)return;
  const {position,uv}=m.geometry.attributes;
  for(let i=0;i<position.count;i++){
   m.getVertexPosition(i,v).applyMatrix4(m.matrixWorld);
   const y=(v.y-bounds.min.y)/H, x=(v.x-mid.x)/H;
   if(y>.055||Math.abs(x)>.195)continue;
   points[Number(x>0)].push(v.clone());
   if(y>.019&&uv&&m.material.map)texels.push([m.material.map,new THREE.Vector2().fromBufferAttribute(uv,i)]);
  }
 });
 const skin=new THREE.MeshStandardMaterial({color:0xe9bfa6,roughness:.76});
 try{
  const canvas=document.createElement('canvas');canvas.width=canvas.height=256;
  const ctx=canvas.getContext('2d',{willReadFrequently:true});
  const map=texels[0][0];ctx.drawImage(map.image,0,0,256,256);
  const pixels=ctx.getImageData(0,0,256,256).data, samples=[];
  for(const [texture,uv] of texels){
   if(texture!==map)continue;
   map.transformUv(uv);
   const i=4*(Math.floor(uv.y*256)*256+Math.floor(uv.x*256));
   const [r,g,b]=pixels.subarray(i,i+3);
   if(r>132&&r>b+12&&g>b&&g>85)samples.push((r<<16)+(g<<8)+b);
  }
  if(samples.length)skin.color.setHex(samples.sort((a,b)=>a-b)[Math.floor(samples.length*.5)]);
 }catch{/* Use the neutral skin swatch if pixels are unavailable. */}
 const shoe=new THREE.MeshStandardMaterial({color:0xe4e7ec,roughness:.76});
 const sole=new THREE.MeshStandardMaterial({color:0x626979,roughness:.9});
 const group=new THREE.Group();
 group.add(root);
 const L=H*.52;
 for(let k=0;k<2;k++){
  const sign=k?1:-1;
  const box=new THREE.Box3().setFromPoints(points[k]);
  const size=box.getSize(new THREE.Vector3()),center=box.getCenter(new THREE.Vector3());
  const rx=size.x/H>.065&&size.x/H<.16?size.x*.5:H*.059;
  const rz=size.z/H>.07&&size.z/H<.21?size.z*.5:H*.074;
  const cx=Math.abs(center.x-mid.x)/H>.045?center.x:mid.x+sign*H*.09;
  const cz=points[k].length?center.z:mid.z;
  // Each section describes height from floor, radii, lateral and forward offsets.
  function surface(rows,material){
   const curves=[1,2,3,4].map(d=>new THREE.CatmullRomCurve3(rows.map(row=>new THREE.Vector3(row[0],row[d],0)),false,'catmullrom',.38));
   const verts=[],indices=[],N=48,M=(rows.length-1)*5;
   for(let i=0;i<=M;i++){
    const [a,b,u,f]=curves.map(curve=>curve.getPoint(i/M));
    for(let j=0;j<N;j++){
     const t=j*2*Math.PI/N;
     const z=b.y*Math.sin(t);
     verts.push(cx+rx*(u.y*sign+a.y*Math.cos(t)+sign*.09*z),bounds.min.y+L*(a.x-1),cz+rz*(f.y+z));
     if(i){
      const p=(i-1)*N+j,q=(i-1)*N+(j+1)%N;
      indices.push(p,p+N,q,q,p+N,q+N);
     }
    }
   }
   const geo=new THREE.BufferGeometry();
   geo.setAttribute('position',new THREE.Float32BufferAttribute(verts,3));geo.setIndex(indices);geo.computeVertexNormals();
   group.add(new THREE.Mesh(geo,material));
  }
  surface([[.055,.2,.23,.22,.02],[.105,.39,.37,.21,.01],[.16,.42,.39,.21,0],[.21,.38,.36,.2,-.02],[.33,.46,.45,.19,-.07],[.49,.66,.61,.16,-.12],[.56,.69,.64,.13,-.1],[.65,.61,.55,.1,-.02],[.71,.56,.52,.08,.065],[.76,.6,.57,.07,.1],[.81,.62,.6,.06,.07],[.9,.78,.78,.03,.015],[.98,.94,.93,0,0],[1.035,1,1,0,0],[1.075,.82,.82,0,0],[1.09,.01,.01,0,0]],skin);
  surface([[.018,.48,.94,.22,.49],[.045,.55,1.03,.22,.49],[.085,.54,.98,.22,.46],[.104,.5,.79,.22,.28],[.14,.46,.48,.22,0],[.154,.43,.42,.22,0],[.157,.31,.31,.22,0]],shoe);
  surface([[0,0,0,.22,.49],[.004,.52,1,.22,.49],[.025,.57,1.06,.22,.49],[.044,.56,1.05,.22,.49],[.046,.49,.98,.22,.49]],sole);
 }
 group.updateMatrixWorld(true);
 return group;
}
