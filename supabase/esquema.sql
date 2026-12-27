-- Mis gastos: pega todo esto en Supabase > SQL Editor y pulsa Run. Se puede ejecutar más de una vez.

create table if not exists public.gastos (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users on delete cascade,
  fecha timestamptz not null default now(),
  importe numeric(10,2) not null check (importe >= 0),
  comercio text not null default 'Sin nombre' check (length(comercio) <= 120),
  categoria text not null check (categoria in ('Comida','Gasolina','Luz','Personal','No contar')),
  origen text not null default 'A mano',
  revisar boolean not null default false
);
create index if not exists gastos_fecha on public.gastos (user_id, fecha desc);
create table if not exists public.limites (
  user_id uuid not null default auth.uid() references auth.users on delete cascade,
  categoria text not null, importe numeric(10,2) not null check (importe >= 0), primary key (user_id, categoria));
create table if not exists public.cobros (
  id bigint generated always as identity primary key,
  user_id uuid not null default auth.uid() references auth.users on delete cascade,
  concepto text not null, importe numeric(10,2) not null check (importe >= 0),
  mes smallint check (mes between 1 and 12), dia smallint check (dia between 1 and 31));
create table if not exists public.traspasos (
  user_id uuid not null default auth.uid() references auth.users on delete cascade,
  mes smallint not null check (mes between 1 and 12), importe numeric(10,2) not null check (importe >= 0), primary key (user_id, mes));
create table if not exists public.ajustes (
  user_id uuid not null default auth.uid() references auth.users on delete cascade,
  clave text not null, valor numeric(10,2) not null, primary key (user_id, clave));
-- Guarda cuándo se cambió cada dato: el saldo del banco cuenta desde ese momento.
alter table public.ajustes add column if not exists cambiado timestamptz not null default now();
-- `cuando`: 'habil' = primer día hábil del mes, 'semana' = primera semana. `activo` = false: en pausa, no cuenta.
do $$ begin
  if not exists (select 1 from information_schema.columns where table_schema = 'public' and table_name = 'cobros' and column_name = 'activo') then
    alter table public.cobros add column cuando text check (cuando in ('habil','semana')), add column activo boolean not null default true;
  end if;
end $$;
-- Los que ya existían cuentan desde siempre; los nuevos, desde que se crean. Al borrar se conservan sus pagos.
alter table public.cobros add column if not exists creado timestamptz not null default '-infinity';
alter table public.cobros alter column creado set default now();
alter table public.cobros add column if not exists borrado boolean not null default false;
create table if not exists public.reglas (
  id bigint generated always as identity primary key,
  user_id uuid not null default auth.uid() references auth.users on delete cascade,
  texto text not null, categoria text not null);
create table if not exists public.llaves (
  user_id uuid primary key default auth.uid() references auth.users on delete cascade,
  token text not null unique);

-- Cobros fijos ya pagados. `fecha` decide si se resta: solo cuenta lo posterior al último saldo escrito.
create table if not exists public.pagos (
  user_id uuid not null default auth.uid() references auth.users on delete cascade,
  cobro_id bigint not null references public.cobros on delete cascade,
  mes text not null check (mes ~ '^[0-9]{4}-(0[1-9]|1[0-2])$'),
  importe numeric(10,2) not null, fecha timestamptz not null default now(),
  pagado boolean not null default true, primary key (user_id, cobro_id, mes));
-- Nóminas cobradas y lo que se pasó a ahorro con cada una.
create table if not exists public.nominas (
  user_id uuid not null default auth.uid() references auth.users on delete cascade,
  mes text not null check (mes ~ '^[0-9]{4}-(0[1-9]|1[0-2])$'),
  importe numeric(10,2) not null, traspaso numeric(10,2) not null,
  fecha timestamptz not null default now(), primary key (user_id, mes));

