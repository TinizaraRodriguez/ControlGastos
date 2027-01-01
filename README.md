# Control de gastos

Web app para el móvil que muestra cuánto queda de cada presupuesto del mes y apunta sola los pagos hechos con Apple Pay.

**App:** https://tinizararodriguez.github.io/ControlGastos/ (solo con invitación)

## Capturas

| Inicio | Una categoría | Cobros fijos |
| --- | --- | --- |
| ![Inicio: lo que queda este mes, próximos cobros y una tarjeta por presupuesto](capturas/inicio.png) | ![Comida: barra de lo gastado e historial de pagos](capturas/categoria.png) | ![Fijos: cobros del mes marcados como pagados y traspaso a ahorro oculto](capturas/fijos.png) |

Los datos son de ejemplo.

## Qué hace

- **Presupuestos:** una tarjeta por categoría (Comida, Gasolina, Luz y Personal) con lo gastado, lo que queda y su historial.
- **Apple Pay:** al pagar en una tienda, el iPhone envía el importe y el comercio. La app elige la categoría y responde con una notificación: «80,00 € en Comida. Te quedan 40,00 € de 120,00 €».
- **Saldo del banco:** se escribe a mano y la app le aplica los gastos, los cobros fijos, la nómina y el traspaso a ahorro que se apunten después.
- **Lo que se puede gastar:** nunca pasa de lo que permite la cuenta, contando el mínimo que hay que dejar y los cobros pendientes del mes.
- **Ahorro:** cada traspaso a la cuenta de ahorro se apunta aparte de la nómina, con su historial y la comparación con lo previsto.
- **Movimientos:** gastos, nóminas, cobros fijos y traspasos en una sola lista.
- **Previsión:** con cuánto se acaba el mes si se cobra lo que falta y se gasta todo el presupuesto, y cuál es el mes más justo de los que quedan.
- **Cobros fijos:** se pueden añadir, cambiar, pausar y borrar. Los que tienen fecha se restan solos al llegar el día, y la portada avisa antes.
- **Varias personas:** cada una tiene su cuenta, su presupuesto y sus gastos, y escribe sus cifras en la app la primera vez que entra.
- **Privacidad:** cada bloque con importes tiene un ojo para ocultarlo, y se recuerda en cada dispositivo.
- **Google Sheets:** una hoja copia los datos de quien administra la app cada 5 minutos.

## Cómo funciona

```mermaid
flowchart LR
  A[Pago con Apple Pay] --> B[Atajos del iPhone]
  B -->|apuntar_pago + token| C[(Supabase)]
  D[Web app en GitHub Pages] <-->|correo y contraseña| C
  C -->|exportar + token, cada 5 min| E[Google Sheets]
```

La web es HTML, CSS y JavaScript sin framework ni compilación. Los datos y las reglas están en Supabase (Postgres).

| Archivo | Para qué sirve |
| --- | --- |
| `index.html`, `app.css`, `app.js` | Interfaz |
| `api.js` | Llamadas a Supabase, previsión del año y próximos cobros |
| `config.js` | URL y clave pública de Supabase |
| `sw.js`, `manifest.webmanifest`, `icono-*.png` | Instalación en el móvil y copia sin conexión de la app |
| `supabase.js` | Copia de `@supabase/supabase-js`. No se edita |
| `supabase/esquema.sql` | Tablas, permisos y funciones. Es el mismo para todos y no lleva cifras de nadie |
| `scripts/db.mjs` | Aplica `esquema.sql` en Supabase |
| `tests/` | Pruebas y servidor local |

## Desarrollo

Hace falta Node 20.12 o superior.

```bash
npm install
npm run dev
```

Abre http://127.0.0.1:8200 y entra con `demo@demo.es` / `prueba123`. Es una base de datos en memoria: se borra al cerrar.

| Comando | Qué hace |
| --- | --- |
| `npm run dev` | App local con datos de prueba |
| `npm run dev:real` | App local contra el Supabase real. Los cambios se guardan de verdad |
| `npm test` | Prueba la base de datos, los permisos y los cálculos |
| `npm run format` | Da formato al código |
| `npm run db` | Aplica `supabase/esquema.sql` en Supabase |
| `npm run publicar` | Pruebas, base de datos y `git push`, en ese orden |

