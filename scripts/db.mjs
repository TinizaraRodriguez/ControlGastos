// Ejecuta supabase/privado.sql en tu proyecto. Todo o nada: si algo falla, la base de datos se queda como estaba.
import fs from 'fs';

const raiz = new URL('../', import.meta.url);
const salir = (texto) => {
  console.error(texto);
  process.exit(1);
};

try {
  process.loadEnvFile(new URL('.env', raiz));
} catch {
  // Sin .env, se usa la variable del sistema si existe.
}
const token = process.env.SUPABASE_ACCESS_TOKEN;
if (!token) salir('Falta el token. Crea el archivo .env con esta línea:\nSUPABASE_ACCESS_TOKEN=sbp_...');

const ref = fs
  .readFileSync(new URL('config.js', raiz), 'utf8')
  .match(/https:\/\/([a-z0-9]+)\.supabase\.co/)?.[1];
if (!ref) salir('No encuentro la dirección de Supabase en config.js.');

let sql;
try {
  sql = fs.readFileSync(new URL('supabase/privado.sql', raiz), 'utf8');
} catch {
  salir('No encuentro supabase/privado.sql.');
}

const api = process.env.SUPABASE_API || 'https://api.supabase.com';
const r = await fetch(`${api}/v1/projects/${ref}/database/query`, {
  method: 'POST',
  headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' },
  body: JSON.stringify({ query: `begin;\n${sql}\ncommit;` }),
}).catch((e) => salir('No hay conexión con Supabase: ' + e.message));

if (r.ok) console.log('Base de datos actualizada.');
else {
  const texto = await r.text();
  const motivo =
    {
      401: 'El token no es válido o ha caducado.',
      403: 'El token no tiene permiso para escribir en la base de datos.',
    }[r.status] || 'Supabase ha rechazado el cambio y no se ha aplicado nada.';
  salir(`${motivo}\n${r.status}: ${texto.slice(0, 600)}`);
}