-- Cada usuario solo ve y cambia lo suyo.
do $$ declare t text; begin
  foreach t in array array['gastos','limites','cobros','traspasos','ajustes','reglas','llaves','pagos','nominas'] loop
    execute format('alter table public.%I enable row level security', t);
    execute format('drop policy if exists solo_lo_mio on public.%I', t);
    execute format('create policy solo_lo_mio on public.%I for all to authenticated using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id)', t);
    execute format('revoke all on public.%I from anon', t);
    execute format('grant select, insert, update, delete on public.%I to authenticated', t);
  end loop;
end $$;

create or replace function public.normal(t text) returns text language sql immutable set search_path = '' as $$
  select ' ' || trim(regexp_replace(translate(lower(coalesce(t,'')), 'áéíóúüñàèìòùç', 'aeiouunaeiouc'), '[^a-z0-9]+', ' ', 'g')) || ' ' $$;

-- Entiende "23,50 €", "€23.50", "1.234,56 €" y "1,234.56".
create or replace function public.a_importe(t text) returns numeric language plpgsql immutable set search_path = '' as $$
declare s text := regexp_replace(coalesce(t,''), '[^0-9.,]', '', 'g'); n int; ent text; dec text;
begin
  if s !~ '[0-9]' then return 0; end if;
  if s ~ '[.,]' then
    n := length(substring(s from '[^.,]*$'));
    if n = 3 and not (s like '%.%' and s like '%,%') then s := regexp_replace(s, '[.,]', '', 'g');
    else
      ent := regexp_replace(left(s, length(s) - n), '[.,]', '', 'g'); dec := right(s, n);
      s := coalesce(nullif(ent, ''), '0') || '.' || coalesce(nullif(case when n = 0 then '' else dec end, ''), '0');
    end if;
  end if;
  if length(s) > 11 then return 0; end if;
  return round(s::numeric, 2);
end $$;

-- Primer día de lunes a viernes que no sea festivo nacional (1 de enero, 1 de mayo o 1 de noviembre).
create or replace function public.primer_habil(m date) returns date language sql immutable set search_path = '' as $$
  select min(d)::date from generate_series(date_trunc('month', m::timestamp), date_trunc('month', m::timestamp) + interval '6 days', interval '1 day') d
  where extract(isodow from d) < 6 and to_char(d, 'MM-DD') not in ('01-01','05-01','11-01') $$;

create or replace function public.euros(n numeric) returns text language sql immutable set search_path = '' as $$
  select replace(trim(to_char(n, '9999990.00')), '.', ',') || ' €' $$;

-- Quién puede usar la app. Aquí, cualquiera; en privado.sql, solo tu correo.
create or replace function public.permitido(u uuid) returns boolean language sql stable security definer set search_path = '' as $$
  select true $$;

-- Rellena el presupuesto la primera vez que entras. Solo admite un usuario.
create or replace function public.iniciar() returns void language plpgsql security definer set search_path = '' as $$
declare u uuid := auth.uid();
begin
  if u is null then raise exception 'Inicia sesión'; end if;
  if not public.permitido(u) then raise exception 'Esta cuenta no tiene acceso'; end if;
  if exists (select 1 from public.llaves where user_id = u) then return; end if;
  if exists (select 1 from public.llaves) then raise exception 'Esta app ya tiene dueña'; end if;
  insert into public.llaves values (u, replace(gen_random_uuid()::text || gen_random_uuid()::text, '-', ''));
  -- Cifras de ejemplo. Las tuyas están en supabase/privado.sql, que no se sube a GitHub.
  insert into public.limites values (u,'Comida',120),(u,'Gasolina',60),(u,'Luz',40),(u,'Personal',260);
  insert into public.cobros (user_id, concepto, importe, mes, dia) values (u,'Alquiler',500,null,1),(u,'Suscripción',10,null,4),(u,'Seguro',600,3,null),(u,'Garaje',80,null,null);
  update public.cobros set creado = '-infinity' where user_id = u;
  insert into public.traspasos select u, m, 200 from generate_series(1,12) m;
  insert into public.ajustes (user_id, clave, valor) values (u,'Nómina neta',1500),(u,'Saldo inicial cuenta nómina',500),
    (u,'Saldo inicial cuenta ahorro',0),(u,'Mínimo en cuenta nómina',300);
  insert into public.ajustes (user_id, clave, valor)
    select u, 'Saldo en el banco', valor from public.ajustes where user_id = u and clave = 'Saldo inicial cuenta nómina';
  insert into public.pagos (user_id, cobro_id, mes, importe, fecha)
    select u, id, to_char(now() at time zone 'Atlantic/Canary', 'YYYY-MM'), importe, now() - interval '1 second' from public.cobros
    where user_id = u and dia is null and (mes is null or mes = extract(month from now() at time zone 'Atlantic/Canary'));
  insert into public.reglas (user_id, texto, categoria)
    select u, x, c from (values
      ('Comida','mercadona,hiperdino,superdino,spar,lidl,aldi,carrefour,alcampo,hipercor,supermercado'),
      ('Gasolina','repsol,cepsa,moeve,disa,shell,bp,pcan,tgas,petroprix,gasolinera'),
      ('Personal','zara,bershka,stradivarius,pull bear,primark,h m,mango,lefties,cinesa,yelmo,mcdonald s,mcdonalds,burger king,starbucks')
    ) v(c, l), unnest(string_to_array(l, ',')) x;
