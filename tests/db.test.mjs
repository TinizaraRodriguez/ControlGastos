import { PGlite } from '@electric-sql/pglite';
import fs from 'fs';
import a from 'assert';
export async function nueva() {
  const db = new PGlite();
  await db.exec(`create role anon;create role authenticated;create schema auth;create table auth.users(id uuid primary key, email text, email_confirmed_at timestamptz);
create function auth.uid() returns uuid language sql stable as $$select nullif(current_setting('app.uid',true),'')::uuid$$;grant usage on schema auth,public to anon,authenticated;grant execute on function auth.uid() to anon,authenticated;
insert into auth.users values('11111111-1111-1111-1111-111111111111','demo@demo.es',now()),('22222222-2222-2222-2222-222222222222','otra@demo.es',now());`);
  const s = fs.readFileSync(new URL('../supabase/esquema.sql', import.meta.url), 'utf8');
  await db.exec(s);
  await db.exec(s);
  db.como = (rol, uid, q, p = []) =>
    db.transaction(async (t) => {
      await t.query(`select set_config('app.uid',$1,true)`, [uid || '']);
      await t.exec('set local role ' + rol);
      return (await t.query(q, p)).rows;
    });
  return db;
}
export const U = '11111111-1111-1111-1111-111111111111',
  V = '22222222-2222-2222-2222-222222222222';
if (process.argv[1].endsWith('db.test.mjs')) {
  const db = await nueva();
  for (const [i, o] of [
    ['23,50 €', 23.5],
    ['€23.50', 23.5],
    ['1.234,56 €', 1234.56],
    ['1,234.56', 1234.56],
    ['12', 12],
    ['1.200 €', 1200],
    ['0,99', 0.99],
    ['', 0],
    [',5', 0.5],
    ['5,', 5],
  ])
    a.equal(+(await db.query('select public.a_importe($1) x', [i])).rows[0].x, o, i);
  await db.como('authenticated', U, 'select iniciar()');
  await db.como('authenticated', U, 'select iniciar()');
  const d = async (u = U, m) =>
    (await db.como('authenticated', u, 'select datos($1) d', [m || new Date().toISOString().slice(0, 7)]))[0]
      .d;
  const t = (await d()).token;
  a.equal(t.length, 64);
  const pay = async (i, c, k = t) =>
    (await db.como('anon', '', 'select apuntar_pago($1,$2,$3) m', [k, i, c]))[0].m;
  console.log(await pay('80 €', 'MERCADONA 1234'));
  console.log(await pay('70', 'DISA'));
  console.log(await pay('12,5', 'Bar Pepe'));
  console.log(await pay('', ''));
  console.log(await pay('', 'Kiosko'));
  console.log(await pay('5', 'x', 'malo'));
  let r = await d();
  a.equal(r.gastos.length, 4);
  const b = r.gastos.find((g) => g.comercio == 'Bar Pepe');
  a(b.revisar);
  await db.como('authenticated', U, 'select cambiar($1,$2,$3,true)', [b.id, '12,50', 'Comida']);
  console.log(await pay('3', 'BAR PEPE 2'));
  await db.como('authenticated', U, 'select borrar($1)', [b.id]);
  await db.como('authenticated', U, "select anadir('9,9','Luz','',now())");
  await db.como('authenticated', U, "select poner('limite','Comida','150')");
  await db.como('authenticated', U, "select poner('cobro','3','800')");
  r = await d();
  a.equal(r.limites.Comida, 150);
  a.equal(r.cobros[2].importe, 800);
  a.equal(r.gastos.length, 5);
  const no = async (p) => a.rejects(p);
  await no(db.como('authenticated', V, 'select iniciar()'));
  const o = await d(V);
  a.equal(o.gastos.length, 0);
  a.equal(o.token, null);
  a.equal((await db.como('authenticated', V, 'delete from gastos returning 1')).length, 0);
  await no(db.como('anon', '', 'select * from gastos'));
  await no(db.como('anon', '', 'select * from llaves'));
  await no(db.como('anon', '', "select datos('2027-01')"));
  await no(db.como('anon', '', "select exportar('x')"));
  await no(db.como('authenticated', U, "select anadir('-','Luz','',now())"));
  await no(
    db.como('authenticated', V, `insert into gastos(user_id,importe,categoria) values('${U}',1,'Luz')`),
  );
  a.equal((await db.como('anon', '', 'select exportar($1) x', [t]))[0].x.gastos.length, 5);
  await db.como('authenticated', U, 'select nuevo_codigo()');
  await no(db.como('anon', '', 'select exportar($1)', [t]));
  {
    const s0 = (await d()).saldo.ahora;
    await pay('10', 'Mercadona', (await d()).token);
    a.equal(+(await d()).saldo.ahora, s0 - 10);
    await db.como('authenticated', U, "select poner('ajuste','Saldo en el banco','673,60')");
    a.equal(+(await d()).saldo.ahora, 673.6);
  }
  console.log('SQL OK');
}
