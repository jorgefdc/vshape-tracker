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
 const [quickAdd,setQuickAdd]=useState(null),[showCatalogPicker,setShowCatalogPicker]=useState(false),[data,setData]=useState(read),[editRoutine,setEditRoutine]=useState(null),[routineDraft,setRoutineDraft]=useState(null),[page,setPage]=useState('train'),[day,setDay]=useState(()=>Object.keys(data.sessions).find(k=>data.sessions[k]?.focus&&(routines[k]||k==='Natural'||data.customRoutines[k]))||(data.sessions.Natural?'Natural':Object.keys(data.sessions).find(k=>routines[k]||data.customRoutines[k])||'A')),[running,setRunning]=useState(null),[clock,setClock]=useState(Date.now());
 const initialData=React.useRef(data);
 useEffect(()=>{if(data===initialData.current)return;try{localStorage.setItem(KEY,JSON.stringify(data))}catch{alert('Armazenamento cheio. Exporte um backup.')}},[data]);
 useEffect(()=>{setClock(Date.now());const t=setInterval(()=>setClock(Date.now()),running?1000:60000);return()=>clearInterval(t)},[running]);
 const update=fn=>setData(d=>{const c=structuredClone(d);fn(c);return c});
 const available={...routines,...(data.customRoutines||{})};useEffect(()=>{if(day==="Natural"&&!data.sessions.Natural)setDay("A")},[day,data.sessions]);const active=day==='Natural'&&data.sessions.Natural?{name:data.sessions.Natural.planned.title,focus:data.sessions.Natural.planned.eff,ex:data.sessions.Natural.ex}:available[day]||routines.A;const sess=data.sessions[day]||{started:iso(),sets:{},notes:{}};const sessionExercises=sess.ex||active.ex;
 function editSet(key,patch){update(d=>{d.sessions[day]||={started:iso(),sets:{},notes:{}};d.sessions[day].sets[key]={...d.sessions[day].sets[key],...patch}})}
 function startSet(key){const now=Date.now(),i=Number(key.split('-')[0]);const prev=Object.entries(sess.sets).filter(([k,v])=>k!==key&&Number(k.split('-')[0])===i&&v.done&&v.completedAt).sort((a,b)=>new Date(b[1].completedAt)-new Date(a[1].completedAt))[0];const seconds=prev?Math.round((now-new Date(prev[1].completedAt).getTime())/1000):null;editSet(key,{startedAt:iso(),restMeasured:seconds!==null&&seconds>=0&&seconds<3600?seconds:null})}
 function finish(){if(!Object.values(sess.sets).some(v=>v.done)){alert('Marque uma série concluída.');return}if(!confirm('Finalizar treino?'))return;update(d=>{d.history.unshift({...d.sessions[day],day,date:iso(),routineName:active.name,exerciseNames:(d.sessions[day].ex||active.ex).map(e=>e[0])});if(d.sessions[day].planned)d.natural.week[d.sessions[day].slot]=record(d.sessions[day]);delete d.sessions[day]});setRunning(null);if(day==='Natural')setDay('A');setPage('history');window.scrollTo(0,0)}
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
 function createRoutine(){setEditRoutine(null);setRoutineDraft({name:'',focus:'',ex:[['Novo exercício','Geral','—',2,'8–12',90]]});setPage('routines');requestAnimationFrame(()=>document.querySelector(".routine-editor")?.scrollIntoView())}
 function editCustom(k){setEditRoutine(k);setRoutineDraft(structuredClone(available[k]));setPage('routines');requestAnimationFrame(()=>document.querySelector(".routine-editor")?.scrollIntoView())}
 function saveRoutine(){if(!routineDraft?.name.trim()){alert('Informe o nome do treino.');return}if(!routineDraft.ex.length||routineDraft.ex.some(e=>!e[0].trim())){alert('Informe ao menos um exercício com nome.');return}const id=editRoutine||'custom_'+Date.now();update(d=>{d.customRoutines||={};d.customRoutines[id]={...routineDraft,name:routineDraft.name.trim(),ex:routineDraft.ex.map(e=>[e[0].trim(),e[1]||'Geral',e[2]||'—',Math.max(1,Math.min(10,Number(e[3])||2)),e[4]||'8–12',Math.max(0,Math.min(600,Number(e[5])||0))])}});setRoutineDraft(null);setEditRoutine(null);setDay(id);setPage('train');window.scrollTo(0,0)}
 function deleteRoutine(id){if(!confirm('Excluir este treino personalizado? O histórico concluído será mantido.'))return;update(d=>{delete d.customRoutines[id];delete d.sessions[id]});if(day===id)setDay('A')}
 function resetRoutine(id){if(!routines[id]||!data.customRoutines?.[id])return;if(!confirm('Restaurar o treino '+id+' ao padrão original? Seu histórico será preservado.'))return;update(d=>{delete d.customRoutines[id]});if(editRoutine===id){setRoutineDraft(null);setEditRoutine(null)}}
 function changeDraft(field,value,index){setRoutineDraft(d=>{const x=structuredClone(d);if(index===undefined)x[field]=value;else x.ex[index][field]=value;return x})}
 const nav=[['train','Treinar',Dumbbell],['routines','Treinos',CalendarDays],['catalog','Biblioteca',BookOpen],['avatar','Avatar',UserRound],['dashboard','Evolução',ChartNoAxesCombined],['history','Histórico',History]];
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
 if(welcome)return <main><div className="brand"><img src="/d1.svg" width="54" height="54" alt=""/><strong>NATURAL <em>SHAPE</em></strong></div>
 <section className="card"><h1>Traga seu histórico</h1>
 <p>No Natural Shape do navegador, abra Histórico → Backup dos treinos → Exportar. Depois escolha o arquivo JSON aqui.</p>
 <p>Os dados ficam neste aplicativo. A versão web continua com sua cópia e não sincroniza automaticamente.</p>
 <label className="primary upload">Importar backup<input type="file" accept=".json,application/json" hidden onChange={e=>{importJSON(e.target.files?.[0]);e.target.value=""}}/></label>
 <button style={{marginTop:16}} className="outline" onClick={()=>{localStorage.setItem('ns-started','1');dismiss(false)}}>Começar sem importar</button>
 <p className="hint">Você também pode importar depois em Histórico. Confira suas medidas e treinos antes de remover qualquer cópia.</p></section></main>;
 return <><header className="top"><div className="brand"><img src="/d1.svg" width="44" height="44" alt=""/><strong>NATURAL <em>SHAPE</em></strong></div><time>{new Intl.DateTimeFormat('pt-BR',{weekday:'short',day:'numeric',month:'short'}).format(clock).replaceAll('.','')}</time></header><main>
 {page==='dashboard'&&<Evolution data={data} allSets={allSets} navigate={id=>{setPage(id);window.scrollTo(0,0)}}/>}
 {page==='routines'&&<><h1>Meus treinos</h1><div className="filters"><button className="outline" onClick={()=>document.getElementById('avulsos').scrollIntoView()}>Treinos avulsos</button><button className="outline" onClick={createRoutine}>+ Criar treino</button></div><Planner data={data} update={update} open={()=>{update(d=>{if(d.sessions.Natural)d.sessions.Natural.focus=true});setDay('Natural');setQuickAdd(null);setPage('train');window.scrollTo(0,0)}}/><h2 id="avulsos">Treinos avulsos</h2><p>Escolha um dos 14 treinos avulsos ou crie o seu. Os avulsos entram no histórico e nos gráficos. A agenda adaptativa usa os treinos iniciados pelo plano semanal.</p><button className="primary" onClick={createRoutine}>+ Criar treino</button>{Object.entries(available).map(([id,r])=><section className="card" key={id}><h2>{r.name}</h2><p>{r.ex.length} exercícios · {id.startsWith('custom_')?'Personalizado':'Treino '+id+' (padrão)'}</p><div className="filters"><button className="primary" onClick={()=>{update(d=>{ensureRoutine(d,id).focus=true});setDay(id);setPage('train');window.scrollTo(0,0)}}>Treinar</button><button className="outline" onClick={()=>editCustom(id)}>Editar treino</button>{id.startsWith('custom_')?<button className="outline" onClick={()=>deleteRoutine(id)}>Excluir</button>:data.customRoutines?.[id]&&<button className="outline" onClick={()=>resetRoutine(id)}>Restaurar padrão</button>}</div></section>)}{routineDraft&&<section className="card routine-editor"><h2>{editRoutine?'Editar treino '+(routines[editRoutine]?editRoutine:'personalizado'):'Novo treino'}</h2><label className="hint">Nome</label><input className="formfield" value={routineDraft.name} onChange={e=>changeDraft('name',e.target.value)} placeholder="Ex.: Treino D — Full Body"/><label className="hint">Objetivo / descrição</label><input className="formfield" value={routineDraft.focus} onChange={e=>changeDraft('focus',e.target.value)} placeholder="Ex.: Hipertrofia geral"/>{routineDraft.ex.map((ex,i)=><section className="card" key={i}><div className="line"><b>Exercício {i+1}</b><button className="outline" onClick={()=>setRoutineDraft(d=>({...d,ex:d.ex.filter((_,j)=>j!==i)}))}>Remover</button></div>{[['Nome',0],['Grupo muscular',1],['Aquecimento',2],['Séries',3],['Repetições',4],['Descanso (segundos)',5]].map(([label,col])=><label className="hint" key={col}>{label}<input className="formfield" type={col===3||col===5?'number':'text'} value={ex[col]} onChange={e=>changeDraft(col,e.target.value,i)}/></label>)}</section>)}<div className="filters"><button className="outline" onClick={()=>setRoutineDraft(d=>({...d,ex:[...d.ex,['','Geral','—',2,'8–12',90]]}))}>+ Exercício</button><button className="primary" onClick={saveRoutine}>Salvar treino</button><button className="outline" onClick={()=>setRoutineDraft(null)}>Cancelar</button></div></section>}</>}
 {page==='train'&&(day!=='Natural'||data.sessions.Natural)&&<Workout {...{data,day,setDay,active,available,sess,sessionExercises,editSet,startSet,finish,setRunning,openQuickAdd,setQuickAdd,update}} plan={()=>{setPage('routines');window.scrollTo(0,0)}}/>}
 {page==='avatar'&&<><h1>Meu avatar</h1><Shape data={data} update={update}/></>}
 {page==='catalog'&&<><h1>Biblioteca de exercícios</h1><p>Encontre exercícios de academia por músculo, nível técnico e equipamento. Os tempos são estimativas, não regras fixas.</p><ExerciseLibrary onChoose={item=>{setPage('train');setQuickAdd({type:'exercise',name:item.name,group:item.group,series:'2',reps:'8–12',rest:'90'});setShowCatalogPicker(false)}}/></>}
 {page==='history'&&<><h1>Histórico</h1>{history.map((h,i)=><details className="card" key={i}><summary>Treino {h.planned?.title||h.routineName||h.day} · {date(h.date)} · {allSets(h).length} séries</summary>{allSets(h).map((e,j)=><div className="line" key={j}><span>{e.exercise}</span><b>{e.kg} kg × {e.reps}</b></div>)}</details>)}{!history.length&&<p>Finalize um treino para registrar seu histórico.</p>}</>}
 {page==='history'&&<details className="card backup"><summary>Backup dos treinos</summary><p>O arquivo inclui treinos, medidas, planos e respostas rápidas. Guarde-o em local privado. As versões web e Android mantêm cópias separadas.</p><button className="outline" onClick={()=>download('natural-shape-backup.json',backup(data),'application/json')}><Download size={16}/> Exportar</button><label className="outline upload" style={{marginLeft:8}}><Upload size={16}/> Importar JSON<input type="file" accept=".json,application/json" hidden onChange={e=>{importJSON(e.target.files?.[0]);e.target.value=""}}/></label></details>}</main>{quickAdd&&<div className="pg-guide-backdrop" onClick={()=>{setQuickAdd(null);setShowCatalogPicker(false)}}><section className="pg-guide-dialog" role="dialog" aria-modal="true" aria-label="Alteração rápida do treino" onClick={e=>e.stopPropagation()}>
 <div className="pg-guide-header"><h2>{quickAdd.type==='exercise'?'Adicionar exercício':'Adicionar série'}</h2><button className="outline" onClick={()=>{setQuickAdd(null);setShowCatalogPicker(false)}} aria-label="Fechar">✕</button></div>
 {quickAdd.type==='exercise'?<>{!showCatalogPicker&&<button className="primary full" style={{margin:'6px 0 14px'}} onClick={()=>setShowCatalogPicker(true)}>Buscar na biblioteca de exercícios</button>}{showCatalogPicker&&<><button className="outline full" onClick={()=>setShowCatalogPicker(false)}>Voltar aos detalhes</button><ExerciseLibrary compact onChoose={selectCatalogExercise}/></>}{!showCatalogPicker&&<><label className="hint">Exercício<input className="formfield" autoFocus value={quickAdd.name} onChange={e=>setQuickAdd(q=>({...q,name:e.target.value}))} placeholder="Ex.: Remada baixa"/></label><label className="hint">Grupo muscular<input className="formfield" value={quickAdd.group} onChange={e=>setQuickAdd(q=>({...q,group:e.target.value}))} placeholder="Ex.: Costas"/></label><div className="quick-fields"><label className="hint">Séries<input className="formfield" type="number" min="1" max="10" value={quickAdd.series} onChange={e=>setQuickAdd(q=>({...q,series:e.target.value}))}/></label><label className="hint">Repetições<input className="formfield" value={quickAdd.reps} onChange={e=>setQuickAdd(q=>({...q,reps:e.target.value}))}/></label><label className="hint">Descanso (s)<input className="formfield" type="number" min="0" max="600" value={quickAdd.rest} onChange={e=>setQuickAdd(q=>({...q,rest:e.target.value}))}/></label></div></> }</>:<p>Adicionar mais uma série em <strong>{quickAdd.name}</strong>?</p>}
 {!showCatalogPicker&&<><h3 style={{fontSize:16,margin:'16px 0 6px'}}>Essa mudança vale para quando?</h3>
 <div className="quick-actions"><button className="outline" onClick={()=>applyQuickAdd(false)}>Só hoje</button>{day!=='Natural'&&<button className="primary" onClick={()=>applyQuickAdd(true)}>Salvar para os próximos treinos</button>}</div>
 <p className="hint">Só hoje altera apenas a sessão atual. A opção permanente também atualiza o treino salvo.</p></>}
 </section></div>}{running&&<Rest {...{running,clock,setRunning}}/>}<nav className="bottom">{nav.map(([id,label,Icon])=><button key={id} aria-current={page===id?"page":undefined} className={page===id?'active':''} onClick={()=>{setPage(id);window.scrollTo(0,0)}}><Icon size={19}/><small>{label}</small></button>)}</nav></>
}