end $$;

-- Para quien ya usaba la app antes de que existiera el saldo del banco.
insert into public.ajustes (user_id, clave, valor)
  select user_id, 'Saldo en el banco', valor from public.ajustes where clave = 'Saldo inicial cuenta nómina'
  on conflict do nothing;

-- Lo que no tiene día fijo se da por pagado en el mes en que se escribió el primer saldo.
insert into public.pagos (user_id, cobro_id, mes, importe, fecha)
  select c.user_id, c.id, to_char(a.cambiado at time zone 'Atlantic/Canary', 'YYYY-MM'), c.importe, a.cambiado - interval '1 second'
  from public.cobros c join public.ajustes a on a.user_id = c.user_id and a.clave = 'Saldo en el banco'
  where c.dia is null and (c.mes is null or c.mes = extract(month from a.cambiado at time zone 'Atlantic/Canary'))
    and not exists (select 1 from public.pagos);

-- Todo lo que necesita la app para un mes. Con la seguridad de quien llama.
create or replace function public.datos(p_mes text) returns jsonb language sql volatile set search_path = '' as $$
  -- Los cobros con fecha conocida se dan por pagados cuando llega su fecha.
  insert into public.pagos (cobro_id, mes, importe, fecha)
    select x.id, to_char(x.m, 'YYYY-MM'), x.importe, x.vence from (
      select c.id, c.importe, c.creado, m, (case when c.cuando = 'habil' then public.primer_habil(m::date)::timestamp
        else m + (least(c.dia, extract(day from m + interval '1 month - 1 day'))::int - 1) * interval '1 day' end
        + interval '12 hours') at time zone 'Atlantic/Canary' as vence
      from public.ajustes a, public.cobros c,
        generate_series(date_trunc('month', a.cambiado at time zone 'Atlantic/Canary'), now() at time zone 'Atlantic/Canary', interval '1 month') m
      where a.clave = 'Saldo en el banco' and c.activo and (c.dia is not null or c.cuando = 'habil') and (c.mes is null or c.mes = extract(month from m))) x
    where x.vence <= now() and x.vence > x.creado
    on conflict do nothing;
  select jsonb_build_object(
    'gastos', coalesce((select jsonb_agg(to_jsonb(g) - 'user_id' order by g.fecha desc) from public.gastos g
      where to_char(g.fecha at time zone 'Atlantic/Canary', 'YYYY-MM') = p_mes), '[]'),
    'mensual', coalesce((select jsonb_agg(x) from (select to_char(fecha at time zone 'Atlantic/Canary', 'YYYY-MM') mes, categoria,
      sum(importe) importe from public.gastos group by 1, 2) x), '[]'),
    'limites', (select jsonb_object_agg(categoria, importe) from public.limites),
    'cobros', coalesce((select jsonb_agg(to_jsonb(c) - 'user_id' order by c.id) from public.cobros c where not c.borrado), '[]'),
    'traspasos', (select jsonb_object_agg(mes, importe) from public.traspasos),
    'ajustes', (select jsonb_object_agg(clave, valor) from public.ajustes),
    'saldo', (select jsonb_build_object('desde', a.cambiado, 'ahora', a.valor
        - coalesce((select sum(g.importe) from public.gastos g where g.fecha > a.cambiado), 0)
        - coalesce((select sum(p.importe) from public.pagos p where p.pagado and p.fecha > a.cambiado), 0)
        + coalesce((select sum(n.importe - n.traspaso) from public.nominas n where n.fecha > a.cambiado), 0))
      from public.ajustes a where a.clave = 'Saldo en el banco'),
    'pagos', coalesce((select jsonb_agg(jsonb_build_object('cobro', p.cobro_id, 'mes', p.mes)) from public.pagos p where p.pagado), '[]'),
    'nominas', coalesce((select jsonb_object_agg(n.mes, to_jsonb(n) - 'user_id' - 'mes') from public.nominas n), '{}'),
    'token', (select token from public.llaves)) $$;

