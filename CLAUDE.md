# Control de gastos

Web app (PWA) en español para el móvil. Muestra cuánto queda de cada presupuesto mensual y apunta los pagos de Apple Pay.

## Piezas
- `index.html`, `app.css`, `app.js`: interfaz. JavaScript sin framework ni compilación. `pinta()` redibuja la vista `V` con los datos `D`.
- `api.js`: llamadas a Supabase y cálculo de la previsión del año (`prevision`). `codigoHoja` genera el Apps Script que copia los datos a Google Sheets cada 5 minutos.
- `config.js`: URL y clave pública de Supabase. Nunca poner aquí `sb_secret_` ni `service_role`.
- `supabase.js`: copia de `@supabase/supabase-js` (dist/umd). No editar.
- `sw.js`: caché de la app. Primero la red y, si falla, la copia guardada.
- `supabase/esquema.sql`: tablas, seguridad por filas y funciones. Se puede ejecutar varias veces.
- `supabase/privado.sql`: lo mismo con las cifras reales. Está en `.gitignore`: el repositorio es público.

## Acceso
- `entrar(modo)` pinta las pantallas `entrar`, `registro`, `olvido` y `nueva` (contraseña nueva tras el enlace del correo).
- En Supabase, Authentication > URL Configuration tiene que incluir la dirección publicada y `http://127.0.0.1:8200/`.
- `permitido()` decide quién usa la app. `privado.sql` la limita a un correo. Solo se admite un usuario.
- En local, `npm run dev` escribe en la terminal el enlace de recuperación en vez de enviarlo.

## Cómo entra un pago
Atajos del iPhone (automatización Transacción) hace POST a `/rest/v1/rpc/apuntar_pago` con la cabecera `apikey` y `{token, importe, comercio}`. La función elige la categoría con la tabla `reglas` y devuelve el texto de la notificación. Solo salta al pagar en persona; lo comprado por internet se añade a mano.

## Reglas del presupuesto
- Categorías: Comida, Gasolina, Luz y Personal (una sola para todo lo personal, no dividirla). "No contar" no resta.
- Todo se cobra en la cuenta de la nómina. La otra cuenta es solo para ahorrar.
- Los gastos de un mes se pagan con la nómina cobrada a finales del mes anterior.
- La cuenta de la nómina no debe bajar del mínimo antes de cobrar.

- Portada: el menor entre lo que queda del presupuesto y el saldo del banco menos el mínimo. El saldo parte de lo que escribe la usuaria (`ajustes`, con su fecha en `cambiado`) y solo cuenta lo posterior: resta `gastos` y `pagos`, suma `nominas` menos su traspaso. Lo pendiente de pagar este mes también se reserva.
- Un cobro puede tener `dia`, `cuando` = 'habil' (primer día hábil) o 'semana' (primera semana, se marca a mano). Con `activo = false` está en pausa y no cuenta en nada. `primerHabil` (JS) y `primer_habil` (SQL) deben dar lo mismo.
- Borrar un cobro lo marca `borrado` y conserva sus `pagos`: si se eliminaran, subiría el saldo. Los nuevos solo se marcan solos a partir de `creado`.
- Los cobros con día o 'habil' se marcan solos en `datos()` al llegar la fecha; desmarcar deja la fila con `pagado = false` para que no se vuelva a marcar.
- Cada bloque con importes tiene su ojo (`ZONAS`). Todo importe se pinta con `privado(n, zona)` y se edita con `campoImporte(texto, n, zona)`, para que nada se vea si el bloque está oculto.

## Comandos
- `npm run dev`: app en http://127.0.0.1:8200 con una base de prueba en memoria (demo@demo.es / prueba123).
- `npm run dev:real`: igual, pero contra el Supabase de verdad.
- `npm test`: base de datos, permisos y previsión.
- `npm run db`: ejecuta `supabase/privado.sql` en Supabase. Necesita `SUPABASE_ACCESS_TOKEN` en `.env`, que nunca se sube.
- `npm run publicar`: tests, base de datos y `git push`, en ese orden. Antes hay que hacer el commit.

## Al cambiar cosas
- Un cambio en la base de datos va en `esquema.sql` y en `privado.sql`, y se aplica con `npm run db`. El script se ejecuta entero cada vez, así que todo tiene que poder repetirse.
- Toda tabla nueva lleva `user_id`, RLS y permisos explícitos para `authenticated`; nada para `anon`.
- Los textos que vienen de fuera (comercios) se pintan como texto, nunca con `innerHTML`.
- Para publicar basta con `git push` a `main`: GitHub Pages sirve la raíz.
