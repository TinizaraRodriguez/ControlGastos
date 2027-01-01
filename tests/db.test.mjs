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
// Datos de ejemplo de la cuenta de prueba.
export const EJEMPLO = {
  nomina: '1500',
  saldo: '500',
  minimo: '300',
  ahorro: '0',
  traspaso: '200',
  limites: { Comida: '120', Gasolina: '60', Luz: '40', Personal: '260' },
};
export async function sembrar(db) {
  await db.como('authenticated', U, 'select configurar($1,$2)', ['', EJEMPLO]);
  await db.exec(`insert into cobros (user_id, concepto, importe, mes, dia, creado) values
    ('${U}','Alquiler',500,null,1,'-infinity'),('${U}','Suscripción',10,null,4,'-infinity'),('${U}','Seguro',600,3,null,'-infinity'),('${U}','Garaje',80,null,null,'-infinity');
  insert into pagos (user_id, cobro_id, mes, importe, fecha) select user_id, id, to_char(now(),'YYYY-MM'), importe, now() - interval '1 minute' from cobros where concepto = 'Garaje';`);
}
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
  await sembrar(db);
  await db.como('authenticated', U, 'select configurar($1,$2)', ['', { ...EJEMPLO, nomina: '9' }]); // repetir no cambia nada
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
  await no(db.como('authenticated', V, 'select configurar($1,$2)', ['', EJEMPLO]));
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
  {
    // saldo: nómina, traspaso, cobros con día y cobros marcados a mano
    const yo = (q, p) => db.como('authenticated', U, q, p);
    const saldo = async () => +(await d()).saldo.ahora;
    const mes = new Date().toISOString().slice(0, 7);
    await db.query('delete from pagos');
    await yo("select poner('ajuste','Saldo en el banco','1000')");
    await db.query('update cobros set dia = null, mes = null');
    a.equal(await saldo(), 1000);
    const ids = (await d()).cobros.map((c) => c.id);
    await yo('select marcar($1,$2,true,false)', [ids[0], mes]);
    a.equal(await saldo(), 500);
    await yo('select marcar($1,$2,false,false)', [ids[0], mes]);
    a.equal(await saldo(), 1000);
    await yo('select marcar($1,$2,true,true)', [ids[0], mes]);
    a.equal(await saldo(), 1000);
    await yo("select cobrar($1,'1.600,50')", [mes]);
    a.equal(await saldo(), 2600.5);
    await no(yo("select cobrar($1,'')", [mes]));
    // el ahorro va aparte: resta al pasarlo, suma al sacarlo y no cuenta dos veces si el saldo ya lo incluía
    const aho = (i, saca, ya) => yo('select guardar_ahorro($1,$2,$3,$4)', [mes, i, saca, ya]);
    await aho('200', false, false);
    a.equal(await saldo(), 2400.5);
    await aho('50', true, false);
    a.equal(await saldo(), 2450.5);
    await aho('100', false, true);
    a.equal(await saldo(), 2450.5);
    await no(aho('0', false, false));
    a.equal((await d()).ahorros.length, 3);
    a.equal((await db.como('authenticated', V, 'select * from ahorros')).length, 0);
    for (const x of (await d()).ahorros) await yo('select borrar_ahorro($1)', [x.id]);
    a.equal(await saldo(), 2600.5);
    await yo('select descobrar($1)', [mes]);
    a.equal(await saldo(), 1000);
    // saldo escrito el 20 de enero de hace un año: el día 31 cuenta desde enero y se ajusta a febrero
    await db.query("update ajustes set cambiado = '2026-01-20T10:00Z' where clave = 'Saldo en el banco'");
    await db.query('delete from pagos; ').catch(() => {});
    await db.query('delete from gastos');
    await yo("select guardar_cobro($1,'X','10',null,'dia','31',true)", [ids[1]]);
    await yo("select guardar_cobro($1,'X','1',null,'dia','15',true)", [ids[2]]);
    await d();
    const p = (await db.query("select cobro_id c, mes, fecha from pagos where mes < '2026-04' order by 1,2"))
      .rows;
    a.deepEqual(
      p.filter((x) => x.c === ids[1]).map((x) => x.fecha.toISOString().slice(0, 10)),
      ['2026-01-31', '2026-02-28', '2026-03-31'],
    );
    a.equal(p.filter((x) => x.c === ids[2]).length, 3);
    const total = async (c, extra = '') =>
      +(await db.query(`select count(*) n from pagos where cobro_id = ${c} ${extra}`)).rows[0].n;
    const antes = await saldo();
    // el 15 de enero es anterior al saldo: figura como pagado, pero no se resta
    a.equal(antes, 1000 - 10 * (await total(ids[1])) - ((await total(ids[2])) - 1));
    // desmarcar uno automático no vuelve a marcarse
    await yo("select marcar($1,'2026-02',false,false)", [ids[1]]);
    a.equal(await saldo(), antes + 10);
    a.equal(await saldo(), antes + 10);
    await no(yo("select guardar_cobro($1,'X','10',null,'dia','40',true)", [ids[1]]));
    // alquiler el primer día hábil, y en pausa no se marca ninguno
    await db.query('delete from pagos where cobro_id = ' + ids[0]);
    await yo("select guardar_cobro($1,'X','500',null,'habil','',true)", [ids[0]]);
    await d();
    a.deepEqual(
      (
        await db.query(`select fecha from pagos where cobro_id = ${ids[0]} and mes < '2026-06' order by mes`)
      ).rows.map((x) => x.fecha.toISOString().slice(0, 10)),
      ['2026-01-02', '2026-02-02', '2026-03-02', '2026-04-01', '2026-05-04'],
    );
    await db.query('delete from pagos where cobro_id = ' + ids[0]);
    await yo("select guardar_cobro($1,'X','500',null,'habil','',false)", [ids[0]]);
    await d();
    a.equal(await total(ids[0]), 0);
    a.ok(
      !(await db.como('anon', '', 'select exportar($1) x', [(await d()).token]))[0].x.cobros.some(
        (c) => c.id === ids[0],
      ),
    );
    // crear y borrar: el saldo no cambia al crear ni sube al borrar uno ya pagado
    await db.query('update cobros set activo = false');
    await yo("select poner('ajuste','Saldo en el banco','1000')");
    await db.query(
      "update ajustes set cambiado = now() - interval '70 days' where clave = 'Saldo en el banco'",
    );
    await db.query('delete from pagos');
    const crea = (...p) => yo('select guardar_cobro(null,$1,$2,$3,$4,$5,true)', p);
    await crea('Netflix', '15', null, 'dia', '1');
    a.equal(await saldo(), 1000);
    let n = (await d()).cobros.find((c) => c.concepto === 'Netflix');
    a.ok((await d()).pagos.some((p) => p.cobro === n.id && p.mes === mes));
    await db.query(`update cobros set creado = now() - interval '40 days' where id = ${n.id}`);
    await db.query('delete from pagos');
    const con = await saldo();
    a.ok(con < 1000);
    await yo('select borrar_cobro($1)', [n.id]);
    a.equal(await saldo(), con);
    a.ok(!(await d()).cobros.some((c) => c.id === n.id));
    await crea('Seguro hogar', '200,50', 6, '', '');
    n = (await d()).cobros.find((c) => c.concepto === 'Seguro hogar');
    a.deepEqual([n.importe, n.mes, n.dia], [200.5, 6, null]);
    await yo("select guardar_cobro($1,'Seguro casa','210',7,'dia','31',true)", [n.id]);
    n = (await d()).cobros.find((c) => c.id === n.id);
    a.deepEqual([n.concepto, n.importe, n.mes, n.dia], ['Seguro casa', 210, 7, 31]);
    for (const malo of [
      ['', '5', null, '', ''],
      ['x', '', null, '', ''],
      ['x', '5', 13, '', ''],
      ['x', '5', null, 'dia', ''],
    ])
      await no(crea(...malo));
    await no(db.como('authenticated', V, "select guardar_cobro($1,'x','1',null,'','',true)", [n.id]));
    await no(db.como('anon', '', "select cobrar('2027-01','1')"));
    a.equal((await db.como('authenticated', V, 'select * from pagos')).length, 0);
  }
  {
    // varias personas: sin invitación no se guarda nada ni se puede entrar por otro lado
    const yo = (q, p) => db.como('authenticated', U, q, p);
    const ella = (q, p) => db.como('authenticated', V, q, p);
    await no(ella("insert into gastos (importe, categoria) values (1,'Luz')"));
    await no(ella("insert into llaves (token, admin) values ('x', true)"));
    await no(ella('select * from invitaciones'));
    await no(ella('select invitar()'));
    await no(yo('update llaves set admin = false'));
    const codigo = (await yo('select invitar() c'))[0].c;
    a.match(codigo, /^[0-9A-F]{4}-[0-9A-F]{4}-[0-9A-F]{4}$/);
    await no(ella('select configurar($1,$2)', ['AAAA-BBBB-CCCC', EJEMPLO]));
    await no(ella('select configurar($1,$2)', [codigo, { ...EJEMPLO, nomina: '' }]));
    await db.query("update invitaciones set caduca = now() - interval '1 day'");
    await no(ella('select configurar($1,$2)', [codigo, EJEMPLO]));
    await db.query("update invitaciones set caduca = now() + interval '1 day'");
    const mia = JSON.stringify(await d());
    await ella('select configurar($1,$2)', [
      codigo.toLowerCase().replaceAll('-', ' '),
      { ...EJEMPLO, nomina: '1.900,50', saldo: '800', limites: { Comida: '200' } },
    ]);
    const x = await d(V);
    a.deepEqual(
      [
        x.admin,
        x.ajustes['Nómina neta'],
        x.saldo.ahora,
        x.limites.Comida,
        x.limites.Luz,
        x.cobros.length,
        x.gastos.length,
      ],
      [false, 1900.5, 800, 200, 0, 0, 0],
    );
    a.equal(JSON.stringify(await d()), mia);
    a.equal((await db.query('select count(*)::int n from invitaciones')).rows[0].n, 0);
    await no(ella('select invitar()'));
    // cada token apunta en su cuenta
    a.match(await pay('30', 'Lidl', x.token), /Te quedan 170,00 € de 200,00 €/);
    a.equal((await d(V)).gastos.length, 1);
    a.equal(JSON.stringify(await d()), mia);
    const suyo = (await d(V)).gastos[0].id;
    await yo('select borrar($1)', [suyo]);
    a.equal((await d(V)).gastos.length, 1);
    await ella('select nuevo_codigo()');
    a.notEqual((await d(V)).token, x.token);
    a.equal(JSON.stringify(await d()), mia);
  }
  console.log('SQL OK');
}
