import http from 'http';
import fs from 'fs';
import path from 'path';
import { nueva, sembrar, U } from './db.test.mjs';
const real = process.argv.includes('--real');
const db = real ? null : await nueva();
if (db) await sembrar(db);
const cuentas = { 'demo@demo.es': { id: U, clave: 'prueba123' } };
const quien = (q) => {
  const [, cuerpo, firma] = (q.headers.authorization || '').split('.');
  return firma && JSON.parse(Buffer.from(cuerpo, 'base64url')).sub;
};
const sesion = (email) => ({
  access_token: jwt(cuentas[email].id),
  token_type: 'bearer',
  expires_in: 3600,
  refresh_token: 'r',
  user: { id: cuentas[email].id, aud: 'authenticated', email },
});
const jwt = (sub) =>
  ['{"alg":"HS256"}', JSON.stringify({ sub, role: 'authenticated', exp: (Date.now() / 1e3 + 3600) | 0 }), 'x']
    .map((x) => Buffer.from(x).toString('base64url'))
    .join('.');
const T = {
  js: 'text/javascript',
  css: 'text/css',
  html: 'text/html; charset=utf-8',
  png: 'image/png',
  webmanifest: 'application/manifest+json',
};
http
  .createServer((q, r) => {
    let b = '';
    q.on('data', (d) => (b += d)).on('end', async () => {
      const u = new URL(q.url, 'http://x');
      r.setHeader('content-type', 'application/json');
      if (!real && u.pathname.startsWith('/auth/v1/token')) {
        const p = JSON.parse(b);
        if (cuentas[p.email]?.clave !== p.password) {
          r.statusCode = 400;
          return r.end('{"code":400,"error_code":"invalid_credentials","msg":"Invalid login credentials"}');
        }
        return r.end(JSON.stringify(sesion(p.email)));
      }
      if (!real && u.pathname === '/auth/v1/signup') {
        const p = JSON.parse(b);
        if (cuentas[p.email]) {
          r.statusCode = 422;
          return r.end('{"code":422,"error_code":"user_already_exists","msg":"User already registered"}');
        }
        cuentas[p.email] = { id: crypto.randomUUID(), clave: p.password };
        await db.query('insert into auth.users values ($1,$2,now())', [cuentas[p.email].id, p.email]);
        return r.end(JSON.stringify(sesion(p.email)));
      }
      if (!real && u.pathname === '/auth/v1/user') {
        const [email, c] = Object.entries(cuentas).find(([, c]) => c.id === quien(q));
        if (q.method === 'PUT') c.clave = JSON.parse(b).password;
        return r.end(JSON.stringify({ id: c.id, aud: 'authenticated', email }));
      }
      if (!real && u.pathname === '/auth/v1/recover')
        console.log(
          `Enlace para cambiar la contraseña: http://127.0.0.1:8200/#access_token=${jwt(cuentas[JSON.parse(b).email]?.id)}&refresh_token=r&expires_in=3600&token_type=bearer&type=recovery`,
        );
      if (u.pathname.startsWith('/auth/')) return r.end('{}');
      if (u.pathname.startsWith('/rest/v1/rpc/')) {
        const f = u.pathname.split('/').pop(),
          a = JSON.parse(b || '{}'),
          k = Object.keys(a),
          uid = quien(q);
        try {
          const x = await db.como(
            uid ? 'authenticated' : 'anon',
            uid || '',
            `select public.${f}(${k.map((n, i) => n + '=>$' + (i + 1)).join(',')}) x`,
            k.map((n) => a[n]),
          );
          return r.end(JSON.stringify(x[0]?.x ?? null));
        } catch (e) {
          r.statusCode = 400;
          return r.end(JSON.stringify({ message: e.message, code: e.code }));
        }
      }
      const p = u.pathname === '/' ? '/index.html' : u.pathname;
      if (p === '/config.js' && !real) {
        r.setHeader('content-type', T.js);
        return r.end("window.CONFIG={url:'http://127.0.0.1:8200',clave:'sb_publishable_prueba'}");
      }
      try {
        const d = fs.readFileSync(new URL('..' + path.posix.normalize(p), import.meta.url));
        r.setHeader('content-type', T[p.split('.').pop()] || 'text/plain');
        r.setHeader('cache-control', 'no-store');
        r.end(d);
      } catch {
        r.statusCode = 404;
        r.end();
      }
    });
  })
  .listen(8200, '127.0.0.1', () =>
    console.log(
      'http://127.0.0.1:8200 ' +
        (real ? '(tu Supabase de verdad)' : '(base de prueba: demo@demo.es / prueba123)'),
    ),
  );
