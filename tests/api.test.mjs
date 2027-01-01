// Comprueba la previsión del año con el código real de la app.
import fs from 'fs';
import vm from 'vm';
import a from 'assert';
globalThis.window = { CONFIG: {} };
const API = vm.runInThisContext(fs.readFileSync(new URL('../api.js', import.meta.url), 'utf8') + ';API');
const base = {
  limites: { Comida: 100, Gasolina: 50, Luz: 50, Personal: 200 },
  cobros: [
    { importe: 500, mes: null },
    { importe: 600, mes: 3 },
  ],
  traspasos: Object.fromEntries([...Array(12)].map((_, i) => [i + 1, 200])),
  ajustes: { 'Nómina neta': 1500, 'Saldo inicial cuenta ahorro': 100, 'Mínimo en cuenta nómina': 300 },
  saldo: { ahora: 2000 },
  nominas: {},
  ahorros: [{ mes: '2026-12', importe: 200 }],
  mensual: [],
};
// 2000 en el banco, 500 por cobrar y 400 por gastar
let p = API.prevision(base, '2027-01-10', 500);
a.deepEqual(p.mes, {
  ahora: 2000,
  porPagar: 500,
  porGastar: 400,
  fin: 1100,
  tope: 1500,
  porAhorrar: 0,
  demas: 0,
  cobrada: false,
});
// 100 al empezar + 200 de diciembre; quedan 11 traspasos, de enero a noviembre
a.deepEqual([p.anio, p.ahorrado, p.ahorro, p.meses.length], [2027, 300, 2500, 11]);
a.deepEqual([p.meses[0].m, p.meses[0].cuenta, p.meses[0].ahorro], [2, 1500, 500]);
a.deepEqual([p.justo.m, p.justo.cuenta], [3, 1300]);
// gastar 40 dentro del presupuesto no cambia el final de mes; pasarse 30 en una categoría lo baja 30
base.mensual = [{ mes: '2027-01', categoria: 'Comida', importe: 40 }];
base.saldo.ahora = 1960;
a.equal(API.prevision(base, '2027-01-11', 500).mes.fin, 1100);
base.mensual[0].importe = 130;
base.saldo.ahora = 1870;
p = API.prevision(base, '2027-01-12', 500).mes;
a.deepEqual([p.fin, p.porGastar, p.demas], [1070, 300, 30]);
// acabar enero gastando 260 menos deja 260 más; con la nómina apuntada, el mínimo del año no se confunde
base.mensual = [{ mes: '2027-01', categoria: 'Comida', importe: 140 }];
base.saldo.ahora = 1360;
base.cobros[1].importe = 1900;
p = API.prevision(base, '2027-02-01', 0);
a.equal(p.mes.fin, 960);
a.deepEqual([p.justo.cuenta, p.justo.m], [-540, 3]);
base.nominas = { '2027-02': { importe: 1600 } };
base.ahorros = [
  { mes: '2026-12', importe: 200 },
  { mes: '2027-01', importe: 200 },
  { mes: '2027-02', importe: 150 },
];
base.saldo.ahora = 2810;
p = API.prevision(base, '2027-02-27', 0);
a.ok(p.mes.cobrada);
a.deepEqual([p.justo.cuenta, p.justo.m, p.ahorrado, p.ahorro], [-390, 3, 650, 2450]);
// nómina cobrada sin traspaso: se reserva lo previsto y, al apuntarlo, no cambia el final de mes
base.ahorros = [{ mes: '2026-12', importe: 200 }];
p = API.prevision(base, '2027-02-27', 0);
a.deepEqual([p.mes.porAhorrar, p.ciclo.mes, p.ahorrado, p.ahorro], [200, '2027-02', 300, 2300]);
const finAntes = p.mes.fin;
base.ahorros.push({ mes: '2027-02', importe: 200 });
base.saldo.ahora -= 200;
p = API.prevision(base, '2027-02-27', 0);
a.deepEqual([p.mes.porAhorrar, p.mes.fin === finAntes, p.ahorrado, p.ahorro], [0, true, 500, 2300]);
// los meses pasados ya no cuentan
a.equal(API.prevision(base, '2027-04-02', 0).justo.m, 5);
p = API.prevision(base, '2027-12-02', 0);
a.deepEqual([p.justo, p.meses.length, p.ahorrado === p.ahorro], [null, 0, true]);
a.equal(API.prevision(base, '2028-01-02', 0).anio, 2028);
const cs = [
  { id: 1, concepto: 'Google One', importe: 99, mes: 1, dia: 5 },
  { id: 2, concepto: 'Alquiler', importe: 450, mes: null, dia: 1 },
  { id: 3, concepto: 'iCloud', importe: 1, mes: null, dia: 1 },
  { id: 4, concepto: 'Seguro', importe: 845, mes: 3, dia: null },
];
const ver = (hoy, pag = []) =>
  API.proximos(cs, new Set(pag), hoy)
    .map((x) => x.concepto + x.faltan)
    .join();
a.equal(ver('2026-12-27'), 'Alquiler5,Google One9');
a.equal(ver('2027-01-05', ['2|2027-01']), 'Google One0');
a.equal(ver('2027-02-10'), 'Seguro19');
a.equal(ver('2027-03-20', ['4|2027-03']), 'Alquiler12');
cs[1] = { ...cs[1], dia: null, cuando: 'habil' };
cs.push({ id: 5, concepto: 'Garaje', importe: 85, mes: null, dia: null, cuando: 'semana' });
cs.push({ id: 6, concepto: 'Gimnasio', importe: 45, mes: null, dia: 2, activo: false });
a.equal(ver('2026-12-27', ['5|2026-12']), 'Garaje5,Alquiler8,Google One9');
a.equal(ver('2027-01-06', ['1|2027-01', '2|2027-01']), 'Garaje0');
a.equal(ver('2027-04-25', ['5|2027-04', '4|2027-03']), 'Garaje6,Alquiler8');
console.log('API OK');