create or replace function public.anadir(p_importe text, p_categoria text, p_comercio text, p_fecha timestamptz) returns void
language plpgsql set search_path = '' as $$
declare n numeric := public.a_importe(p_importe);
begin
  if n <= 0 then raise exception 'Pon un importe mayor que 0'; end if;
  insert into public.gastos (importe, categoria, comercio, fecha)
    values (n, p_categoria, coalesce(nullif(left(trim(p_comercio), 120), ''), p_categoria), p_fecha);
end $$;

create or replace function public.cambiar(p_id uuid, p_importe text, p_categoria text, p_recordar boolean) returns void
language plpgsql set search_path = '' as $$
declare n numeric := public.a_importe(p_importe); c text;
begin
  if n <= 0 then raise exception 'Pon un importe mayor que 0'; end if;
  update public.gastos set importe = n, categoria = p_categoria, revisar = false where id = p_id returning comercio into c;
  if c is null then raise exception 'Ese gasto ya no existe'; end if;
  if p_recordar and trim(public.normal(c)) <> '' then insert into public.reglas (texto, categoria) values (trim(public.normal(c)), p_categoria); end if;
end $$;

create or replace function public.borrar(p_id uuid) returns void language sql set search_path = '' as $$ delete from public.gastos where id = p_id $$;

-- Cambia un presupuesto, un cobro fijo, un traspaso o un ajuste.
create or replace function public.poner(p_que text, p_cual text, p_importe text) returns void language plpgsql set search_path = '' as $$
declare n numeric := public.a_importe(p_importe);
begin
  if coalesce(p_importe,'') !~ '[0-9]' then raise exception 'Pon un importe válido'; end if;
  if p_que = 'limite' then update public.limites set importe = n where categoria = p_cual;
  elsif p_que = 'cobro' then update public.cobros set importe = n where id = p_cual::bigint;
  elsif p_que = 'traspaso' then update public.traspasos set importe = n where mes = p_cual::smallint;
  elsif p_que = 'ajuste' then update public.ajustes set valor = n, cambiado = now() where clave = p_cual;
  else raise exception 'No se puede cambiar'; end if;
  if not found then raise exception 'No se ha encontrado'; end if;
end $$;

drop function if exists public.cambiar_cobro(bigint, text, text);
drop function if exists public.cambiar_cobro(bigint, text, text, text, boolean);
-- Crea un cobro fijo (p_id vacío) o cambia uno que ya existe. p_mes vacío = todos los meses.
create or replace function public.guardar_cobro(p_id bigint, p_concepto text, p_importe text, p_mes int, p_cuando text, p_dia text, p_activo boolean)
returns void language plpgsql set search_path = '' as $$
declare d int; nombre text := left(trim(coalesce(p_concepto,'')), 60); c text := case when p_cuando in ('habil','semana') then p_cuando end;
  hoy timestamp := now() at time zone 'Atlantic/Canary'; vence date; nuevo bigint;
