import http from 'http';
import fs from 'fs';
import path from 'path';
import { nueva, U } from './db.test.mjs';
const real = process.argv.includes('--real');
const db = real ? null : await nueva();
let contrasena = 'prueba123';
const jwt = () =>
  [
    '{"alg":"HS256"}',
    JSON.stringify({ sub: U, role: 'authenticated', exp: (Date.now() / 1e3 + 3600) | 0 }),
    'x',
  ]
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
        if (p.password !== contrasena) {
          r.statusCode = 400;
          return r.end('{"code":400,"error_code":"invalid_credentials","msg":"Invalid login credentials"}');
        }
        return r.end(
          JSON.stringify({
            access_token: jwt(),
            token_type: 'bearer',
            expires_in: 3600,
            refresh_token: 'r',
            user: { id: U, aud: 'authenticated', email: p.email },
          }),
        );
      }
      if (!real && u.pathname === '/auth/v1/signup') {
        const p = JSON.parse(b);
        const nuevo = p.email !== 'demo@demo.es';
        if (nuevo) contrasena = p.password;
        return r.end(
          JSON.stringify({
            id: U,
            aud: 'authenticated',
            email: p.email,
            identities: nuevo ? [{ id: U }] : [],
          }),
        );
      }
      if (!real && u.pathname === '/auth/v1/user') {
        if (q.method === 'PUT') contrasena = JSON.parse(b).password;
        return r.end(JSON.stringify({ id: U, aud: 'authenticated', email: 'demo@demo.es' }));
      }
      if (!real && u.pathname === '/auth/v1/recover')
        console.log(
          `Enlace para cambiar la contraseña: http://127.0.0.1:8200/#access_token=${jwt()}&refresh_token=r&expires_in=3600&token_type=bearer&type=recovery`,
        );
      if (u.pathname.startsWith('/auth/')) return r.end('{}');
      if (u.pathname.startsWith('/rest/v1/rpc/')) {
        const f = u.pathname.split('/').pop(),
          a = JSON.parse(b || '{}'),
          k = Object.keys(a),
          au = (q.headers.authorization || '').split('.').length === 3;
        try {
          const x = await db.como(
            au ? 'authenticated' : 'anon',
            au ? U : '',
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
