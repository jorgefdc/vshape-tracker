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
  attr.needsUpdate=true;mesh.geometry.computeVertexNormals();blendContours(mesh.geometry);mesh.geometry.computeBoundingSphere();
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


// Cut both thighs above the old hem. Reuse every cut edge as the first
// strip of the extension, including vertices introduced by triangulation.
function finishLegs(root,bounds){
 const H=bounds.max.y-bounds.min.y,mid=bounds.getCenter(new THREE.Vector3());
 const origin=new THREE.Vector3(mid.x,bounds.min.y,mid.z);
 const cut=.113017,parts=[],rings=[[],[]],group=new THREE.Group();
 const local=p=>p.sub(origin).divideScalar(H);
 root.traverse(m=>{
  if(!m.isMesh||!m.geometry.attributes.position)return;
  const g=m.geometry,uv=g.attributes.uv,ids=g.index?.array;
  const vertices=[],faces=[],edges=[],crossings=new Map(),weld=new Map();
  for(let i=0;i<g.attributes.position.count;i++){
   const p=local(m.getVertexPosition(i,new THREE.Vector3()).applyMatrix4(m.matrixWorld));
   vertices.push({p,u:uv?new THREE.Vector2().fromBufferAttribute(uv,i):new THREE.Vector2()});
  }
  function split(i,j){
   const key=Math.min(i,j)+':'+Math.max(i,j);
   if(crossings.has(key))return crossings.get(key);
   const a=vertices[i],b=vertices[j],t=(cut-a.p.y)/(b.p.y-a.p.y);
   const p=a.p.clone().lerp(b.p,t);p.y=cut;
   const tag=Math.round(p.x*1e6)+':'+Math.round(p.z*1e6);
   if(!weld.has(tag)){
    weld.set(tag,vertices.length);vertices.push({p,u:a.u.clone().lerp(b.u,t)});
    rings[Number(p.x>0)].push(p);
   }
   const id=weld.get(tag);crossings.set(key,id);return id;
  }
  const count=ids?ids.length:vertices.length;
  for(let i=0;i<count;i+=3){
   const tri=[0,1,2].map(j=>ids?ids[i+j]:i+j);
   const poly=[];
   for(let j=0;j<3;j++){
    const a=tri[j],b=tri[(j+1)%3];
    const keep=id=>vertices[id].p.y>=cut||Math.abs(vertices[id].p.x)>.214;
    if(keep(a))poly.push(a);
    if(keep(a)!==keep(b)&&vertices[a].p.y!==vertices[b].p.y)poly.push(split(a,b));
   }
   for(let j=2;j<poly.length;j++)faces.push(poly[0],poly[j-1],poly[j]);
   for(let j=0;j<poly.length;j++){
    const a=poly[j],b=poly[(j+1)%poly.length];
    if(a!==b&&vertices[a].p.y===cut&&vertices[b].p.y===cut)edges.push([a,b]);
   }
  }
  parts.push({m,vertices,faces,edges});
 });
 if(rings.some(r=>r.length<5))throw Error('Contorno das coxas incompleto');
 const sections=rings.map(r=>{
  const box=new THREE.Box3().setFromPoints(r);
  return {c:box.getCenter(new THREE.Vector3()),r:box.getSize(new THREE.Vector3()).multiplyScalar(.5)};
 });
 // Height, transverse radius, depth, lateral drift, forward offset.
 const rows=[[cut,1,1,0,0],[.066,.979,.98,.003,0],[.014,.906,.906,.008,.003],
 [-.052,.77,.765,.014,.009],[-.106,.63,.61,.017,.015],[-.139,.595,.57,.017,.017],
 [-.164,.57,.55,.017,.012],[-.19,.535,.52,.018,.002],[-.226,.602,.596,.024,-.009],
 [-.263,.61,.605,.029,-.015],[-.31,.534,.542,.031,-.016],[-.38,.372,.393,.031,-.012],
 [-.424,.315,.331,.032,-.008],[-.447,.345,.356,.033,-.004],[-.462,.34,.42,.034,.002],
 [-.478,.38,.612,.035,.014],[-.493,.52,.977,.04,.039],[-.507,.58,1.08,.042,.046],
 [-.518,.542,1.037,.042,.047],[-.523,.45,.93,.042,.047]];
 const curves=[1,2,3,4].map(k=>new THREE.CatmullRomCurve3(rows.map(row=>new THREE.Vector3(row[0],row[k],0)),false,'catmullrom',.42));
 const bands=Array.from({length:(rows.length-1)*4},(_,i)=>curves.map(c=>c.getPoint((i+1)/((rows.length-1)*4))));
 for(const {m,vertices,faces,edges} of parts){
  if(!faces.length)continue;
  const paths=new Map(),tips=[];
  function path(id){
   if(paths.has(id))return paths.get(id);
   const {p,u}=vertices[id],k=Number(p.x>0),sign=k?1:-1,{c,r}=sections[k];
   const dx=p.x-c.x,dz=p.z-c.z,angle=Math.atan2(dz/r.z,dx/r.x);
   const line=[id];
   for(const [a,b,l,f] of bands){
    const blend=THREE.MathUtils.smoothstep(cut-a.x,0,.105);
    const x=THREE.MathUtils.lerp(dx,r.x*Math.cos(angle),blend);
    const z=THREE.MathUtils.lerp(dz,r.z*Math.sin(angle),blend);
    const pos=new THREE.Vector3(c.x+x*a.y+sign*(l.y+f.y*.11+z*.08*Math.min(1,f.y*16)),a.x,c.z+z*b.y+f.y);
    line.push(vertices.length);vertices.push({p:pos,u});
   }
   if(tips[k]===undefined){tips[k]=vertices.length;vertices.push({p:new THREE.Vector3(c.x+.047*sign,-.524,c.z+.047),u})}
   line.push(tips[k]);paths.set(id,line);return line;
  }
  for(const [i,j] of edges){
   const a=path(i),b=path(j);
   for(let k=1;k<a.length;k++){
    faces.push(b[k-1],a[k-1],a[k]);
    if(a[k]!==b[k])faces.push(b[k-1],a[k],b[k]);
   }
  }
  const pos=[],tex=[],rest=[],normals=[],remap=new Map();
  const indices=faces.map(id=>{
   if(remap.has(id))return remap.get(id);
   const {p,u}=vertices[id],idx=pos.length/3;
   remap.set(id,idx);
   normals.push(...smoothBody(p,sections));
   rest.push(p.x,p.y,p.z);tex.push(u.x,u.y);
   pos.push(p.x*H+origin.x,p.y*H+origin.y,p.z*H+origin.z);
   return idx;
  });
  const geo=new THREE.BufferGeometry();
  for(const [key,data,n] of [['position',pos,3],['uv',tex,2],['restBody',rest,3],['contourNormal',normals,4]])geo.setAttribute(key,new THREE.Float32BufferAttribute(data,n));
  geo.setIndex(indices);geo.computeVertexNormals();blendContours(geo);
  const src=Array.isArray(m.material)?m.material[0]:m.material;
  const mat=new THREE.MeshStandardMaterial({map:src.map||null,color:src.color,roughness:.8,side:THREE.DoubleSide});
  mat.onBeforeCompile=shader=>{
   shader.vertexShader='attribute vec3 restBody; varying vec3 bodyCoord;\n'+shader.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\nbodyCoord=restBody;');
   shader.fragmentShader='varying vec3 bodyCoord;\n'+shader.fragmentShader.replace('#include <map_fragment>',`
    #include <map_fragment>
    float ax=abs(bodyCoord.x), h=bodyCoord.y;
    // Use the same rest-space thigh boundary as the mesh cut. Hands
    // stay outside this band even when the hip measurement changes.
    float hipMask=1.0-smoothstep(.214,.230,ax);
    float trunk=mix(hipMask,1.0-smoothstep(.144,.157,ax),smoothstep(.31,.40,h));
    float region=max(1.0-smoothstep(-.01,.0,h),trunk);
    float front=smoothstep(-.05,.04,bodyCoord.z);
    float edge=.132+(.076+.026*front)*smoothstep(.012,.136,ax);
    float waist=.266-.016*front*(1.0-smoothstep(.0,.126,ax));
    float briefs=smoothstep(edge-.0015,edge+.0015,h)*(1.0-smoothstep(waist-.0015,waist+.0015,h));
    float bandEdge=.493+.009*front*(1.0-smoothstep(.0,.07,ax));
    float band=smoothstep(bandEdge-.002,bandEdge+.002,h);
    float back=1.0-front;
    float scoop=.59+.071*smoothstep(.0,.085,ax);
    float strap=smoothstep(.071,.08,ax)*(1.0-smoothstep(.094,.103,ax));
    float top=mix(.651,.697,back);
    float neckline=mix(.592+.061*smoothstep(.0,.089,ax),scoop,back);
    float bra=band*max(1.0-smoothstep(neckline-.002,neckline+.002,h),strap*(1.0-smoothstep(top-.004,top,h)));
    float trim=1.0-smoothstep(.001,.0035,min(abs(h-edge),min(abs(h-waist),abs(h-bandEdge))));
    vec3 tone=vec3(.792,.548,.416);
    vec3 cloth=mix(vec3(.258,.109,.154),vec3(.52,.265,.288),trim);
    float upper=1.0-smoothstep(.701,.734,h);
    float oldFabric=1.0-smoothstep(.045,.17,diffuseColor.r-diffuseColor.b);
    float armLimit=1.0-smoothstep(.108,.124,ax);
    region=mix(region,max(armLimit,oldFabric*(1.0-smoothstep(.14,.161,ax))),smoothstep(.485,.554,h));
    diffuseColor.rgb=mix(diffuseColor.rgb,mix(tone,cloth,max(briefs,bra)),region*upper);
   `);
  };
  group.add(new THREE.Mesh(geo,mat));
 }
 group.updateMatrixWorld(true);
 return group;
}

