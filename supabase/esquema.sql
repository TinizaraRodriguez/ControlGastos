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
create table if not exists public.reglas (
  id bigint generated always as identity primary key,
  user_id uuid not null default auth.uid() references auth.users on delete cascade,
  texto text not null, categoria text not null);
create table if not exists public.llaves (
  user_id uuid primary key default auth.uid() references auth.users on delete cascade,
  token text not null unique);

-- Cada usuario solo ve y cambia lo suyo.
do $$ declare t text; begin
  foreach t in array array['gastos','limites','cobros','traspasos','ajustes','reglas','llaves'] loop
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
  insert into public.cobros (user_id, concepto, importe, mes, dia) values (u,'Alquiler',500,null,1),(u,'Suscripción',10,null,4),(u,'Seguro',600,3,null);
  insert into public.traspasos select u, m, 200 from generate_series(1,12) m;
  insert into public.ajustes (user_id, clave, valor) values (u,'Nómina neta',1500),(u,'Saldo inicial cuenta nómina',500),
    (u,'Saldo inicial cuenta ahorro',0),(u,'Mínimo en cuenta nómina',300);
  insert into public.ajustes (user_id, clave, valor)
    select u, 'Saldo en el banco', valor from public.ajustes where user_id = u and clave = 'Saldo inicial cuenta nómina';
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

-- Todo lo que necesita la app para un mes. Con la seguridad de quien llama.
create or replace function public.datos(p_mes text) returns jsonb language sql stable set search_path = '' as $$
  select jsonb_build_object(
    'gastos', coalesce((select jsonb_agg(to_jsonb(g) - 'user_id' order by g.fecha desc) from public.gastos g
      where to_char(g.fecha at time zone 'Atlantic/Canary', 'YYYY-MM') = p_mes), '[]'),
    'mensual', coalesce((select jsonb_agg(x) from (select to_char(fecha at time zone 'Atlantic/Canary', 'YYYY-MM') mes, categoria,
      sum(importe) importe from public.gastos group by 1, 2) x), '[]'),
    'limites', (select jsonb_object_agg(categoria, importe) from public.limites),
    'cobros', coalesce((select jsonb_agg(to_jsonb(c) - 'user_id' order by c.id) from public.cobros c), '[]'),
    'traspasos', (select jsonb_object_agg(mes, importe) from public.traspasos),
    'ajustes', (select jsonb_object_agg(clave, valor) from public.ajustes),
    'saldo', (select jsonb_build_object('desde', a.cambiado, 'ahora', a.valor -
        coalesce((select sum(g.importe) from public.gastos g where g.fecha > a.cambiado), 0))
      from public.ajustes a where a.clave = 'Saldo en el banco'),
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
    'cobros', coalesce((select jsonb_agg(to_jsonb(c) - 'user_id' order by c.id) from public.cobros c where c.user_id = u), '[]'),
    'traspasos', (select jsonb_object_agg(x.mes, x.importe) from public.traspasos x where x.user_id = u),
    'ajustes', (select jsonb_object_agg(x.clave, x.valor) from public.ajustes x where x.user_id = u));
end $$;

-- Permisos: sin iniciar sesión solo se puede apuntar un pago o exportar, y siempre con el código.
revoke execute on all functions in schema public from public, anon;
grant execute on function public.normal(text), public.a_importe(text), public.euros(numeric), public.iniciar(), public.datos(text),
  public.anadir(text,text,text,timestamptz), public.cambiar(uuid,text,text,boolean), public.borrar(uuid),
  public.poner(text,text,text), public.nuevo_codigo() to authenticated;
grant execute on function public.apuntar_pago(text,text,text), public.exportar(text) to anon, authenticated;
notify pgrst, 'reload schema';
