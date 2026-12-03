import {createRequire} from 'node:module';
// Optional PostgreSQL test engine; point EDUCATION_TEST_DEPS to a package.json with @electric-sql/pglite installed.
const {PGlite}=createRequire(process.env.EDUCATION_TEST_DEPS || import.meta.url)('@electric-sql/pglite');
import {readFileSync} from 'node:fs';import assert from 'node:assert/strict';
const db=new PGlite();
await db.exec(`create role anon;create role authenticated;create role service_role;grant usage on schema public to anon;create table public.edu_diagnostic_invites(id uuid primary key default gen_random_uuid(),token text unique,answers jsonb,completed_at timestamptz,expires_at timestamptz,result_plan_id uuid);alter table public.edu_diagnostic_invites enable row level security;insert into public.edu_diagnostic_invites(token,expires_at)values('synthetic-active',now()+interval '1 day'),('synthetic-expired',now()-interval '1 day');`);
await db.exec(readFileSync(new URL('../supabase/migrations/20261203183848_educacion_responder_por_token.sql',import.meta.url),'utf8'));
await db.exec('set role anon');
const call=(token,answers)=>db.query('select public.edu_responder_por_token($1,$2::jsonb) r',[token,JSON.stringify(answers)]);
let tests=0;
for(const [t,a] of [['synthetic-expired',{objetivo:'hold'}],['missing-token',{objetivo:'hold'}],['synthetic-active',{student_id:'other'}],['synthetic-active',{objetivo:{nested:'bad'}}],['synthetic-active',{objetivo:'x'.repeat(2001)}],['synthetic-active',{fuentes_capital:Array(21).fill('x')}],['synthetic-active',{}],['synthetic-active',[]]]){await assert.rejects(call(t,a));tests++}
const one=(await call('synthetic-active',{objetivo:'hold',fuentes_capital:['cash']})).rows[0].r;assert(one.ok);assert(one.completed_at);tests++;
const two=(await call('synthetic-active',{objetivo:'hold',fuentes_capital:['cash']})).rows[0].r;assert.deepEqual(two,one);tests++;
await assert.rejects(call('synthetic-active',{objetivo:'flip'}));tests++;
await assert.rejects(db.query('select * from public.edu_diagnostic_invites'));tests++;
await db.exec('reset role');const rows=(await db.query('select token,answers,completed_at from public.edu_diagnostic_invites order by token')).rows;assert.equal(rows[1].answers,null);assert.equal(rows[1].completed_at,null);tests++;
await db.close();console.log(`${tests} token submission SQL checks passed (synthetic, local only)`)