begin
  if nombre = '' then raise exception 'Ponle un nombre'; end if;
  if coalesce(p_importe,'') !~ '[0-9]' then raise exception 'Pon un importe válido'; end if;
  if p_mes not between 1 and 12 then raise exception 'Elige un mes'; end if;
  if p_cuando = 'dia' then
    d := nullif(regexp_replace(left(coalesce(p_dia,''), 4), '[^0-9]', '', 'g'), '')::int;
    if d is null or d not between 1 and 31 then raise exception 'El día tiene que estar entre 1 y 31'; end if;
  end if;
  if p_id is not null then
    update public.cobros set concepto = nombre, importe = public.a_importe(p_importe), mes = p_mes, dia = d, cuando = c, activo = p_activo
      where id = p_id and not borrado;
    if not found then raise exception 'Ese cobro ya no existe'; end if;
    return;
  end if;
  insert into public.cobros (concepto, importe, mes, dia, cuando, activo)
    values (nombre, public.a_importe(p_importe), p_mes, d, c, p_activo) returning id into nuevo;
  -- Si la fecha de este mes ya había pasado, se da por pagado sin restarlo del saldo.
  vence := case when c = 'habil' then public.primer_habil(hoy::date)
    when d is not null then least(date_trunc('month', hoy)::date + d - 1, (date_trunc('month', hoy) + interval '1 month - 1 day')::date) end;
  if (vence + interval '12 hours') <= hoy and (p_mes is null or p_mes = extract(month from hoy)) then
    insert into public.pagos (cobro_id, mes, importe, fecha)
      select nuevo, to_char(hoy, 'YYYY-MM'), public.a_importe(p_importe), a.cambiado - interval '1 second'
      from public.ajustes a where a.clave = 'Saldo en el banco';
  end if;
end $$;

create or replace function public.borrar_cobro(p_id bigint) returns void language sql set search_path = '' as $$
  update public.cobros set borrado = true, activo = false where id = p_id $$;

-- Marca o desmarca un cobro fijo. p_incluido: el saldo escrito ya lo tenía descontado.
create or replace function public.marcar(p_cobro bigint, p_mes text, p_pagado boolean, p_incluido boolean) returns void
language plpgsql set search_path = '' as $$
declare n numeric; f timestamptz := now();
begin
  select importe into n from public.cobros where id = p_cobro;
  if n is null then raise exception 'Ese cobro ya no existe'; end if;
  if p_incluido then select cambiado - interval '1 second' into f from public.ajustes where clave = 'Saldo en el banco'; end if;
  insert into public.pagos (cobro_id, mes, importe, fecha, pagado) values (p_cobro, p_mes, n, f, p_pagado)
    on conflict (user_id, cobro_id, mes) do update set importe = excluded.importe, fecha = excluded.fecha, pagado = excluded.pagado;
end $$;

-- Apunta la nómina de un mes y lo que se pasa a ahorro. Vacío = lo previsto.
create or replace function public.cobrar(p_mes text, p_nomina text, p_traspaso text) returns void language plpgsql set search_path = '' as $$
declare n numeric; t numeric;
begin
  if coalesce(p_nomina,'') ~ '[0-9]' then n := public.a_importe(p_nomina);
  else select valor into n from public.ajustes where clave = 'Nómina neta'; end if;
  if coalesce(p_traspaso,'') ~ '[0-9]' then t := public.a_importe(p_traspaso);
  else select importe into t from public.traspasos where mes = right(p_mes, 2)::int; end if;
  if coalesce(n, 0) <= 0 then raise exception 'Pon el importe de la nómina'; end if;
  insert into public.nominas (mes, importe, traspaso) values (p_mes, n, coalesce(t, 0));
exception when unique_violation then raise exception 'Esa nómina ya está apuntada';
end $$;

create or replace function public.descobrar(p_mes text) returns void language sql set search_path = '' as $$ delete from public.nominas where mes = p_mes $$;

-- Cambia el código secreto si alguna vez se te escapa.
create or replace function public.nuevo_codigo() returns void language sql set search_path = '' as $$
  update public.llaves set token = replace(gen_random_uuid()::text || gen_random_uuid()::text, '-', '') where user_id = auth.uid() $$;

