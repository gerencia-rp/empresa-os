-- Public diagnostic writes only through a valid possession token, never direct table grants.
create or replace function public.edu_responder_por_token(p_token text,p_answers jsonb) returns jsonb
language plpgsql security definer set search_path='' as $$
declare i public.edu_diagnostic_invites; item record;
begin
 if p_token is null or length(p_token)<8 or length(p_token)>256 then raise exception 'Enlace no disponible';end if;
 if jsonb_typeof(p_answers) is distinct from 'object' or octet_length(p_answers::text)>64000 or p_answers='{}'::jsonb then raise exception 'Respuestas inválidas';end if;
 for item in select key,value from jsonb_each(p_answers) loop
  if not (item.key=any(array['arv_skill','buybox','capital','capital_disponible','capital_real','credit','deal_activo','deals_cerrados','disp_tiempo','disp_tipo','dti','estrategia_renta','experiencia_previa','fico','flips_cerrados','fuentes_capital','gc_status','hml_status','holds','ingresos_w2','inmigracion','llc','mayor_obstaculo','mercado_buybox','mercado_estado','mercado_subarea','meta_deals','objetivo','ofertas_mes','red_agente','red_contractor','red_lender','reservas','setup_legal','tiempo','tiene_atorney','tiene_banco_negocio','tiene_business_credit','tiene_cpa','tiene_llc','wholesalers'])) then raise exception 'Pregunta no permitida';end if;
  if jsonb_typeof(item.value)='string' then
   if length(item.value#>>'{}')>2000 then raise exception 'Respuesta demasiado larga';end if;
  elsif jsonb_typeof(item.value)='array' then
   if jsonb_array_length(item.value)>20 or exists(select 1 from jsonb_array_elements(item.value) v where jsonb_typeof(v)<>'string' or length(v#>>'{}')>128) then raise exception 'Opciones inválidas';end if;
  else raise exception 'Tipo de respuesta inválido';end if;
 end loop;
 select * into i from public.edu_diagnostic_invites where token=p_token for update;
 if not found or (i.expires_at is not null and i.expires_at<=now()) then raise exception 'Enlace no disponible o expirado';end if;
 if i.completed_at is not null then
  if i.answers is distinct from p_answers then raise exception 'Diagnóstico ya completado; solicita una nueva revisión';end if;
 else
  update public.edu_diagnostic_invites set answers=p_answers,completed_at=clock_timestamp() where id=i.id returning * into i;
 end if;
 return jsonb_build_object('ok',true,'id',i.id,'completed_at',i.completed_at,'result_plan_id',i.result_plan_id);
end $$;
revoke all on function public.edu_responder_por_token(text,jsonb) from public;
grant execute on function public.edu_responder_por_token(text,jsonb) to anon,authenticated,service_role;