// Fit smooth cross sections over the old fabric folds. Use their derivatives
// for shading so UV splits and the thigh cut share a continuous normal.
function contour(y,leg){
 const bell=(a,w)=>Math.exp(-((y-a)**2)/(2*w*w));
 if(leg)return [.062+.044*y-.14*y*y,.075+.07*y-.18*y*y,.003-.022*y];
 return [.091+.048*bell(.205,.092)+.022*bell(.56,.077),
         .072+.037*bell(.21,.108)+.016*bell(.563,.08),
         -.006*bell(.23,.085)+.004*bell(.36,.075)];
}
// Extend a ray from each thigh axis to the hip ellipse. Interpolate both
// surfaces over a shared band instead of leaving the original shorts between them.
function outerHip(y,side,c,co,si){
 const [a,b,d]=contour(y,true),[rx,rz,z]=contour(y,false);
 const x=c.x+side*(.093-y)*.058, depth=c.z+d;
 const u=a*co,v=b*si;
 const A=(u/rx)**2+(v/rz)**2;
 const B=x*u/(rx*rx)+(depth-z)*v/(rz*rz);
 const C=(x/rx)**2+((depth-z)/rz)**2-1;
 const hit=(-B+Math.sqrt(Math.max(0,B*B-A*C)))/A;
 const t=THREE.MathUtils.smoothstep(y,.104,.246);
 const k=1+(hit-1)*t;
 return [x+k*u,depth+k*v];
}
function smoothBody(p,sections){
 const h=p.y,lateral=Math.abs(p.x);
 const smoothStep=THREE.MathUtils.smoothstep;
 if(h<.012||h>.30||lateral>=.211)return baseContour(p,sections);
 const side=p.x<0?-1:1,c=sections[Number(side>0)].c;
 const [a,b,d]=contour(h,true);
 const x=(p.x-c.x-side*(.093-h)*.058)/a,z=(p.z-c.z-d)/b;
 const len=Math.hypot(x,z);
 const w=smoothStep(lateral,.055,.094)*(1-smoothStep(lateral,.188,.211))*
  smoothStep(h,.012,.07)*(1-smoothStep(h,.25,.30))*smoothStep(len,.22,.5);
 if(!w)return baseContour(p,sections);
 const co=x/len,si=z/len;
 const sample=(y,t)=>outerHip(y,side,c,co*Math.cos(t)-si*Math.sin(t),si*Math.cos(t)+co*Math.sin(t));
 const [px,pz]=sample(h,0),lo=sample(h-.0001,0),hi=sample(h+.0001,0);
 const left=sample(h,-.001),right=sample(h,.001);
 const nx=right[1]-left[1],nz=left[0]-right[0];
 const ny=-(nx*(hi[0]-lo[0])+nz*(hi[1]-lo[1]))/.0002;
 const norm=Math.hypot(nx,ny,nz)||1;
 const prev=baseContour(p,sections);
 p.x+=(px-p.x)*w;p.z+=(pz-p.z)*w;
 const keep=(1-w)*prev[3],weight=w+keep;
 return [(keep*prev[0]+w*nx/norm)/weight,(keep*prev[1]+w*ny/norm)/weight,
  (keep*prev[2]+w*nz/norm)/weight,weight];
}
function baseContour(p,sections){
 const y=p.y,ax=Math.abs(p.x),leg=y<.162;
 const smooth=THREE.MathUtils.smoothstep;
 if(y<-.075||y>.528||ax>.175)return [0,0,0,0];
 const w=leg?smooth(y,-.075,.022)*(1-smooth(y,.116,.162)):
   smooth(y,.162,.256)*(1-smooth(y,.459,.528));
 const weight=w*(1-smooth(ax,.149,.175));
 if(weight<=0)return [0,0,0,0];
 const side=p.x<0?-1:1;
 const c=leg?sections[Number(side>0)].c:null;
 const cx=leg?c.x+side*(.093-y)*.058:0,cz=leg?c.z:0;
 const [rx,rz,z0]=contour(y,leg);
 const dx=(p.x-cx)/rx,dz=(p.z-cz-z0)/rz,len=Math.hypot(dx,dz);
 if(len<.38)return [0,0,0,0];
 const co=dx/len,si=dz/len;
 p.x+=weight*(cx+rx*co-p.x);
 p.z+=weight*(cz+z0+rz*si-p.z);
 const lo=contour(y-.0005,leg),hi=contour(y+.0005,leg);
 const nx=co/rx,nz=si/rz;
 const ny=-nx*((leg?-.058*side:0)+1000*(hi[0]-lo[0])*co)-nz*1000*((hi[1]-lo[1])*si+hi[2]-lo[2]);
 const mag=Math.hypot(nx,ny,nz);
 return [nx/mag,ny/mag,nz/mag,weight];
}
function blendContours(geometry){
 const field=geometry.getAttribute('contourNormal');
 if(!field)return;
 const normals=geometry.getAttribute('normal'),v=new THREE.Vector3(),t=new THREE.Vector3();
 for(let i=0;i<field.count;i++){
  const w=field.getW(i);
  if(!w)continue;
  v.fromBufferAttribute(normals,i).lerp(t.fromBufferAttribute(field,i),w).normalize();
  normals.setXYZ(i,v.x,v.y,v.z);
 }
 normals.needsUpdate=true;
}
