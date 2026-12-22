import React,{useMemo,useState} from 'react';
import {exerciseCatalog,muscleGroups} from '../exerciseCatalog.js';

const normalize=s=>String(s||'').normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLocaleLowerCase('pt-BR');
const levels=['iniciante','intermediário','avançado'];

export default function ExerciseLibrary({onChoose,compact=false}){
 const [query,setQuery]=useState(''),[group,setGroup]=useState(''),[level,setLevel]=useState(''),[equipment,setEquipment]=useState(''),[visible,setVisible]=useState(24);
 const equipments=useMemo(()=>[...new Set(exerciseCatalog.map(x=>x.equipment))].sort((a,b)=>a.localeCompare(b,'pt-BR')),[]);
 const results=useMemo(()=>exerciseCatalog.filter(x=>(!query||normalize(x.name+' '+x.group+' '+x.equipment).includes(normalize(query)))&&(!group||x.group===group)&&(!level||x.level===level)&&(!equipment||x.equipment===equipment)).sort((a,b)=>a.group.localeCompare(b.group,'pt-BR')||a.name.localeCompare(b.name,'pt-BR')),[query,group,level,equipment]);
 const change=(setter)=>(value)=>{setter(value);setVisible(24)};
 return <section className={compact?'exercise-library compact':'exercise-library'}>
  <div className="library-filters">
   <input className="formfield" aria-label="Buscar exercício" placeholder="Buscar exercício ou equipamento…" value={query} onChange={e=>change(setQuery)(e.target.value)}/>
   <div className="library-filter-grid">
    <select aria-label="Grupo muscular" value={group} onChange={e=>change(setGroup)(e.target.value)}><option value="">Todos os músculos</option>{muscleGroups.map(g=><option key={g} value={g}>{g}</option>)}</select>
    <select aria-label="Nível técnico" value={level} onChange={e=>change(setLevel)(e.target.value)}><option value="">Todos os níveis</option>{levels.map(l=><option key={l} value={l}>{l}</option>)}</select>
    <select aria-label="Equipamento" value={equipment} onChange={e=>change(setEquipment)(e.target.value)}><option value="">Equipamentos</option>{equipments.map(e=><option key={e} value={e}>{e}</option>)}</select>
   </div>
  </div>
  <p className="hint">{results.length} de {exerciseCatalog.length} exercícios. Tempo estimado por repetição e dificuldade técnica aproximados.</p>
  <div className="library-results">{results.slice(0,visible).map(item=><article className="library-item" key={item.name}>
   <div className="library-title"><strong>{item.name}</strong><small>{item.group} · {item.equipment}</small></div>
   <div className="library-meta"><span>{item.level}</span><span>~{item.secondsPerRep}s/rep</span><span>Demanda {item.effort}</span></div>
   {onChoose&&<button className="outline" onClick={()=>onChoose(item)}>Adicionar</button>}
  </article>)}</div>
  {!results.length&&<p>Não encontramos exercícios com esses filtros. Tente outro termo ou equipamento.</p>}
  {visible<results.length&&<button className="outline full" onClick={()=>setVisible(v=>v+24)}>Mostrar mais ({results.length-visible} restantes)</button>}
  <p className="hint">A duração real varia com amplitude, carga e técnica. A demanda indicada não equivale ao esforço efetivo (RPE): esse depende da carga e das repetições em reserva. Exercícios avançados podem exigir supervisão.</p>
 </section>;
}
