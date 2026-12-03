import {transform} from 'esbuild';
import {readFileSync} from 'node:fs';import vm from 'node:vm';import assert from 'node:assert/strict';
const root=new URL('../supabase/functions/',import.meta.url).pathname;
const id='00000000-0000-4000-8000-000000000001';
async function run(name,invite,task={},body={token:'synthetic-valid-token',task_id:id,completed:true}){
 let handler;const writes=[];const reads=[];
 const client={from(table){let mode='read';const chain={select(columns){reads.push({table,columns});return chain},eq(){return chain},is(){return chain},order(){return chain},limit(){return chain},update(v){writes.push({table,v});mode='update';return chain},insert(v){writes.push({table,v});mode='insert';return chain},delete(){writes.push({table,delete:true});return chain},maybeSingle(){return Promise.resolve(response())},single(){return Promise.resolve(response())},then(resolve){return Promise.resolve(response()).then(resolve)}};function response(){return {data:mode==='update'?null:table==='edu_diagnostic_invites'?invite:table==='edu_student_plan_tasks'?(name==='edu-student-plan-read'?[task]:task):table==='edu_students'?{full_name:'SYNTHETIC'}:{id:'plan',perfil:{}},error:null}}return chain}};
 let code=readFileSync(root+name+'/index.ts','utf8').replace(/^import .*;$/gm,'');code=(await transform(code,{loader:'ts',format:'cjs'})).code;
 vm.runInNewContext(code,{serve:f=>handler=f,createClient:()=>client,Response,Request,Date,console:{error(){}},Deno:{env:{get:()=>''}}});
 const response=await handler(new Request('https://example.test',{method:'POST',body:JSON.stringify(body)}));return{status:response.status,data:await response.json(),writes,reads};
}
let count=0;const good={id:'invite',student_id:'student',mentorship_id:'mentor',completed_at:'2026-01-01',answers:{},result_plan_id:'plan',expires_at:'2099-01-01'};
for(const n of ['edu-generate-plan-from-invite','edu-student-plan-read','edu-student-task-toggle']){
 for(const expiry of ['2000-01-01','invalid']){const r=await run(n,{...good,expires_at:expiry},{id,student_id:'student',plan_id:'plan'});assert.equal(r.status,403);assert.equal(r.writes.length,0);assert.equal(r.data.plan,undefined);count++}
 const r=await run(n,good,{id,student_id:'student',plan_id:'plan'});assert.equal(r.status,200);count++;
 for(const token of [null,123,'x'.repeat(257)]){const r=await run(n,good,{}, {token,task_id:id,completed:true});assert.equal(r.status,400);assert.equal(r.writes.length,0);count++}
}
for(const task of [{id,student_id:'other',plan_id:'plan'},{id,student_id:'student',plan_id:'other'}]){const r=await run('edu-student-task-toggle',good,task);assert.equal(r.status,403);assert.equal(r.writes.length,0);count++}
const r=await run('edu-student-plan-read',good,{id,student_id:'student',plan_id:'plan'});for(const q of r.reads.filter(q=>q.table==='edu_student_plans'||q.table==='edu_student_plan_tasks')){assert(!q.columns.includes('*'));assert(!q.columns.includes('notas'));assert(!q.columns.includes('created_by'))}count++;
console.log(`${count} synthetic Edge checks passed; no network/real writes`);
