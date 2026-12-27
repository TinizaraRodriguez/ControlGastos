var D,
  V = 'inicio',
  ANT = {},
  $ = function (i) {
    return document.getElementById(i);
  };
var ICO = {
  Comida: 'M5 4h1.6l1.9 10.2h9L19.5 7H7.3M9.5 19h.01M16.5 19h.01',
  Gasolina:
    'M5 20V5a1 1 0 0 1 1-1h7a1 1 0 0 1 1 1v15M4 20h11M7.5 7.5h4v3h-4zM14 11h2a1 1 0 0 1 1 1v4.5a1.5 1.5 0 0 0 3 0V9l-3-3',
  Luz: 'M13 3 5.5 13.5H11L10 21l8-11h-5.5z',
  Personal: 'M12 4a4 4 0 1 0 0 8 4 4 0 0 0 0-8zM5 20c.6-3.6 3.4-5.5 7-5.5s6.4 1.9 7 5.5',
  'No contar': 'M12 4a8 8 0 1 0 0 16 8 8 0 0 0 0-16zM6.5 6.5l11 11',
  inicio: 'M4 11.5 12 5l8 6.5M6.5 10v9h11v-9',
  mov: 'M8 7h12M8 12h12M8 17h12M4 7h.01M4 12h.01M4 17h.01',
  mas: 'M12 5v14M5 12h14',
  fijos: 'M5 6h14v14H5zM5 10h14M9 4v4M15 4v4',
  izq: 'M15 5l-7 7 7 7',
  der: 'M9 5l7 7-7 7',
};
function ic(n) {
  var s = document.createElementNS('http://www.w3.org/2000/svg', 'svg'),
    p = document.createElementNS(s.namespaceURI, 'path');
  s.setAttribute('viewBox', '0 0 24 24');
  s.setAttribute('aria-hidden', 'true');
  p.setAttribute('d', ICO[n]);
  if (n === 'mov') s.style.strokeWidth = 2.4;
  s.appendChild(p);
  return s;
}
function e(t, c) {
  var n = document.createElement(t);
  if (c) n.className = c;
  for (var i = 2; i < arguments.length; i++) {
    var x = arguments[i];
    if (x != null) n.append(x);
  }
  return n;
}
function eu(n) {
  n = Math.round(n * 100) / 100;
  return new Intl.NumberFormat('es-ES', {
    style: 'currency',
    currency: 'EUR',
    useGrouping: 'always',
    minimumFractionDigits: n % 1 ? 2 : 0,
    maximumFractionDigits: 2,
  }).format(n);
}
function col(c) {
  var i = D.categorias.indexOf(c);
  return 'var(--c' + (i < 0 || i > 3 ? 7 : i) + ')';
}
function bot(c, f) {
  var b = e('button', c);
  b.type = 'button';
  b.onclick = f;
  for (var i = 2; i < arguments.length; i++) b.append(arguments[i]);
  return b;
}
function pide(f, a, ok, mal) {
  $('ca').hidden = false;
  $('av').textContent = '';
  API[f].apply(null, a).then(
    function (d) {
      $('ca').hidden = true;
      D = d;
      if (ok) ok();
      pinta();
    },
    function (x) {
      $('ca').hidden = true;
      if (x && x.fuera) return entrar();
      var m = ((x && x.message) || '').replace(/\.$/, '');
      if (!m || /fetch|network|load failed/i.test(m)) m = 'No hay conexión';
      m += '.';
      mal ? mal(m) : ($('av').textContent = m + ' Inténtalo otra vez.');
    },
  );
}
function mes(n) {
  var p = D.mes.split('-');
  pide('datos', [new Date(Date.UTC(+p[0], +p[1] - 1 + n, 1)).toISOString().slice(0, 7)]);
}
function ir(v) {
  V = v;
  pinta();
  scrollTo(0, 0);
  var h = $('vi').querySelector('h1');
  if (h) {
    h.tabIndex = -1;
    h.focus({ preventScroll: true });
  }
}
function barra(id, r) {
  var i = e('i');
  i.style.width = (ANT[id] || 0) + '%';
  var w = Math.min(100, Math.max(0, r * 100));
  requestAnimationFrame(function () {
    requestAnimationFrame(function () {
      i.style.width = w + '%';
    });
  });
  ANT[id] = w;
  return e('div', 'bar', i);
}
function raz(g) {
  return g.limite ? g.gastado / g.limite : g.gastado ? 2 : 0;
}
function est(g) {
  var r = raz(g);
  return r > 1 ? 'x' : r >= 0.8 ? 'c' : '';
}
function cabMes() {
  var p = D.mes.split('-').map(Number),
    t = new Date(p[0], p[1] - 1, 1).toLocaleDateString('es-ES', { month: 'long', year: 'numeric' }),
    a = bot(
      'ic',
      function () {
        mes(-1);
      },
      ic('izq'),
    ),
    b = bot(
      'ic',
      function () {
        mes(1);
      },
      ic('der'),
    );
  a.setAttribute('aria-label', 'Mes anterior');
  b.setAttribute('aria-label', 'Mes siguiente');
  return e('div', 'cab', a, e('h1', '', t[0].toUpperCase() + t.slice(1)), b);
}
function mov(g, sin) {
  var l = e(
    'span',
    's',
    (sin ? '' : g.categoria) + (g.hora ? (sin ? '' : ' · ') + g.hora : sin ? 'Apuntado a mano' : ''),
  );
  if (g.revisar) l.append(e('span', 'rv', ' · Revisar'));
  var i = e('span', 'gl', ic(g.categoria));
  i.style.setProperty('--k', col(g.categoria));
  return bot(
    'mv',
    function () {
      fMov(g);
    },
    i,
    e('span', 'm', e('b', '', g.comercio), l),
    e('b', 'n', eu(g.importe)),
  );
}
function hist(l, sin, max) {
  var c = e('div');
  if (!l.length) {
    c.append(e('div', 'li', e('p', 'vac', 'Todavía no hay movimientos este mes.')));
    return c;
  }
  var d = '',
    b;
  l.slice(0, max || 9999).forEach(function (g) {
    if (g.fecha !== d) {
      d = g.fecha;
      var p = d.split('-'),
        t =
          d === D.hoy
            ? 'Hoy'
            : new Date(p[0], p[1] - 1, p[2]).toLocaleDateString('es-ES', {
                weekday: 'long',
                day: 'numeric',
                month: 'long',
              });
      c.append(e('p', 'dia', t[0].toUpperCase() + t.slice(1)));
      b = e('div', 'li');
      c.append(b);
    }
    b.append(mov(g, sin));
  });
  return c;
}
// Cifra grande: lo que queda del presupuesto, sin pasar nunca de lo que permite la cuenta del banco.
function portada() {
  const suma = (k) => D.grupos.reduce((t, g) => t + g[k], 0);
  const limite = suma('limite');
  const presupuesto = suma('queda');
  const actual = D.hoy.slice(0, 7) === D.mes;
  const minimo = D.prev.minimo;
  const enBanco = actual && D.saldo ? D.saldo.ahora - minimo : Infinity;
  const manda = enBanco < presupuesto;
  const cifra = Math.min(enBanco, presupuesto);
  const [anio, mes] = D.mes.split('-');
  const dias = new Date(anio, mes, 0).getDate() - D.hoy.slice(8) + 1;
  const alDia =
    actual && cifra > 0 && dias > 1 ? ' Son ' + eu(cifra / dias) + ' al día hasta fin de mes.' : '';

  let titulo = actual ? 'Te queda este mes' : D.mes > D.hoy ? 'Tendrás para gastar' : 'Te sobró';
  let texto = 'Llevas ' + eu(suma('gastado')) + ' de ' + eu(limite) + '.' + alDia;
  if (manda) {
    titulo = cifra < 0 ? 'Te falta para tu mínimo' : 'Puedes gastar hasta cobrar';
    texto = 'Tienes ' + eu(D.saldo.ahora) + ' en el banco y hay que dejar ' + eu(minimo) + '.' + alDia;
  } else if (cifra < 0) titulo = 'Te has pasado';

  const caja = e(
    'div',
    'hero ' + (cifra < 0 ? 'x' : ''),
    e('span', 's', titulo),
    e('b', 'n q', eu(Math.abs(cifra))),
    e('p', 's', texto),
  );
  caja.querySelector('b').style.fontSize = '52px';
  return caja;
}
function banco() {
  const [, mes, dia] = D.saldo.desde.split('-');
  return bot(
    'banco',
    () =>
      fPon(
        'Saldo en el banco',
        D.saldo.ahora,
        'ajuste',
        'Saldo en el banco',
        '¿Cuánto tienes ahora en la cuenta de la nómina?',
      ),
    e(
      'span',
      'm',
      e('b', '', 'En el banco'),
      e('span', 's', 'Saldo del ' + dia + '/' + mes + ' menos lo apuntado. Toca para ponerlo al día.'),
    ),
    e('b', 'n', eu(D.saldo.ahora)),
  );
}
function pinta() {
  if (!D) return;
  document.querySelector('nav').hidden = false;
  var v = $('vi');
  v.textContent = '';
  if (V === 'inicio') {
    const tapa = e('div', 'tapa', cabMes());
    v.append(tapa);
    tapa.append(portada());
    if (D.saldo && D.hoy.slice(0, 7) === D.mes) v.append(banco());
    var r = e('div', 'rej');
    D.grupos.forEach(function (g) {
      var t = bot(
        'tj ' + est(g),
        function () {
          ir(g.nombre);
        },
        e('span', 'no', ic(g.nombre), g.nombre),
        e(
          'span',
          '',
          e('span', 'q n', eu(Math.abs(g.queda))),
          e('span', 'st', (g.queda < 0 ? 'de más sobre ' : 'te quedan de ') + eu(g.limite)),
        ),
        barra(g.nombre, raz(g)),
      );
      t.style.setProperty('--k', col(g.nombre));
      r.append(t);
    });
    v.append(r);
    v.append(e('h2', '', 'Últimos movimientos'), hist(D.gastos, false, 5));
  } else if (V === 'mov') {
    v.append(cabMes());
    v.append(hist(D.gastos));
  } else if (V === 'fijos') {
    v.append(cabMes());
    var b = e('div', 'li'),
      t = 0;
    D.cobros.forEach(function (c) {
      t += c.importe;
      b.append(
        edi(
          c.concepto,
          (c.anual ? 'Una vez al año' : 'Cada mes') + (c.dia ? ', el día ' + c.dia : ''),
          c.importe,
          'cobro',
          c.id,
        ),
      );
    });
    v.append(
      e('p', 'dia', 'Se cobra solo este mes: ' + eu(t)),
      b,
      e('h2', '', 'Cuando cobres la nómina'),
      e(
        'div',
        'big',
        e('span', 's', 'Pasa a la cuenta de ahorro'),
        e('span', 'q n', eu(D.traspaso)),
        e('p', 's', 'El resto se queda en la cuenta de la nómina, donde se cobra todo.'),
        e(
          'div',
          'dos',
          bot(
            'bt',
            function () {
              fPon('Traspaso con la nómina de este mes', D.traspaso, 'traspaso', +D.mes.slice(5));
            },
            'Cambiar',
          ),
        ),
      ),
    );
    var P = D.prev,
      bm = new Date(2000, P.mesBajo - 1, 1).toLocaleDateString('es-ES', { month: 'long' });
    v.append(
      e('h2', '', 'Cómo va el año ' + P.anio),
      e(
        'div',
        'li',
        e(
          'div',
          'mv',
          e('span', 'm', e('b', '', 'Ahorro en diciembre'), e('span', 's', 'Si sigues el plan')),
          e('b', 'n', eu(P.ahorro)),
        ),
        e(
          'div',
          'mv' + (P.bajo < P.minimo ? ' x' : ''),
          e(
            'span',
            'm',
            e('b', '', 'Mes más justo: ' + bm),
            e(
              'span',
              'st',
              (P.bajo < P.minimo ? 'Por debajo de tu mínimo de ' : 'Por encima de tu mínimo de ') +
                eu(P.minimo),
            ),
          ),
          e('b', 'n', eu(P.bajo)),
        ),
      ),
    );
    var z = e('div', 'li');
    Object.keys(D.ajustes)
      .filter((k) => k !== 'Saldo en el banco')
      .sort()
      .forEach(function (k) {
        z.append(edi(k, '', D.ajustes[k], 'ajuste', k));
      });
    v.append(
      e('h2', '', 'Tus datos'),
      z,
      e(
        'div',
        'dos',
        bot(
          'bt p',
          function () {
            ir('conectar');
          },
          'Conectar iPhone y hoja',
        ),
        bot(
          'bt',
          function () {
            API.salir().then(function () {
              entrar();
            });
          },
          'Cerrar sesión',
        ),
      ),
    );
  } else if (V === 'conectar') conectar(v);
  else {
    var g = D.grupos.filter(function (x) {
        return x.nombre === V;
      })[0],
      a = bot(
        'ic',
        function () {
          ir('inicio');
        },
        ic('izq'),
      );
    a.setAttribute('aria-label', 'Volver');
    var hu = e('span', 'ic');
    hu.style.visibility = 'hidden';
    v.append(e('div', 'cab', a, e('h1', '', V), hu));
    var k = e(
      'div',
      'big ' + est(g),
      e('span', 'no', ic(V), g.queda < 0 ? 'Te has pasado' : 'Te quedan'),
      e('span', 'q n', eu(Math.abs(g.queda))),
      e('span', 'st', 'de ' + eu(g.limite) + ' al mes'),
      barra(V, raz(g)),
      e(
        'div',
        'par s',
        e('span', 'n', 'Gastado ' + eu(g.gastado)),
        e('span', 'n', g.limite ? Math.round(raz(g) * 100) + ' %' : ''),
      ),
      e(
        'div',
        'dos',
        bot(
          'bt',
          function () {
            fLim(g);
          },
          'Cambiar presupuesto',
        ),
        bot(
          'bt p',
          function () {
            fAlta(V);
          },
          'Añadir gasto',
        ),
      ),
    );
    k.style.setProperty('--k', col(V));
    v.append(
      k,
      e('h2', '', 'Historial'),
      hist(
        D.gastos.filter(function (x) {
          return x.categoria === V;
        }),
        true,
      ),
    );
  }
  var na = $('na');
  na.textContent = '';
  [
    ['inicio', 'Inicio'],
    ['mov', 'Movimientos'],
    ['fijos', 'Fijos'],
    ['mas', 'Añadir'],
  ].forEach(function (x) {
    var b = bot(
      '',
      function () {
        x[0] === 'mas'
          ? fAlta(
              D.grupos.some(function (g) {
                return g.nombre === V;
              })
                ? V
                : 'Comida',
            )
          : ir(x[0]);
      },
      ic(x[0]),
      x[1],
    );
    if (
      V === x[0] ||
      (x[0] === 'fijos' && V === 'conectar') ||
      (x[0] === 'inicio' && !/^(mov|fijos|conectar)$/.test(V))
    )
      b.setAttribute('aria-current', 'page');
    na.append(b);
  });
}
function camp(t, v, m) {
  var i = e('input');
  if (m === 'date') i.type = 'date';
  else if (m) i.inputMode = m;
  i.value = v;
  var l = e('label', '', t, i);
  l.i = i;
  return l;
}
function selc(v) {
  var s = e('select');
  D.categorias.forEach(function (c) {
    var o = e('option', '', c === 'No contar' ? 'No contar (no resta)' : c);
    o.value = c;
    s.append(o);
  });
  s.value = v;
  var l = e('label', '', 'Categoría', s);
  l.i = s;
  return l;
}
function num(n) {
  return n ? String(n).replace('.', ',') : '';
}
function abre(t, cs, ok, env, extra) {
  var d = $('di'),
    f = e('form'),
    h = e('h2', '', t),
    er = e('p', 'er');
  h.id = 'dt';
  er.setAttribute('role', 'alert');
  d.textContent = '';
  cs.forEach(function (c) {
    f.append(c);
  });
  var y = e('button', 'bt p', ok);
  y.type = 'submit';
  var o = e(
    'div',
    'dos',
    extra ||
      bot(
        'bt',
        function () {
          d.close();
        },
        'Cancelar',
      ),
    y,
  );
  o.style.marginTop = 0;
  f.append(er, o);
  d.manda = function (fn, a, ok2) {
    y.disabled = true;
    pide(
      fn,
      a,
      function () {
        d.close();
        if (ok2) ok2();
      },
      function (m) {
        y.disabled = false;
        er.textContent = m;
      },
    );
  };
  f.onsubmit = function (x) {
    x.preventDefault();
    env();
  };
  d.append(h, f);
  d.onclick = function (x) {
    if (x.target === d) d.close();
  };
  if (!d.open) d.showModal();
}
function fAlta(c) {
  var i = camp('Importe', '', 'decimal'),
    s = selc(c),
    n = camp('Dónde (opcional)', ''),
    f = camp('Fecha', D.hoy.slice(0, 7) === D.mes ? D.hoy : D.mes + '-01', 'date');
  i.i.placeholder = '0,00';
  abre('Añadir gasto', [i, s, n, f], 'Guardar', function () {
    $('di').manda('anadir', [
      { importe: i.i.value, categoria: s.i.value, comercio: n.i.value, fecha: f.i.value },
      D.mes,
    ]);
  });
  i.i.focus();
}
function fPon(t, n, que, cual, et) {
  var i = camp(et || 'Importe', num(n), 'decimal');
  abre(t, [i], 'Guardar', function () {
    $('di').manda('poner', [que, String(cual), i.i.value, D.mes]);
  });
  i.i.focus();
  i.i.select();
}
function fLim(g) {
  fPon('Presupuesto de ' + g.nombre, g.limite, 'limite', g.nombre, 'Presupuesto al mes');
}
function edi(t, s, n, que, cual) {
  return bot(
    'mv',
    function () {
      fPon(t, n, que, cual);
    },
    e('span', 'm', e('b', '', t), s ? e('span', 's', s) : null),
    e('b', 'n', eu(n)),
  );
}
function copia(t, v, oculto) {
  var c = e('code', 'cod', oculto ? '••••••••••••' : v),
    b = bot(
      'bt',
      function () {
        navigator.clipboard.writeText(v).then(
          function () {
            b.textContent = 'Copiado';
            setTimeout(function () {
              b.textContent = 'Copiar';
            }, 1800);
          },
          function () {
            c.textContent = v;
            b.textContent = 'Selecciónalo';
          },
        );
      },
      'Copiar',
    );
  return e('div', 'cp', e('span', 'm', e('span', 's', t), c), b);
}
function pasos(l) {
  var o = e('ol');
  l.forEach(function (x) {
    o.append(e('li', '', x));
  });
  return o;
}
function conectar(v) {
  var a = bot(
    'ic',
    function () {
      ir('fijos');
    },
    ic('izq'),
  );
  a.setAttribute('aria-label', 'Volver');
  var hu = e('span', 'ic');
  hu.style.visibility = 'hidden';
  var C = window.CONFIG;
  v.append(
    e('div', 'cab', a, e('h1', '', 'Conectar'), hu),
    e('h2', '', 'Apple Pay (en el iPhone)'),
    pasos([
      'Abre Atajos, entra en Automatización y crea una nueva de tipo Cartera (Transacción en iOS 17 y 18). Elige tu tarjeta y «Ejecutar inmediatamente».',
      'Añade la acción «Obtener contenido de URL» y pega la dirección. En «Mostrar más», elige el método POST.',
      'En Cabeceras, añade una llamada apikey y pega la clave pública.',
      'En Cuerpo, elige JSON y añade tres campos de texto: token (el código secreto), importe (Entrada del atajo > Importe) y comercio (Entrada del atajo > Comercio).',
      'Añade «Mostrar notificación» con el resultado.',
    ]),
    copia('Dirección', C.url + '/rest/v1/rpc/apuntar_pago'),
    copia('apikey', C.clave),
    copia('token (secreto)', D.token, true),
    e('h2', '', 'Hoja de Google (en el ordenador)'),
    pasos([
      'En la hoja, abre Extensiones > Apps Script.',
      'Pulsa + junto a Archivos, elige Secuencia de comandos y pega este código.',
      'Elige la función conectar, pulsa Ejecutar y acepta los permisos.',
    ]),
    copia('Código para la hoja', API.codigoHoja(C, D.token), true),
    e('p', 's', 'La hoja se actualiza sola cada 5 minutos. Los cambios se hacen siempre en la app.'),
    e('h2', '', 'Si se te escapa el código secreto'),
    bot(
      'bt d',
      function () {
        pide('nuevoCodigo', [D.mes]);
      },
      'Crear un código nuevo',
    ),
    e('p', 's', 'Tendrás que volver a pegarlo en Atajos y en la hoja.'),
  );
}
const ERRORES = {
  invalid_credentials: 'El correo o la contraseña no son correctos.',
  email_not_confirmed: 'Aún no has confirmado el correo. Abre el enlace que te enviamos.',
  user_already_exists: 'Ese correo ya tiene cuenta. Entra o recupera la contraseña.',
  email_exists: 'Ese correo ya tiene cuenta. Entra o recupera la contraseña.',
  signup_disabled: 'El registro está cerrado en Supabase.',
  weak_password: 'Esa contraseña es demasiado fácil. Prueba con otra más larga.',
  same_password: 'La contraseña nueva tiene que ser distinta de la anterior.',
  over_email_send_rate_limit: 'Se han enviado demasiados correos. Espera una hora y prueba otra vez.',
  email_address_not_authorized: 'Supabase no puede enviar correos a esa dirección con su servicio de prueba.',
  otp_expired: 'El enlace ha caducado o ya se ha usado. Pide otro.',
};
function errorLogin(z) {
  if (ERRORES[z.code]) return ERRORES[z.code];
  if (/fetch|network|load failed/i.test(z.message || '')) return 'No hay conexión. Inténtalo otra vez.';
  return 'No se ha podido completar: ' + (z.code || z.name || 'error') + '. ' + (z.message || '');
}

