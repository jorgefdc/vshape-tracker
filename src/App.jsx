import {capture} from "./adherence";
import {projectedPlan} from "./coach";
import {day as localDate} from "./trends";
import {Home,Learn} from "./Coach";
import {House, ChevronRight} from "lucide-react";
import {completedSheet,nextSheet,startWeekly,emptyPlan,activePlan} from "./sheetPlan";
import SheetPlanner from "./SheetPlanner";
import PwaUpdates from "./PwaUpdates";
import AndroidUpdates,{useAndroidUpdates} from "./AndroidUpdates";
import MyWorkouts from "./MyWorkouts";
import {backup,parseBackup,restore} from "./backup.js";
import Evolution from './Evolution';
import Workout,{Rest} from './Workout';
import React,{useState,useEffect} from 'react';
import {CalendarDays,BookOpen,UserRound,Dumbbell,ChartNoAxesCombined,History,Download,Upload,Play,Check} from 'lucide-react';
import {choices as routines} from './choices';
import ExerciseLibrary from './components/ExerciseLibrary.jsx';
import Shape from './Shape';import Planner from './Planner';import {record} from './natural';
import {findCatalogExercise} from './exerciseCatalog.js';
const KEY='vshape_tracker_v1',iso=()=>new Date().toISOString(),date=x=>new Date(x).toLocaleDateString('pt-BR');
function read(){try{const d=JSON.parse(localStorage.getItem(KEY));return d&&typeof d==='object'?{...d,natural:d.natural,shape:d.shape,sessions:d.sessions||{},history:d.history||[],photos:d.photos||[],customRoutines:d.customRoutines||{},bodyMeasurements:d.bodyMeasurements||[],measurementGoals:d.measurementGoals||{},measurements:d.measurements||[],bodyGoal:d.bodyGoal||null,bodySex:d.bodySex||'male',bodyAppearance:d.bodyAppearance||{fat:22,definition:55,veins:false}}: {sessions:{},history:[],photos:[],customRoutines:{},bodyMeasurements:[],measurementGoals:{},measurements:[],bodyGoal:null,bodySex:'male',bodyAppearance:{fat:22,definition:55,veins:false}}}catch{return {sessions:{},history:[],photos:[],customRoutines:{},bodyMeasurements:[],measurementGoals:{},measurements:[],bodyGoal:null,bodySex:'male',bodyAppearance:{fat:22,definition:55,veins:false}}}}
function allSets(h){return Object.entries(h.sets||{}).filter(([,v])=>v.done).map(([key,v])=>({key,exercise:h.exerciseNames?.[Number(key.split('-')[0])]||h.ex?.[Number(key.split('-')[0])]?.[0]||routines[h.day]?.ex[Number(key.split('-')[0])]?.[0]||key,hasLoad:v.kg!=null&&String(v.kg).trim()!==''&&Number.isFinite(+v.kg)&&+v.kg>=0,kg:Number(v.kg)||0,reps:Number(v.reps)||0,restMeasured:v.restMeasured??null}))}
function download(name,text,type){if(window.NaturalAndroid){window.NaturalAndroid.save(text);return;}const url=URL.createObjectURL(new Blob([text],{type})),a=document.createElement('a');a.href=url;a.download=name;a.click();setTimeout(()=>URL.revokeObjectURL(url),1000)}
export default function App(){
 const [quickAdd,setQuickAdd]=useState(null),[showCatalogPicker,setShowCatalogPicker]=useState(false),[data,setData]=useState(read),[tab,setTab]=useState("mine"),[routineDraft,setRoutineDraft]=useState(null),[page,setPage]=useState(()=>Object.values(data.sessions).some(s=>s.focus)?'train':'home'),[day,setDay]=useState(()=>Object.keys(data.sessions).find(k=>data.sessions[k]?.focus&&(routines[k]||k==='Natural'||data.customRoutines[k]))||(data.sessions.Natural?'Natural':Object.keys(data.sessions).find(k=>routines[k]||data.customRoutines[k])||'A')),[running,setRunning]=useState(null),[clock,setClock]=useState(Date.now());
 const initialData=React.useRef(data);
 const calendarDate=localDate(new Date(clock));
 useEffect(()=>{setData(d=>capture(d,projectedPlan(d),calendarDate))},[calendarDate]);
 useEffect(()=>{if(data===initialData.current)return;try{localStorage.setItem(KEY,JSON.stringify(data))}catch{alert('Armazenamento cheio. Exporte um backup.')}},[data]);
 useEffect(()=>{setClock(Date.now());const t=setInterval(()=>setClock(Date.now()),running?1000:60000);return()=>clearInterval(t)},[running]);
 const update=fn=>setData(d=>{const c=structuredClone(d);fn(c);return capture(c,projectedPlan(c),localDate(new Date()))});
 const available={...routines,...(data.customRoutines||{})};useEffect(()=>{if(day==="Natural"&&!data.sessions.Natural)setDay("A")},[day,data.sessions]);const active=day==='Natural'&&data.sessions.Natural?{name:data.sessions.Natural.planned.title,focus:data.sessions.Natural.planned.eff,ex:data.sessions.Natural.ex}:data.sessions[day]?.routineName?{...available[day],name:data.sessions[day].routineName,focus:data.sessions[day].savedFocus}:available[day]||routines.A;const sess=data.sessions[day]||{started:iso(),sets:{},notes:{}};const sessionExercises=sess.ex||active.ex;
 function editSet(key,patch){update(d=>{d.sessions[day]||={started:iso(),sets:{},notes:{}};d.sessions[day].sets[key]={...d.sessions[day].sets[key],...patch}})}
 function startSet(key){const now=Date.now(),i=Number(key.split('-')[0]);const prev=Object.entries(sess.sets).filter(([k,v])=>k!==key&&Number(k.split('-')[0])===i&&v.done&&v.completedAt).sort((a,b)=>new Date(b[1].completedAt)-new Date(a[1].completedAt))[0];const seconds=prev?Math.round((now-new Date(prev[1].completedAt).getTime())/1000):null;editSet(key,{startedAt:iso(),restMeasured:seconds!==null&&seconds>=0&&seconds<3600?seconds:null})}
 function discardSession(id){
  update(d=>{delete d.sessions[id]});
  setRunning(timer=>timer?.day===id?null:timer);
  if(id!=='Natural')setPage('home');
  if(id==='Natural'){
   if(day===id)setDay('A');
   setTab('plan');setPage('routines');
  }
  window.scrollTo(0,0);
 }
 function finish(){if(!Object.values(sess.sets).some(v=>v.done)){alert('Marque uma série concluída.');return}const linkedSlot=day!=="Natural"&&!data.sessions.Natural?nextSheet(data,day):-1;
 const candidate=linkedSlot>=0?activePlan(data).future[linkedSlot]:null;
 const linkedDay=candidate?.sources.length===1?candidate:null;
 if(!confirm(linkedDay?'Finalizar treino e registrar na agenda semanal?':'Finalizar treino?'))return;update(d=>{d.history.unshift({...d.sessions[day],ex:structuredClone(sessionExercises),day,date:iso(),routineName:active.name,exerciseNames:(d.sessions[day].ex||active.ex).map(e=>e[0])});const session=d.sessions[day];
 if(session.planned?.sources)d.sheetPlan.week[session.slot]=completedSheet(session);
 else if(session.planned)d.natural.week[session.slot]=record(session);
 else if(linkedDay){
  d.sheetPlan.week[linkedSlot]=completedSheet({...session,ex:sessionExercises,planned:linkedDay});
  d.history[0].planned=linkedDay;d.history[0].slot=linkedSlot;
 }
 const target=session.planned||linkedDay;
 if(target){
 const w=target.sources?d.sheetPlan.week:d.natural.week;
 w[session.planned?session.slot:linkedSlot].prescription=structuredClone(target);
 }
 delete d.sessions[day]});setRunning(null);if(day==='Natural')setDay('A');setPage('history');window.scrollTo(0,0)}
 const history=data.history||[];
 // Alterações rápidas são registradas na sessão. Só as permanentes também mudam o modelo do treino.
 function ensureRoutine(d,id){return d.sessions[id]??={started:iso(),sets:{},notes:{}}}
 function ensureSession(d){return ensureRoutine(d,day)}
 function applyQuickAdd(permanent){
  if(!quickAdd)return;
  if(quickAdd.type==='exercise'){
   const name=quickAdd.name.trim(),group=(findCatalogExercise(quickAdd.name)?.group||quickAdd.group.trim()||'Geral'),series=Number(quickAdd.series),rest=Number(quickAdd.rest);
   if(!name){alert('Informe o nome do exercício.');return}
   if(!Number.isInteger(series)||series<1||series>10){alert('Escolha entre 1 e 10 séries.');return}
   if(!Number.isFinite(rest)||rest<0||rest>600){alert('O descanso deve ser de 0 a 600 segundos.');return}
   const newEx=[name,group,'—',series,quickAdd.reps.trim()||'8–12',rest];
   update(d=>{
    const current=ensureSession(d);
    current.ex=[...(current.ex||active.ex).map(e=>[...e]),newEx];
    if(permanent){const base=d.customRoutines?.[day]||routines[day]||active;d.customRoutines||={};d.customRoutines[day]={...base,ex:[...base.ex.map(e=>[...e]),newEx]}}
   });
  }else if(quickAdd.type==='set'){
   const index=quickAdd.index;
   update(d=>{
    const current=ensureSession(d);
    current.ex=(current.ex||active.ex).map(e=>[...e]);
    if(!current.ex[index])return;
    current.ex[index][3]=Math.min(20,Number(current.ex[index][3])+1);
    if(permanent){
     const base=d.customRoutines?.[day]||routines[day]||active;
     const next=base.ex.map(e=>[...e]);
     if(next[index])next[index][3]=Math.min(20,Number(next[index][3])+1);
     else next.push([...current.ex[index]]);
     d.customRoutines||={};
     d.customRoutines[day]={...base,ex:next};
    }
   });
  }
  setQuickAdd(null);
 }
 function selectCatalogExercise(item){
  setQuickAdd(q=>({...q,type:'exercise',name:item.name,group:item.group,series:q?.series||'2',reps:q?.reps||'8–12',rest:q?.rest||'90'}));
  setShowCatalogPicker(false);
 }
 function openQuickAdd(){
  setQuickAdd({type:'exercise',name:'',group:'',series:'2',reps:'8–12',rest:'90'});
  setShowCatalogPicker(false);
 }
 function saveRoutine(id,routine){
  const original=available[id];
  update(d=>{
    const session=d.sessions[id];
    if(session&&original){
      session.ex??=structuredClone(original.ex);
      session.routineName??=original.name;
      session.savedFocus??=original.focus;
    }
    d.customRoutines[id]={...original,...routine};
  });
  setRoutineDraft(null);setTab('mine');setDay(id);window.scrollTo(0,0)
 }
 function openWeekly(slot){
   update(d=>{if(!d.sessions.Natural)startWeekly(d,slot);if(d.sessions.Natural)d.sessions.Natural.focus=true});
   setDay("Natural");setQuickAdd(null);setRunning(null);setPage("train");window.scrollTo(0,0)
 }
 function removeRoutine(id){
   if(data.sheetPlan?.links.includes(id)){alert("Retire a ficha dos dias do plano semanal antes de excluir ou restaurar. Se já treinou, inicie uma nova semana primeiro.");return}
   if(data.sessions[id])return;
   if(!confirm((routines[id]?'Restaurar o modelo original?':'Excluir esta ficha?')+' O histórico será mantido.'))return;
   update(d=>{delete d.customRoutines[id]});if(day===id)setDay('A')
 }
 function startRoutine(id){
   if(id!=="Natural"&&!data.sessions[id]){
     const live=data.sessions.Natural;
     if(live?.planned?.sources?.some(s=>s.id===id))return openWeekly(live.slot);
     const slot=nextSheet(data,id);
     if(slot>=0){
       if(live){alert("Finalize ou cancele o treino semanal em andamento primeiro.");return}
       return openWeekly(slot)
     }
   }
   update(d=>{ensureRoutine(d,id).focus=true});
   setDay(id);setQuickAdd(null);setPage('train');window.scrollTo(0,0)
 }
 const nav=[['home','Hoje',House],['routines','Treinos',Dumbbell],['dashboard','Dashboard',ChartNoAxesCombined],['profile','Perfil',UserRound]];
 const section=({train:'home',catalog:'routines',avatar:'profile',learn:'profile',history:'dashboard'})[page]||page;
 function go(id,mode='mine'){
 if(id==='routines')setTab(mode);
 setPage(id==='train'?'home':id);window.scrollTo(0,0)
 }
 const [welcome,dismiss]=useState(()=>!!window.NaturalAndroid&&!localStorage.getItem(KEY)&&!localStorage.getItem('ns-started'));
 async function importJSON(file){
   if(!file)return;
   let parsed;
   try{parsed=parseBackup(await file.text())}catch{alert('Arquivo inválido. Escolha o backup JSON do Natural Shape.');return}
   const d=parsed.data;
   const counts=[d.history.length+' '+(d.history.length===1?'treino':'treinos'), (d.bodyMeasurements?.length||0)+' '+(d.bodyMeasurements?.length===1?'medição':'medições'),Object.keys(d.sessions).length+' em andamento'].join(' • ');
   const hasData=!!localStorage.getItem(KEY);
   if(!confirm(counts+'\n'+(hasData?'Isso substitui os dados deste app. Exporte um backup antes de continuar. Substituir?':'Importar estes dados neste aparelho?')))return;
   try{restore(parsed)}catch{alert('Não foi possível salvar o backup. Verifique o espaço disponível.');return}
   alert('Importação verificada. '+counts);
   location.reload();
 }
 useAndroidUpdates(!welcome&&page==='home'&&!quickAdd&&!running&&!routineDraft&&!Object.keys(data.sessions).length);
 if(welcome)return <main><div className="brand"><img src="/d1.svg?v=mark" width="54" height="54" alt=""/><strong>NATURAL <em>SHAPE</em></strong></div>
 <section className="card"><h1>Traga seu histórico</h1>
 <p>No Natural Shape do navegador, abra Perfil → Backup dos treinos → Exportar. Depois escolha o arquivo JSON aqui.</p>
 <p>Os dados ficam neste aplicativo. A versão web continua com sua cópia e não sincroniza automaticamente.</p>
 <label className="primary upload">Importar backup<input type="file" accept=".json,application/json" hidden onChange={e=>{importJSON(e.target.files?.[0]);e.target.value=""}}/></label>
 <button style={{marginTop:16}} className="outline" onClick={()=>{localStorage.setItem('ns-started','1');dismiss(false)}}>Começar sem importar</button>
 <p className="hint">Você também pode importar depois em Perfil. Confira suas medidas e treinos antes de remover qualquer cópia.</p></section></main>;
 return <><header className="top"><div className="brand"><img src="/d1.svg?v=mark" width="44" height="44" alt=""/><strong>NATURAL <em>SHAPE</em></strong></div><time>{new Intl.DateTimeFormat('pt-BR',{weekday:'short',day:'numeric',month:'short'}).format(clock).replaceAll('.','')}</time></header><main>
 {page==='home'&&<Home {...{data,available,update,allSets,go}} start={startRoutine} startWeekly={openWeekly}/>}
 {page==='learn'&&<Learn/>}
 {page==='profile'&&<><h1>Perfil</h1><div className="v-menu">{[['avatar','Avatar, medidas e metas',UserRound],['learn','Central de conhecimento',BookOpen],['history','Histórico de treinos',History]].map(([id,label,Icon])=><button className="outline" key={id} onClick={()=>go(id)}><Icon size={19}/>{label}<ChevronRight size={17}/></button>)}</div></>}
 {page==='dashboard' &&<Evolution data={data} allSets={allSets} navigate={id=>go(id,'plan')}/>}
 {page==='routines'&&<MyWorkouts allSets={allSets} catalog={()=>go("catalog")} startWeekly={openWeekly} {...{data,available,tab,setTab,update}} draft={routineDraft} setDraft={setRoutineDraft} start={startRoutine} save={saveRoutine} remove={removeRoutine}>
 <div className="mw-tabs plan-mode">
 {["Automático","Usar minhas fichas"].map((label,i)=><button key={label} disabled={!!data.sessions.Natural}
 className={!!data.sheetPlan?.active===!!i?"primary":"outline"} aria-pressed={!!data.sheetPlan?.active===!!i}
 onClick={()=>update(d=>{d.sheetPlan??=emptyPlan();d.sheetPlan.active=!!i})}>{label}</button>)}
 </div>
 {data.sheetPlan?.active?<SheetPlanner {...{data,update,setTab}} open={openWeekly} cancel={()=>discardSession("Natural")}/>:<Planner cancel={()=>discardSession("Natural")} data={data} update={update} open={()=>startRoutine("Natural")}/>}
 </MyWorkouts>}
 {page==='train'&&(day!=='Natural'||data.sessions.Natural)&&<Workout allSets={allSets} startRoutine={startRoutine} cancel={()=>discardSession(day)} {...{data,day,setDay,active,available,sess,sessionExercises,editSet,startSet,finish,setRunning,openQuickAdd,setQuickAdd,update}} plan={()=>{setTab('plan');setPage('routines');window.scrollTo(0,0)}}/>}
 {page==='avatar'&&<><h1>Meu avatar</h1><Shape data={data} update={update}/></>}
 {page==='catalog'&&<><h1>Biblioteca de exercícios</h1><p>Encontre exercícios de academia por músculo, nível técnico e equipamento. Os tempos são estimativas, não regras fixas.</p><ExerciseLibrary onChoose={item=>{setPage('train');setQuickAdd({type:'exercise',name:item.name,group:item.group,series:'2',reps:'8–12',rest:'90'});setShowCatalogPicker(false)}}/></>}
 {page==='history'&&<><div className="v-head"><h1>Histórico</h1><button className="outline" onClick={()=>go("dashboard")}>Dashboard</button></div>{history.map((h,i)=><details className="card" key={i}><summary>Treino {h.planned?.title||h.routineName||h.day} · {date(h.date)} · {allSets(h).length} séries</summary>{allSets(h).map((e,j)=><div className="line" key={j}><span>{e.exercise}</span><b>{e.kg} kg × {e.reps}</b></div>)}</details>)}{!history.length&&<p>Finalize um treino para registrar seu histórico.</p>}</>}
 {page==='profile'&&<details className="card backup"><summary>Backup dos treinos</summary><p>O arquivo inclui treinos, medidas, planos e respostas rápidas. Guarde-o em local privado. As versões web e Android mantêm cópias separadas.</p><button className="outline" onClick={()=>download('natural-shape-backup.json',backup(data),'application/json')}><Download size={16}/> Exportar</button><label className="outline upload" style={{marginLeft:8}}><Upload size={16}/> Importar JSON<input type="file" accept=".json,application/json" hidden onChange={e=>{importJSON(e.target.files?.[0]);e.target.value=""}}/></label></details>}{page==='profile'&&<><AndroidUpdates/><PwaUpdates/></>}</main>{quickAdd&&<div className="pg-guide-backdrop" onClick={()=>{setQuickAdd(null);setShowCatalogPicker(false)}}><section className="pg-guide-dialog" role="dialog" aria-modal="true" aria-label="Alteração rápida do treino" onClick={e=>e.stopPropagation()}>
 <div className="pg-guide-header"><h2>{quickAdd.type==='exercise'?'Adicionar exercício':'Adicionar série'}</h2><button className="outline" onClick={()=>{setQuickAdd(null);setShowCatalogPicker(false)}} aria-label="Fechar">✕</button></div>
 {quickAdd.type==='exercise'?<>{!showCatalogPicker&&<button className="primary full" style={{margin:'6px 0 14px'}} onClick={()=>setShowCatalogPicker(true)}>Buscar na biblioteca de exercícios</button>}{showCatalogPicker&&<><button className="outline full" onClick={()=>setShowCatalogPicker(false)}>Voltar aos detalhes</button><ExerciseLibrary compact onChoose={selectCatalogExercise}/></>}{!showCatalogPicker&&<><label className="hint">Exercício<input className="formfield" autoFocus value={quickAdd.name} onChange={e=>setQuickAdd(q=>({...q,name:e.target.value}))} placeholder="Ex.: Remada baixa"/></label><label className="hint">Grupo muscular<input className="formfield" value={quickAdd.group} onChange={e=>setQuickAdd(q=>({...q,group:e.target.value}))} placeholder="Ex.: Costas"/></label><div className="quick-fields"><label className="hint">Séries<input className="formfield" type="number" min="1" max="10" value={quickAdd.series} onChange={e=>setQuickAdd(q=>({...q,series:e.target.value}))}/></label><label className="hint">Repetições<input className="formfield" value={quickAdd.reps} onChange={e=>setQuickAdd(q=>({...q,reps:e.target.value}))}/></label><label className="hint">Descanso (s)<input className="formfield" type="number" min="0" max="600" value={quickAdd.rest} onChange={e=>setQuickAdd(q=>({...q,rest:e.target.value}))}/></label></div></> }</>:<p>Adicionar mais uma série em <strong>{quickAdd.name}</strong>?</p>}
 {!showCatalogPicker&&<><h3 style={{fontSize:16,margin:'16px 0 6px'}}>Essa mudança vale para quando?</h3>
 <div className="quick-actions"><button className="outline" onClick={()=>applyQuickAdd(false)}>Só hoje</button>{day!=='Natural'&&!sess.routineName&&<button className="primary" onClick={()=>applyQuickAdd(true)}>Salvar para os próximos treinos</button>}</div>
 <p className="hint">Só hoje altera apenas a sessão atual. A opção permanente também atualiza o treino salvo.</p></>}
 </section></div>}{running&&<Rest {...{running,clock,setRunning}}/>}<nav className="bottom">{nav.map(([id,label,Icon])=><button key={id} aria-current={section===id?"page":undefined} className={section===id?'active':''} onClick={()=>{if(routineDraft){if(id==='routines'||!confirm('Sair sem salvar as alterações da ficha?'))return;setRoutineDraft(null)}if(id==='routines')setTab('mine');setPage(id);window.scrollTo(0,0)}}><Icon size={19}/><small>{label}</small></button>)}</nav></>
}