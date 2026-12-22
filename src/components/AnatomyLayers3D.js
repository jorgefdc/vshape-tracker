import * as THREE from 'three';
import {buildInternalSkeleton} from './InternalSkeleton3D.js';

// Educational schematic: these volumes are NOT a clinical anatomical atlas.
// Shared coordinates correspond to the existing internal skeleton (feet ~0, head ~3.4).
export const LAYERS=[
 {id:'bones',label:'Ossos',color:'#e3d7bc'},
 {id:'cartilage',label:'Cartilagens',color:'#80c9d6'},
 {id:'tendons',label:'Tendões',color:'#f4e5a7'},
 {id:'muscles',label:'Músculos',color:'#b94b4f'},
 {id:'organs',label:'Órgãos',color:'#9b6bc5'},
 {id:'fat',label:'Gordura',color:'#e4b65a'},
 {id:'skin',label:'Pele',color:'#c99573'}
];
const clamp=(n,a,b)=>Math.min(b,Math.max(a,Number(n)||0));
export function buildAnatomy({sex='male',height=170,muscle=55,fat=22}={}){
 const female=sex==='female',h=clamp(height,135,210)/170,
 muscleAmount=.72+clamp(muscle,0,100)/170,
 fatAmount=clamp(fat,5,55)/100;
 const shoulders=female?.88:1.06,hips=female?1.16:.98;
 const all=new THREE.Group();all.name='Atlas esquemático';
 const groups=Object.fromEntries(LAYERS.map(layer=>{
  const group=new THREE.Group();group.name=layer.id;all.add(group);return [layer.id,group];
 }));
 const materials={};
 function mat(id,opts={}){
  const key=id+JSON.stringify(opts);
  if(!materials[key])materials[key]=new THREE.MeshStandardMaterial({color:LAYERS.find(x=>x.id===id).color,roughness:.83,side:THREE.DoubleSide,...opts});
  return materials[key];
 }
 const sphere=new THREE.SphereGeometry(1,16,12);
 function oval(layer,name,xyz,size,opts={}){
  const mesh=new THREE.Mesh(sphere,mat(layer,opts));mesh.name=name;mesh.position.set(...xyz);mesh.scale.set(...size);groups[layer].add(mesh);return mesh;
 }
 function rod(layer,name,a,b,radius,opts={}){
  const start=new THREE.Vector3(...a),end=new THREE.Vector3(...b);
  const mid=start.clone().add(end).multiplyScalar(.5);
  const mesh=new THREE.Mesh(new THREE.CylinderGeometry(radius*.83,radius,start.distanceTo(end),9),mat(layer,opts));
  mesh.name=name;mesh.position.copy(mid);mesh.quaternion.setFromUnitVectors(new THREE.Vector3(0,1,0),end.sub(start).normalize());groups[layer].add(mesh);
  return mesh;
 }
 function torso(layer,name,width,depth,radiusTop,radiusBottom,y=2.25,opts={}){
  // Ellipsoidal representation (no volumetric intersection guarantees).
  return oval(layer,name,[0,y,0],[width, radiusTop+radiusBottom,depth],opts);
 }
 const skeleton=buildInternalSkeleton({sex,shoulderScale:shoulders,hipScale:hips});
 groups.bones.add(skeleton);
 // Cartilage: visible on joints and at rib-sternum connections.
 for(const side of [-1,1]){
  oval('cartilage','Cartilagem do ombro',[side*.48*shoulders,2.63,.02],[.072,.047,.07]);
  oval('cartilage','Cartilagem do quadril',[side*.21*hips,1.63,.03],[.07,.055,.075]);
  oval('cartilage','Cartilagem do joelho',[side*.205*hips,.855,.105],[.078,.051,.049]);
  oval('cartilage','Disco do tornozelo',[side*.205*hips,.19,.055],[.06,.023,.065]);
 }
 for(let i=0;i<9;i++)oval('cartilage','Disco intervertebral',[0,2.73-i*.105,-.02],[.051,.017,.053]);
 for(let i=0;i<7;i++){const y=2.64-i*.055;for(const side of [-1,1])rod('cartilage','Cartilagem costal',[side*.078,y,.175],[side*.14,y-.027,.198],.010)}
 // Major muscle groups: approximate volumes, not individually modeled origins/insertions.
 for(const side of [-1,1]){
  oval('muscles','Peitoral maior',[side*.195*shoulders,2.58,.198],[.195*shoulders,.17,.084]);
  oval('muscles','Deltoide',[side*.465*shoulders,2.62,.024],[.13*muscleAmount,.15,.127]);
  oval('muscles','Trapézio superior',[side*.19*shoulders,2.81,-.07],[.175,.13,.095]);
  oval('muscles','Dorsal',[side*.20*shoulders,2.38,-.18],[.17,.31,.088]);
  oval('muscles','Bíceps braquial',[side*.56*shoulders,2.39,.082],[.073*muscleAmount,.19,.065]);
  oval('muscles','Tríceps braquial',[side*.56*shoulders,2.37,-.085],[.071*muscleAmount,.21,.068]);
  oval('muscles','Flexores do antebraço',[side*.60*shoulders,1.95,.045],[.065*muscleAmount,.20,.068]);
  oval('muscles','Glúteo máximo',[side*.20*hips,1.52,-.11],[.175,.23,.135]);
  oval('muscles','Quadríceps',[side*.205*hips,1.23,.12],[.12*muscleAmount,.31,.11]);
  oval('muscles','Posteriores da coxa',[side*.205*hips,1.21,-.107],[.115*muscleAmount,.30,.094]);
  oval('muscles','Gastrocnêmio',[side*.21*hips,.55,-.075],[.092*muscleAmount,.18,.08]);
  oval('muscles','Tibial anterior',[side*.20*hips,.53,.075],[.057,.21,.05]);
  rod('tendons','Tendão patelar',[side*.205*hips,.82,.14],[side*.205*hips,.72,.128],.026);
  rod('tendons','Tendão de Aquiles',[side*.205*hips,.47,-.115],[side*.205*hips,.20,-.11],.027);
  rod('tendons','Tendão do bíceps',[side*.56*shoulders,2.24,.10],[side*.58*shoulders,2.17,.08],.019);
  rod('tendons','Tendão do tríceps',[side*.56*shoulders,2.27,-.09],[side*.58*shoulders,2.17,-.045],.019);
  rod('tendons','Tendão do quadríceps',[side*.205*hips,.94,.13],[side*.205*hips,.85,.16],.024);
 }
 oval('muscles','Reto abdominal',[0,2.05,.195],[.20,.32,.07]);
 oval('muscles','Eretores da espinha',[0,2.2,-.19],[.14,.46,.07]);
 // Organ representations approximate position and scale, without clinical-level details.
 oval('organs','Pulmão direito',[-.15,2.52,.005],[.138,.28,.135],{transparent:true,opacity:.87});
 oval('organs','Pulmão esquerdo',[.15,2.52,.005],[.125,.28,.135],{transparent:true,opacity:.87});
 oval('organs','Coração',[-.04,2.47,.12],[.095,.13,.086],{color:0x9c334e});
 oval('organs','Fígado',[-.15,2.13,.07],[.20,.095,.135],{color:0x77402c});
 oval('organs','Estômago',[.13,2.12,.09],[.105,.135,.092]);
 for(const side of [-1,1])oval('organs','Rim',[side*.13,2.01,-.12],[.073,.11,.063],{color:0x924b45});
 oval('organs','Intestinos',[0,1.89,.055],[.205,.175,.14],{color:0xc67c8f});
 oval('organs','Bexiga',[0,1.66,.065],[.085,.075,.085],{color:0xc8a5c6});
 if(female)oval('organs','Útero (representação)',[0,1.77,.055],[.076,.085,.065],{color:0xb85e7d});
 // Subcutaneous fat: conceptual surface under skin (not an exact % volume).
 const fatWidth=fatAmount*.32;
 const femaleHip=female?.10:0;
 torso('fat','Tecido adiposo do tronco',.335*shoulders+fatWidth,.19+fatWidth,.23,.23,2.36,{transparent:true,opacity:.34,depthWrite:false});
 oval('fat','Tecido adiposo abdominal',[0,2.04,.06],[.255+fatWidth,.23,.18+fatWidth],{transparent:true,opacity:.4,depthWrite:false});
 oval('fat','Tecido adiposo da região glútea',[0,1.55,-.04],[.275*hips+fatWidth+femaleHip,.19,.20+fatWidth],{transparent:true,opacity:.4,depthWrite:false});
 for(const side of [-1,1])oval('fat','Tecido adiposo femoral',[side*.205*hips,1.18,0],[.13+fatWidth,.37,.13+fatWidth],{transparent:true,opacity:.31,depthWrite:false});
 // Outer skin with separate meshes to allow hiding individual tissues.
 const skinOpt={transparent:true,opacity:.63,depthWrite:false};
 oval('skin','Cabeça',[0,3.16,0],[.174,.235,.167],skinOpt);
 oval('skin','Pescoço',[0,2.91,0],[.105,.115,.095],skinOpt);
 oval('skin','Tórax',[0,2.48,0],[.365*shoulders+fatWidth,.37,.235+fatWidth],skinOpt);
 oval('skin','Abdômen',[0,2.04,0],[.267+fatWidth,.31,.214+fatWidth],skinOpt);
 oval('skin','Quadril',[0,1.66,0],[.30*hips+fatWidth,.20,.23+fatWidth],skinOpt);
 for(const side of [-1,1]){
  oval('skin','Braço',[side*.55*shoulders,2.39,0],[.083*muscleAmount,.31,.088*muscleAmount],skinOpt);
  oval('skin','Antebraço',[side*.60*shoulders,1.91,.045],[.067,.25,.07],skinOpt);
  oval('skin','Mão',[side*.61*shoulders,1.62,.08],[.062,.12,.04],skinOpt);
  oval('skin','Coxa',[side*.205*hips,1.20,0],[.13*muscleAmount+fatWidth,.42,.138*muscleAmount+fatWidth],skinOpt);
  oval('skin','Perna',[side*.21*hips,.51,0],[.095*muscleAmount,.35,.099*muscleAmount],skinOpt);
  oval('skin','Pé',[side*.21*hips,.10,.12],[.092,.065,.18],skinOpt);
 }
 all.scale.y=h;
 all.userData.dispose=()=>{skeleton.userData?.dispose?.();sphere.dispose();Object.values(materials).forEach(m=>m.dispose());all.traverse(o=>{if(o.geometry&&o.geometry!==sphere&&!groups.bones.getObjectById(o.id))o.geometry.dispose()})};
 return {root:all,groups};
}