## Publicar un cambio

```bash
git add .
git commit -m "Qué ha cambiado"
npm run publicar
```

GitHub Pages publica la rama `main` en un par de minutos. Después hay que cerrar y volver a abrir la app en el móvil.

`npm run db` y `npm run publicar` necesitan un archivo `.env` en la raíz, con un token de Supabase limitado a este proyecto y con permiso de escritura en la base de datos:

```text
SUPABASE_ACCESS_TOKEN=sbp_...
```

Los cambios de la base de datos van en `esquema.sql`. Se ejecuta entero cada vez, así que todo tiene que poder repetirse sin perder datos.

## Añadir a otra persona

1. En Supabase, el registro de usuarios nuevos tiene que estar activado.
2. En la app, **Fijos > Invitar a otra persona** da un código. Sirve para una sola cuenta y caduca a los 7 días.
3. La otra persona abre la dirección, pulsa **Crear cuenta**, pone el código y escribe sus cifras.

Quien se registre sin código no puede guardar ni ver nada.

## Instalarlo desde cero

1. **Supabase:** crea un proyecto. Ejecuta `supabase/esquema.sql` en el SQL Editor.
2. **Tu usuario:** créalo en Authentication > Users con **Auto Confirm User** y entra en la app cuanto antes. La primera cuenta que se configura es la que administra e invita; hasta entonces, deja desactivado el registro de usuarios nuevos.
3. **Direcciones:** en Authentication > URL Configuration, añade la dirección publicada y `http://127.0.0.1:8200/`.
4. **Conexión:** pon la URL y la clave pública en `config.js`, y cambia también la URL en la etiqueta `Content-Security-Policy` de `index.html`. Si no coinciden, el navegador bloquea la conexión.
5. **GitHub Pages:** en Settings > Pages, publica la rama `main` desde `/ (root)`.
6. **Móvil:** abre la dirección en Safari y pulsa Compartir > Añadir a pantalla de inicio.

Los pasos para Apple Pay y para la hoja, con los datos listos para copiar, están dentro de la app en **Fijos > Conectar iPhone y hoja**. El código de sincronización necesita la hoja creada antes con su propio script (`Código.gs`), que no está en este repositorio.

## Conectar Apple Pay

En Atajos, crea una automatización de **Cartera** o **Wallet** (**Transacción** en iOS 17 y 18) que se ejecute inmediatamente, con dos acciones:

1. **Obtener contenido de URL:** `POST` a `/rest/v1/rpc/apuntar_pago`, con la cabecera `apikey` y un cuerpo JSON con `token`, `importe` y `comercio`.
2. **Mostrar notificación** con el resultado.

Al pulsar el botón de reproducir no llega ningún importe: solo sirve para comprobar la conexión.

## Seguridad

- El repositorio es público. Nunca se suben `.env`, el token de la app ni una clave `sb_secret_` o `service_role`.
- La clave de `config.js` es pública por diseño. Los datos los protegen la contraseña y la seguridad por filas de Postgres.
- El token de Atajos y de la hoja permite apuntar pagos y leer todos los datos. Si se filtra, se cambia en **Fijos > Conectar iPhone y hoja > Crear un código nuevo**, y hay que volver a pegarlo en los dos sitios.
- En la app nadie ve los datos de otra persona, pero quien administra el proyecto de Supabase puede consultarlos en su panel.
- El ojo solo tapa los importes en pantalla. No sustituye al bloqueo del móvil.

## Límites conocidos

- Los pagos por internet y los hechos sin cobertura no se apuntan solos.
- No se conecta con el banco: conviene comparar el saldo una vez a la semana.
- No se pueden apuntar devoluciones.
- El resumen de la hoja de Google está fijado a 2027 (`ANIO` en su script).
- Lo que se escriba a mano en la pestaña Gastos de la hoja se pierde en la siguiente sincronización.
