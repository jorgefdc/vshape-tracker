import { test } from 'node:test'
import assert from 'node:assert/strict'
import { program, initial, fresh, routine, record } from './natural.js'

test('adapta 4 para 3 mantendo as duas sessões concluídas',()=>{
 const week=fresh(initial)
 const {orig}=program(initial,week)
 week[0]=orig[0];week[1]=orig[1];week[3]=null
 const {future}=program(initial,week)
 assert.equal(future[0],orig[0])
 assert.equal(future[1],orig[1])
 assert.equal(future[4].title,'Treino ajustado')
 assert.ok(future[4].rows.reduce((n,r)=>n+r[1],0)<=18)
})
test('frequências, disponibilidade e exclusões',()=>{
 for(let base=2;base<=6;base++)for(let mask=0;mask<128;mask++){
 const p={...initial,base,avoid:[0]}
 const week=fresh(p).map((_,i)=>mask&(1<<i)?true:null)
 const {future}=program(p,week)
 assert.equal(future.filter(Boolean).length,Math.min(base,week.filter(Boolean).length))
 future.forEach((d,i)=>{if(d){assert.ok(week[i]);assert.ok(d.rows.every(([id])=>id!==0))}})
 }
})
test('contabiliza somente séries concluídas',()=>{
 const planned=program(initial,fresh(initial)).orig[0]
 const session={planned,ex:routine(planned).ex,sets:{'0-0':{done:true},'0-1':{done:false}}}
 assert.deepEqual(record(session).rows,[[planned.rows[0][0],1]])
})
