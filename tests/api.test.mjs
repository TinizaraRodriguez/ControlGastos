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
  ajustes: {
    'Nómina neta': 1500,
    'Saldo inicial cuenta nómina': 500,
    'Saldo inicial cuenta ahorro': 100,
    'Mínimo en cuenta nómina': 300,
  },
  mensual: [],
};
let p = API.prevision(base, '2027-01-10');
a.equal(p.ahorro, 2500);
a.equal(p.bajo, 900);
a.equal(p.mesBajo, 1);
// un mes pasado cuenta lo gastado de verdad; el actual, al menos el presupuesto
base.mensual = [{ mes: '2027-01', categoria: 'Comida', importe: 40 }];
a.equal(API.prevision(base, '2027-01-10').bajo, 900);
a.equal(API.prevision(base, '2027-02-01').bajo, 1260);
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