// Pantallas de acceso. `modo` es entrar, registro, olvido o nueva.
const ACCESO = {
  entrar: { titulo: 'Mis gastos', texto: 'Entra para ver lo que te queda este mes.', boton: 'Entrar' },
  registro: {
    titulo: 'Crear cuenta',
    texto: 'Usa tu correo y una contraseña de 8 caracteres o más.',
    boton: 'Crear cuenta',
  },
  olvido: {
    titulo: 'Recuperar contraseña',
    texto: 'Te enviamos un enlace para poner una nueva.',
    boton: 'Enviar enlace',
  },
  nueva: {
    titulo: 'Contraseña nueva',
    texto: 'Escribe una de 8 caracteres o más.',
    boton: 'Guardar y entrar',
  },
};
function limpia() {
  D = null;
  V = 'inicio';
  document.querySelector('nav').hidden = true;
  $('ca').hidden = true;
  if ($('di').open) $('di').close();
  $('av').textContent = '';
  $('vi').textContent = '';
}
function aviso(titulo, texto, volver) {
  limpia();
  const caja = e('div', 'ent', e('h1', '', titulo), e('p', '', texto));
  if (volver) caja.append(bot('bt', () => entrar(), 'Volver a entrar'));
  $('vi').append(caja);
}
function clave(texto, uso) {
  const c = camp(texto, '');
  c.i.type = 'password';
  c.i.autocomplete = uso;
  c.i.required = true;
  if (uso === 'new-password') c.i.minLength = 8;
  return c;
}
function entrar(modo = 'entrar', correo = '', error = '') {
  limpia();
  const t = ACCESO[modo];
  const m = camp('Correo', correo);
  m.i.type = 'email';
  m.i.autocomplete = 'username';
  m.i.required = true;
  const nueva = modo === 'registro' || modo === 'nueva';
  const p = clave('Contraseña', nueva ? 'new-password' : 'current-password');
  const r = clave('Repite la contraseña', 'new-password');
  const er = e('p', 'er', error);
  er.setAttribute('role', 'alert');
  const y = e('button', 'bt p', t.boton);
  const campos = { entrar: [m, p], registro: [m, p, r], olvido: [m], nueva: [p, r] }[modo];
  const f = e('form', '', ...campos, er, y);
  const falla = (texto) => {
    y.disabled = false;
    er.textContent = texto;
  };
  const abreApp = () => pide('datos', [''], null, falla);
  const acciones = {
    entrar: () => API.entrar(m.i.value.trim(), p.i.value).then(abreApp),
    registro: () =>
      API.registrar(m.i.value.trim(), p.i.value).then((dentro) =>
        dentro
          ? abreApp()
          : aviso('Revisa tu correo', 'Abre el enlace que te hemos enviado para activar la cuenta.', true),
      ),
    olvido: () =>
      API.olvido(m.i.value.trim()).then(() =>
        aviso('Revisa tu correo', 'Si hay una cuenta con ese correo, te llegará un enlace.', true),
      ),
    nueva: () => API.nuevaClave(p.i.value).then(abreApp),
  };
  f.onsubmit = (x) => {
    x.preventDefault();
    if (nueva && p.i.value !== r.i.value) return falla('Las contraseñas no coinciden.');
    y.disabled = true;
    er.textContent = '';
    acciones[modo]().catch((z) => falla(errorLogin(z)));
  };
  const caja = e('div', 'ent', e('h1', '', t.titulo), e('p', 's', t.texto), f);
  const enlace = (a, texto) => bot('enl', () => entrar(a, m.i.value.trim()), texto);
  if (modo === 'entrar')
    caja.append(enlace('registro', 'Crear cuenta'), enlace('olvido', 'He olvidado mi contraseña'));
  else caja.append(enlace('entrar', 'Volver a entrar'));
  $('vi').append(caja);
}
function fMov(g) {
  var i = camp('Importe', num(g.importe), 'decimal'),
    s = selc(g.categoria),
    k = e('input'),
    l = e('label', 'ch', k, 'Usar siempre esta categoría para ' + g.comercio);
  k.type = 'checkbox';
  var b = bot(
    'bt d',
    function () {
      if (b.s) $('di').manda('borrar', [g.id, D.mes]);
      else {
        b.s = 1;
        b.textContent = '¿Borrar?';
      }
    },
    'Borrar',
  );
  abre(
    g.comercio,
    [i, s, l],
    'Guardar',
    function () {
      $('di').manda('cambiar', [
        { id: g.id, importe: i.i.value, categoria: s.i.value, recordar: k.checked },
        D.mes,
      ]);
    },
    b,
  );
}
function fresco() {
  if (D && !document.hidden && !$('di').open) pide('datos', [D.mes]);
}
document.addEventListener('visibilitychange', fresco);
setInterval(fresco, 60000);
if (!window.CONFIG || !CONFIG.url || !CONFIG.clave)
  aviso('Mis gastos', 'Falta conectar la app con Supabase: rellena el archivo config.js.');
else
  API.sesion().then(
    (s) => {
      const v = API.vuelta();
      if (v.error) entrar('olvido', '', ERRORES[v.error] || 'El enlace no es válido. Pide otro.');
      else if (s && v.recuperar) entrar('nueva');
      else if (s) pide('datos', ['']);
      else entrar();
    },
    () => entrar(),
  );
if ('serviceWorker' in navigator) navigator.serviceWorker.register('sw.js').catch(function () {});
