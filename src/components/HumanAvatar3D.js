import * as THREE from 'three';

// A mobile-friendly illustrative human mannequin, not a biomedical simulation.
// Proportions respond to measured circumferences; they do not reconstruct exact body shape.
export const MEASURES=[
 ['height','Altura','cm',140,210],['shoulders','Ombros','cm',75,145],
 ['chest','Peito','cm',65,155],['waist','Cintura','cm',50,155],
 ['hips','Quadril','cm',65,155],['armLeft','Braço esquerdo','cm',18,65],
 ['armRight','Braço direito','cm',18,65],['thighLeft','Coxa esquerda','cm',35,95],
 ['thighRight','Coxa direita','cm',35,95],['calfLeft','Panturrilha esquerda','cm',22,65],
 ['calfRight','Panturrilha direita','cm',22,65]
];
export const DEFAULT_MEASURES={
 male:{height:175,shoulders:113,chest:102,waist:86,hips:100,armLeft:34,armRight:34,thighLeft:58,thighRight:58,calfLeft:38,calfRight:38},
 female:{height:165,shoulders:101,chest:94,waist:78,hips:105,armLeft:29,armRight:29,thighLeft:57,thighRight:57,calfLeft:37,calfRight:37}
};
export function validMeasures(values){
 return MEASURES.every(([id,,unit,min,max])=>Number.isFinite(Number(values[id]))&&Number(values[id])>=min&&Number(values[id])<=max);
}
export function buildHumanAvatar({sex='male',measures={}}={}){
 const female=sex==='female';
 const values={...DEFAULT_MEASURES[sex]||DEFAULT_MEASURES.male,...measures};
 const heightScale=values.height/170;
 const shoulderScale=values.shoulders/(female?101:113);
 const chestScale=values.chest/(female?94:102);
 const waistScale=values.waist/(female?78:86);
 const hipScale=values.hips/(female?105:100);
 const root=new THREE.Group();root.name='Avatar humano completo';
 const bodyMat=new THREE.MeshStandardMaterial({color:0xc8916f,roughness:.83,metalness:0});
 const shadowMat=new THREE.MeshStandardMaterial({color:0xb27d61,roughness:.85});
 const hairMat=new THREE.MeshStandardMaterial({color:0x2c2424,roughness:1});
 const irisMat=new THREE.MeshStandardMaterial({color:0x392f2a,roughness:.65});
 const whiteMat=new THREE.MeshStandardMaterial({color:0xf0e5d9,roughness:.8});
 const suitMat=new THREE.MeshStandardMaterial({color:0x202a39,roughness:.83});
 const seamMat=new THREE.MeshStandardMaterial({color:0x35485d,roughness:.9});
 const meshGeometry=new THREE.SphereGeometry(1,22,16);
 const materials=[bodyMat,shadowMat,hairMat,irisMat,whiteMat,suitMat,seamMat];
 const geometries=[meshGeometry];
 const group=new THREE.Group();root.add(group);
 function ellipsoid(name,pos,scale,mat=bodyMat){
  const obj=new THREE.Mesh(meshGeometry,mat);obj.name=name;obj.position.set(...pos);obj.scale.set(...scale);group.add(obj);return obj;
 }
 function limb(name,a,b,radiusA,radiusB,mat=bodyMat){
  const v1=new THREE.Vector3(...a),v2=new THREE.Vector3(...b),delta=v2.clone().sub(v1);
  const geo=new THREE.CylinderGeometry(radiusB,radiusA,delta.length(),20,1);
  geometries.push(geo);
  const obj=new THREE.Mesh(geo,mat);obj.name=name;obj.position.copy(v1).add(v2).multiplyScalar(.5);
  obj.quaternion.setFromUnitVectors(new THREE.Vector3(0,1,0),delta.normalize());group.add(obj);
  return obj;
 }
 // Continuous silhouette: adjacent organic volumes overlap deliberately to hide seams.
 const shoulders=.38*shoulderScale,hips=.305*hipScale,torsoDepth=.225*chestScale;
 ellipsoid('Cabeça',[0,3.13,.026],[.16,.217,.162]);
 ellipsoid('Queixo',[0,3.015,.107],[.106,.068,.085]);
 ellipsoid('Pescoço',[0,2.872,0],[.102,.17,.104]);
 ellipsoid('Tórax',[0,2.53,.005],[shoulders,.35,torsoDepth]);
 ellipsoid('Abdômen',[0,2.19,.016],[.263*waistScale,.285,.215*waistScale]);
 ellipsoid('Cintura',[0,1.995,0],[.26*waistScale,.19,.21*waistScale]);
 ellipsoid('Quadril',[0,1.767,-.008],[hips,.25,.24*hipScale]);
 for(const side of [-1,1]){
  const arm=side===-1?values.armLeft:values.armRight;
  const thigh=side===-1?values.thighLeft:values.thighRight;
  const calf=side===-1?values.calfLeft:values.calfRight;
  const armScale=arm/(female?29:34),thighScale=thigh/(female?57:58),calfScale=calf/(female?37:38);
  const sx=side*(shoulders+.035);
  const upper=[side*(shoulders+.082),2.62,.003],elbow=[side*(shoulders+.16),2.15,.033],wrist=[side*(shoulders+.20),1.76,.066];
  ellipsoid('Ombro',upper,[.135*armScale,.165,.143*armScale]);
  limb('Braço',upper,elbow,.108*armScale,.081*armScale);
  ellipsoid('Cotovelo',elbow,[.083*armScale,.08,.086*armScale]);
  limb('Antebraço',elbow,wrist,.079*armScale,.052*armScale);
  ellipsoid('Mão',[wrist[0],1.655,.069],[.065,.14,.041]);
  for(let finger=0;finger<4;finger++){
   ellipsoid('Dedo',[wrist[0]+side*(finger-1.5)*.024,1.55,.068],[.012,.076-(finger===3?.013:0),.013]);
  }
  ellipsoid('Polegar',[wrist[0]-side*.074,1.706,.10],[.022,.065,.025]);
  const x=side*.173*hipScale;
  const hip=[x,1.665,-.01],knee=[x, .91,.024],ankle=[x,.20,.035];
  ellipsoid('Glúteo',[side*.165*hipScale,1.678,-.112],[.177*hipScale,.19,.171*hipScale]);
  ellipsoid('Coxa',[x,1.34,.012],[.153*thighScale,.36,.152*thighScale]);
  limb('Coxa inferior',[x,1.52,.01],knee,.148*thighScale,.113*thighScale);
  ellipsoid('Joelho',knee,[.116*thighScale,.126,.125*thighScale]);
  ellipsoid('Panturrilha',[x,.59,-.022],[.102*calfScale,.26,.118*calfScale]);
  limb('Canela',knee,ankle,.1*calfScale,.062*calfScale);
  ellipsoid('Tornozelo',ankle,[.069,.079,.071]);
  ellipsoid('Pé',[x,.105,.15],[.105,.072,.205]);
  for(let i=0;i<4;i++)ellipsoid('Dedo do pé',[x+side*(i-1.5)*.044,.068,.31],[.025,.027,.07]);
  // Neutral athletic shorts: modeled over the body rather than transparent anatomical layers.
  ellipsoid('Short perna',[x,1.72,-.001],[.162*thighScale,.13,.161*thighScale],suitMat);
 }
 if(female){
  for(const side of [-1,1])ellipsoid('Volume torácico',[side*.16,2.51,.165],[.16,.153,.119]);
 }
 // Minimal face and hairstyle; no detailed eyes/skin textures or unrealistic anatomy claims.
 ellipsoid('Nariz',[0,3.14,.184],[.031,.054,.045],shadowMat);
 for(const side of [-1,1]){
  ellipsoid('Orelha',[side*.165,3.14,.01],[.025,.064,.043]);
  ellipsoid('Olho',[side*.073,3.176,.174],[.030,.018,.012],whiteMat);
  ellipsoid('Íris',[side*.073,3.176,.186],[.011,.012,.006],irisMat);
  ellipsoid('Sobrancelha',[side*.074,3.217,.166],[.043,.013,.014],hairMat);
 }
 ellipsoid('Cabelo',[0,3.286,-.02],[.16,.078,.16],hairMat);
 ellipsoid('Boca',[0,3.055,.167],[.054,.008,.008],shadowMat);
 if(female){
  ellipsoid('Cabelo posterior',[0,3.10,-.135],[.166,.24,.073],hairMat);
 }
 // Athletic crop top on female mannequin avoids anatomical exposure.
 if(female){
  ellipsoid('Top esportivo',[0,2.547,.097],[.305*chestScale,.193,.161*chestScale],suitMat);
  ellipsoid('Faixa do top',[0,2.397,.025],[.295*chestScale,.032,.207*chestScale],seamMat);
 }
 // Allow all proportions to vary with entered height without changing the display height of control labels.
 group.scale.y=heightScale;
 root.userData.dispose=()=>{geometries.forEach(g=>g.dispose());materials.forEach(m=>m.dispose())};
 return root;
}