-- Aquí llega cada pago de Apple Pay desde Atajos. Solo funciona con tu código secreto y solo puede añadir.
create or replace function public.apuntar_pago(token text, importe text, comercio text default '') returns text
language plpgsql security definer set search_path = '' as $$
declare u uuid; n numeric; c text; r text; l numeric; g numeric; com text := left(trim(coalesce(comercio,'')), 120);
begin
  select k.user_id into u from public.llaves k where k.token = apuntar_pago.token;
  if u is null then return 'No se ha apuntado: el código secreto no es correcto.'; end if;
  n := public.a_importe(importe);
  if n <= 0 and com = '' then
    return 'La conexión funciona, pero no ha llegado ningún pago. Si acabas de pagar, apúntalo a mano en la app.';
  end if;
  select x.categoria into r from public.reglas x where x.user_id = u and position(public.normal(x.texto) in public.normal(com)) > 0 order by x.id desc limit 1;
  c := coalesce(r, 'Personal');
  insert into public.gastos (user_id, importe, comercio, categoria, origen, revisar)
    values (u, n, coalesce(nullif(com,''), 'Sin nombre'), c, 'Apple Pay', r is null or n <= 0);
  if n <= 0 then return 'Pago apuntado sin importe. Complétalo en la app.'; end if;
  select x.importe into l from public.limites x where x.user_id = u and x.categoria = c;
  if l is null then return public.euros(n) || ' apuntado. No resta del presupuesto.'; end if;
  select sum(x.importe) into g from public.gastos x where x.user_id = u and x.categoria = c
    and to_char(x.fecha at time zone 'Atlantic/Canary', 'YYYY-MM') = to_char(now() at time zone 'Atlantic/Canary', 'YYYY-MM');
  return public.euros(n) || ' en ' || c || case when r is null then ' (revísalo)' else '' end || '. ' ||
    case when g <= l then 'Te quedan ' || public.euros(l - g) || ' de ' || public.euros(l) || '.'
    else 'Te has pasado ' || public.euros(g - l) || ' de tus ' || public.euros(l) || '.' end;
end $$;

-- De aquí lee la hoja de Google. Solo con tu código secreto y solo para leer.
create or replace function public.exportar(token text) returns jsonb language plpgsql stable security definer set search_path = '' as $$
declare u uuid;
begin
  select k.user_id into u from public.llaves k where k.token = exportar.token;
  if u is null then raise exception 'Código secreto incorrecto'; end if;
  return jsonb_build_object(
    'gastos', coalesce((select jsonb_agg(to_jsonb(g) - 'user_id' order by g.fecha) from public.gastos g where g.user_id = u), '[]'),
    'limites', (select jsonb_object_agg(x.categoria, x.importe) from public.limites x where x.user_id = u),
    'cobros', coalesce((select jsonb_agg(to_jsonb(c) - 'user_id' order by c.id) from public.cobros c where c.user_id = u and c.activo), '[]'),
    'traspasos', (select jsonb_object_agg(x.mes, x.importe) from public.traspasos x where x.user_id = u),
    'ajustes', (select jsonb_object_agg(x.clave, x.valor) from public.ajustes x where x.user_id = u));
end $$;

-- Permisos: sin iniciar sesión solo se puede apuntar un pago o exportar, y siempre con el código.
revoke execute on all functions in schema public from public, anon;
grant execute on function public.normal(text), public.a_importe(text), public.euros(numeric), public.iniciar(), public.datos(text),
  public.anadir(text,text,text,timestamptz), public.cambiar(uuid,text,text,boolean), public.borrar(uuid),
  public.poner(text,text,text), public.nuevo_codigo(), public.guardar_cobro(bigint,text,text,int,text,text,boolean), public.borrar_cobro(bigint), public.primer_habil(date), public.marcar(bigint,text,boolean,boolean),
  public.cobrar(text,text,text), public.descobrar(text) to authenticated;
grant execute on function public.apuntar_pago(text,text,text), public.exportar(text) to anon, authenticated;
notify pgrst, 'reload schema';
