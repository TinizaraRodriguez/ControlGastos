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
console.log('API OK');
