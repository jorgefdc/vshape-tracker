import test from "node:test";
import assert from "node:assert/strict";
import {backup, parseBackup, restore} from "./backup.js";
const key = "vshape_tracker_v1";
const data = {history:[{day:"A",sets:{"0-1":{kg:53}}}],sessions:{B:{focus:true}},
  bodyMeasurements:[{values:{fat:15}}],shape:{sex:"F"},natural:{days:3},photos:["photo"], customRoutines:{X:{ex:[]}}, measurementGoals:{weight:75},unknown:"preserved"};
function store(initial={}) {
  return {getItem:k=>initial[k]??null,setItem:(k,v)=>initial[k]=v,removeItem:k=>delete initial[k]};
}
test("backup completo e legado preservam dados, sessões e preferências",()=>{
 const prefs={"ns-rest":"on","ns-replies":'["Oi!"]',"personal-gorila-avatar-v05":'{"sex":"F"}'};
 const target=store();
 restore(parseBackup(backup(data,store(prefs))),target);
 assert.deepEqual(JSON.parse(target.getItem(key)),data);
 for(const k in prefs)assert.equal(target.getItem(k),prefs[k]);
 assert.deepEqual(parseBackup(JSON.stringify(data)).data,data);
});
test("arquivo incompatível ou armazenamento cheio preservam a cópia anterior",()=>{
 assert.throws(()=>parseBackup('{"sessions":[],"history":[]}'));
 const target=store({[key]:"original","ns-rest":"off"});
 const save=target.setItem;
 target.setItem=(k,v)=>{if(k===key)throw Error();save(k,v)};
 assert.throws(()=>restore({data,settings:{"ns-rest":"on"}},target));
 assert.equal(target.getItem(key),"original");
 assert.equal(target.getItem("ns-rest"),"off");
});
