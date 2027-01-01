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
  hecho: 'M5 12.5l4.5 4.5L19 7.5',
  ahorro: 'M4 9h16v11H4zM7 9V5h10v4M12 12v5M9.5 14.5 12 17l2.5-2.5',
  nomina: 'M4 7h16v10H4zM12 9.8a2.2 2.2 0 1 0 0 4.4 2.2 2.2 0 0 0 0-4.4zM7 12h.01M17 12h.01',
  ojo: 'M3 12s3.2-6 9-6 9 6 9 6-3.2 6-9 6-9-6-9-6zM12 9.5a2.5 2.5 0 1 0 0 5 2.5 2.5 0 0 0 0-5z',
  ojoNo:
    'M4 4l16 16M9.8 6.3A9 9 0 0 1 12 6c5.8 0 9 6 9 6a15 15 0 0 1-2.7 3.3M6.3 8A14.5 14.5 0 0 0 3 12s3.2 6 9 6a9 9 0 0 0 4-.9M10.2 10.2a2.5 2.5 0 0 0 3.5 3.5',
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
      if (d.nuevo) return bienvenida(d.conCodigo);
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
// Movimientos que no son gastos: ahorro, nómina y cobros fijos.
function movCuenta(g) {
  const saca = g.tipo === 'ahorro' && g.importe < 0;
  const T = {
    ahorro: {
      titulo: saca ? 'Sacado de ahorro' : 'A la cuenta de ahorro',
      texto: 'De la nómina de ' + nombreMes(g.mes || D.hoy),
      zona: 'nomina',
      ic: 'ahorro',
      entra: saca,
      toca: () => fBorraAhorro(g),
    },
    nomina: {
      titulo: 'Nómina de ' + nombreMes(g.mes || D.hoy),
      texto: 'Ingreso',
      zona: 'nomina',
      ic: 'nomina',
      entra: true,
      toca: () => ir('fijos'),
    },
    cobro: { titulo: g.concepto, texto: 'Cobro fijo', zona: 'cobros', ic: 'fijos', toca: () => ir('fijos') },
  }[g.tipo];
  const i = e('span', 'gl', ic(T.ic));
  i.style.setProperty('--k', 'var(--' + (T.entra ? 'c0' : 'c7') + ')');
  return bot(
    'mv',
    T.toca,
    i,
    e('span', 'm', e('b', '', T.titulo), e('span', 's', T.texto)),
    e(
      'b',
      'n' + (T.entra ? ' entra' : ''),
      (T.entra && !oculta(T.zona) ? '+' : '') + privado(Math.abs(g.importe), T.zona),
    ),
  );
}
function mov(g, sin) {
  if (g.tipo !== 'gasto') return movCuenta(g);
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
    e('b', 'n', privado(g.importe, 'movimientos')),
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
  const enBanco = actual && D.saldo ? D.saldo.ahora - minimo - D.porPagar : Infinity;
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
    texto =
      (oculta('banco')
        ? 'Según tu saldo y lo que hay que dejar en la cuenta.'
        : 'Tienes ' +
          eu(D.saldo.ahora) +
          ' en el banco' +
          (D.porPagar
            ? ', hay que dejar ' + eu(minimo) + ' y faltan por pagar ' + eu(D.porPagar) + '.'
            : ' y hay que dejar ' + eu(minimo) + '.')) + alDia;
  } else if (cifra < 0) titulo = 'Te has pasado';

  const tapada = oculta('portada');
  if (tapada) {
    titulo = 'Puedes gastar';
    texto = 'Importe oculto';
  }
  const caja = e(
    'div',
    'hero ' + (cifra < 0 && !tapada ? 'x' : ''),
    e('div', 'cab', e('span', 's', titulo), ojo('portada')),
    e('b', 'n q', privado(Math.abs(cifra), 'portada')),
    e('p', 's', texto),
  );
  caja.querySelector('.q').style.fontSize = '52px';
  return caja;
}
// Cada bloque con importes tiene su propio ojo. true = empieza oculto; después se recuerda en este móvil.
const ZONAS = {
  portada: [false, 'lo que puedo gastar'],
  banco: [true, 'el saldo del banco'],
  finmes: [true, 'la previsión del mes'],
  proximos: [false, 'los próximos cobros'],
  tarjetas: [false, 'los presupuestos'],
  movimientos: [false, 'los movimientos'],
  cobros: [false, 'los cobros fijos'],
  nomina: [true, 'el ahorro'],
  anio: [true, 'la previsión del año'],
  datos: [true, 'mis datos'],
};
let elegido = {};
try {
  elegido = JSON.parse(localStorage.getItem('ocultos')) || {};
  // Quien ya usaba el ojo único conserva lo que había elegido.
  if (!localStorage.getItem('ocultos') && localStorage.getItem('importes') === 'visibles')
    elegido = { banco: false, nomina: false, anio: false, datos: false };
} catch {
  // Sin almacenamiento, vale el estado inicial de cada bloque.
}
const oculta = (zona) => elegido[zona] ?? ZONAS[zona][0];
const privado = (n, zona) => (oculta(zona) ? '•••• €' : eu(n));
function ojo(zona) {
  const cerrado = oculta(zona);
  const b = bot(
    'ic ojo',
    () => {
      elegido = { ...elegido, [zona]: !cerrado };
      try {
        localStorage.setItem('ocultos', JSON.stringify(elegido));
      } catch {
        // No pasa nada: solo no se recordará.
      }
      pinta();
      $('vi')
        .querySelector('[data-zona="' + zona + '"]')
        .focus({ preventScroll: true });
    },
    ic(cerrado ? 'ojoNo' : 'ojo'),
  );
  b.dataset.zona = zona;
  b.setAttribute('aria-label', (cerrado ? 'Mostrar ' : 'Ocultar ') + ZONAS[zona][1]);
  return b;
}
const seccion = (titulo, zona) => e('div', 'cab', e('h2', '', titulo), ojo(zona));
// Campo de importe que no enseña la cifra si su bloque está oculto. Vacío = se queda como estaba.
function campoImporte(texto, n, zona) {
  const tapado = oculta(zona);
  const l = camp(texto, tapado ? '' : num(n), 'decimal');
  if (tapado) l.i.placeholder = 'Oculto';
  l.valor = () => (tapado && !l.i.value.trim() ? num(n) || '0' : l.i.value);
  return l;
}
const nombreMes = (mes) =>
  new Date(mes.slice(0, 4), mes.slice(5) - 1, 1).toLocaleDateString('es-ES', { month: 'long' });
const diaMes = (f) =>
  new Date(f).toLocaleDateString('es-ES', { day: 'numeric', month: 'long', timeZone: 'Atlantic/Canary' });
// Hasta el día 10 se puede apuntar todavía la nómina del mes anterior.
function mesNomina() {
  const [a, m, d] = D.hoy.split('-').map(Number);
  return new Date(Date.UTC(a, m - 1 - (d <= 10 ? 1 : 0), 1)).toISOString().slice(0, 7);
}
function tocaCobrar() {
  const d = Number(D.hoy.slice(8));
  return D.saldo && (d >= 25 || d <= 10) && !D.nominas[mesNomina()];
}
function fCobrar(mes) {
  const n = camp('Nómina que has cobrado', oculta('datos') ? '' : num(D.ajustes['Nómina neta']), 'decimal');
  n.i.placeholder = 'La de siempre';
  const nota = e(
    'p',
    's',
    'Se suma a tu saldo. Si ya corregiste el saldo con la nómina dentro, no hace falta que la apuntes. Lo que pases a ahorro se apunta aparte.',
  );
  abre('Nómina de ' + nombreMes(mes), [n, nota], 'He cobrado', () =>
    $('di').manda('cobrar', [mes, n.i.value, D.mes]),
  );
}
function fAhorro() {
  const C = D.prev.ciclo;
  const que = lista(
    'Qué has hecho',
    { pasa: 'He pasado dinero a ahorro', saca: 'He sacado dinero de ahorro' },
    'pasa',
  );
  const i = camp('Importe', oculta('nomina') || C.hay ? '' : num(C.previsto), 'decimal');
  i.i.placeholder = '0,00';
  i.i.required = true;
  const k = e('input');
  k.type = 'checkbox';
  const ya = e('label', 'ch', k, 'El saldo que tengo puesto en «En el banco» ya lo cuenta');
  abre(
    'Cuenta de ahorro',
    [que, i, ya, e('p', 's', 'Apunta aquí lo que ya has movido en el banco.')],
    'Guardar',
    () => $('di').manda('guardarAhorro', [C.mes, i.i.value, que.i.value === 'saca', k.checked, D.mes]),
  );
}
function fBorraAhorro(g) {
  const saca = g.importe < 0;
  abre(
    saca ? 'Sacado de ahorro' : 'A la cuenta de ahorro',
    [
      e('p', '', privado(Math.abs(g.importe), 'nomina') + ', el ' + diaMes(g.fecha + 'T12:00:00Z')),
      e('p', 's', 'Si te equivocaste, bórralo y apúntalo otra vez. El saldo del banco se corrige solo.'),
    ],
    'Borrar',
    () => $('di').manda('borrarAhorro', [g.id, D.mes]),
  );
}
// Lo ahorrado de verdad, lo previsto y cada movimiento de la cuenta de ahorro.
function bloqueAhorro() {
  const P = D.prev;
  const C = P.ciclo;
  const ver = (n) => privado(n, 'nomina');
  const caja = e(
    'div',
    'big',
    e('span', 's', 'Tienes ahorrado'),
    e('span', 'q n', ver(P.ahorrado)),
    e(
      'p',
      's',
      'De la nómina de ' +
        nombreMes(C.mes) +
        ' has pasado ' +
        ver(C.pasado) +
        ' de los ' +
        ver(C.previsto) +
        ' previstos.',
    ),
    e(
      'div',
      'dos',
      bot(
        'bt',
        () =>
          fPon(
            'Ahorro previsto',
            D.traspaso,
            'traspaso',
            +D.mes.slice(5),
            'Con la nómina de ' + nombreMes(D.mes),
          ),
        'Cambiar lo previsto',
      ),
      bot('bt p', fAhorro, 'Apuntar traspaso'),
    ),
  );
  const nota = e(
    'p',
    's nota',
    'Con la nómina de ' + nombreMes(D.mes) + ' está previsto pasar ' + ver(D.traspaso) + '.',
  );
  const l = e('div', 'li');
  D.ahorros.slice(0, 12).forEach((x) => {
    const f = movCuenta(x);
    f.querySelector('.s').textContent =
      diaMes(x.fecha + 'T12:00:00Z') + ', de la nómina de ' + nombreMes(x.mes);
    l.append(f);
  });
  if (!D.ahorros.length) l.append(e('p', 'vac', 'Aún no has apuntado ningún traspaso.'));
  return [seccion('Ahorro', 'nomina'), caja, nota, l];
}
function avisos() {
  const caja = e('div', 'avisos');
  if (tocaCobrar())
    caja.append(bot('bt p', () => fCobrar(mesNomina()), 'He cobrado la nómina de ' + nombreMes(mesNomina())));
  if (D.prev.mes.porAhorrar) caja.append(bot('bt', fAhorro, 'Apuntar lo que paso a ahorro'));
  if (!D.proximos.length && !D.sinMarcar) return caja.children.length ? caja : null;
  const lista = e('div', 'prox', e('div', 'cab', e('b', '', 'Próximos cobros'), ojo('proximos')));
  D.proximos.forEach((p) => {
    const cuando = p.semana
      ? 'La primera semana de ' + nombreMes(p.mes)
      : !p.dia
        ? 'En ' + nombreMes(p.mes)
        : p.dia +
          ' de ' +
          nombreMes(p.mes) +
          (p.faltan === 0 ? ', hoy' : p.faltan === 1 ? ', mañana' : ', en ' + p.faltan + ' días');
    lista.append(
      e(
        'div',
        'row',
        e('span', '', p.concepto, e('span', 's', cuando)),
        e('b', 'n', privado(p.importe, 'proximos')),
      ),
    );
  });
  if (D.sinMarcar)
    lista.append(
      bot(
        'enl',
        () => ir('fijos'),
        D.sinMarcar === 1
          ? 'Queda 1 cobro por marcar como pagado'
          : 'Quedan ' + D.sinMarcar + ' cobros por marcar como pagados',
      ),
    );
  caja.append(lista);
  return caja;
}
// Solo se marcan los cobros desde el mes del último saldo y hasta el mes actual.
const sePuedeMarcar = () => D.saldo && D.mes >= D.saldo.desde.slice(0, 7) && D.mes <= D.hoy.slice(0, 7);
function marca(c) {
  const b = bot(
    'marca',
    () => {
      const envia = (incluido) => pide('marcar', [c.id, D.mes, !c.pagado, incluido, D.mes]);
      // Si el saldo se escribió este mismo mes, puede que ya llevara este cobro descontado.
      if (c.pagado || D.mes !== D.saldo.desde.slice(0, 7)) return envia(false);
      const ya = bot(
        'bt',
        () => {
          $('di').manda('marcar', [c.id, D.mes, true, true, D.mes]);
        },
        'Ya estaba restado',
      );
      abre(
        c.concepto + ' pagado',
        [
          e(
            'p',
            '',
            '¿Lo restamos de tu saldo? El ' +
              diaMes(D.saldo.desde + 'T12:00:00Z') +
              ' escribiste lo que tenías en el banco.',
          ),
        ],
        oculta('cobros') ? 'Restarlo' : 'Restar ' + eu(c.importe),
        () => $('di').manda('marcar', [c.id, D.mes, true, false, D.mes]),
        ya,
      );
    },
    c.pagado ? ic('hecho') : '',
  );
  b.setAttribute('role', 'checkbox');
  b.setAttribute('aria-checked', !!c.pagado);
  b.setAttribute('aria-label', c.concepto + ' pagado');
  return b;
}
const CUANDO = {
  '': 'Sin fecha fija',
  dia: 'Un día concreto',
  habil: 'El primer día hábil',
  semana: 'La primera semana',
};
function lista(texto, opciones, valor) {
  const s = e('select');
  Object.entries(opciones).forEach(([k, t]) => {
    const o = e('option', '', t);
    o.value = k;
    s.append(o);
  });
  s.value = valor;
  const l = e('label', '', texto, s);
  l.i = s;
  return l;
}
// Formulario de un cobro fijo. Sin `c`, crea uno nuevo.
function fCobro(c) {
  const nuevo = !c;
  c = c || { id: null, concepto: '', importe: 0, mes: null, dia: null, cuando: null, activo: true };
  const meses = {};
  for (let m = 1; m <= 12; m++) meses[m] = nombreMes('2027-' + String(m).padStart(2, '0'));
  const nombre = camp('Nombre', c.concepto);
  nombre.i.maxLength = 60;
  nombre.i.required = true;
  const importe = nuevo ? camp('Importe', '', 'decimal') : campoImporte('Importe', c.importe, 'cobros');
  if (nuevo) {
    importe.i.placeholder = '0,00';
    importe.i.required = true;
  }
  const cada = lista('Cada cuánto', { mes: 'Cada mes', anio: 'Cada año' }, c.mes ? 'anio' : 'mes');
  const mes = lista('En qué mes', meses, String(c.mes || Number(D.mes.slice(5))));
  const cuando = lista('Cuándo se paga', CUANDO, c.cuando || (c.dia ? 'dia' : ''));
  const dia = camp('Día del mes', c.dia || '', 'numeric');
  const nota = e('p', 's');
  const ajusta = () => {
    mes.hidden = cada.i.value !== 'anio';
    dia.hidden = cuando.i.value !== 'dia';
    nota.textContent = {
      '': 'Tendrás que marcarlo como pagado.',
      dia: 'Te avisa antes y se resta solo ese día.',
      habil: 'Te avisa antes y se resta solo ese día.',
      semana: 'Te avisa antes y lo marcas tú cuando lo pagues.',
    }[cuando.i.value];
  };
  cada.i.onchange = cuando.i.onchange = ajusta;
  ajusta();
  const k = e('input');
  k.type = 'checkbox';
  k.checked = c.activo;
  const activo = e('label', 'ch', k, 'Lo pago ahora (si no, queda en pausa)');
  const borrar =
    !nuevo &&
    bot(
      'bt d',
      () => {
        if (borrar.s) $('di').manda('borrarCobro', [c.id, D.mes]);
        else {
          borrar.s = 1;
          borrar.textContent = '¿Borrar?';
        }
      },
      'Borrar',
    );
  abre(
    nuevo ? 'Nuevo cobro fijo' : c.concepto,
    [nombre, e('div', 'dos', importe, cada), mes, cuando, dia, nota, activo],
    'Guardar',
    () =>
      $('di').manda('guardarCobro', [
        {
          id: c.id,
          concepto: nombre.i.value,
          importe: nuevo ? importe.i.value : importe.valor(),
          mes: cada.i.value === 'anio' ? Number(mes.i.value) : null,
          cuando: cuando.i.value,
          dia: dia.i.value,
          activo: k.checked,
        },
        D.mes,
      ]),
    borrar || undefined,
  );
  if (nuevo) nombre.i.focus();
}
// Nómina del mes que se está viendo.
function bloqueNomina() {
  if (!D.saldo || D.mes > D.hoy.slice(0, 7) || D.mes < D.saldo.desde.slice(0, 7)) return [];
  const n = D.nominas[D.mes];
  return [
    seccion('Nómina de ' + nombreMes(D.mes), 'datos'),
    e(
      'div',
      'big',
      e('span', 's', n ? 'Cobrada el ' + diaMes(n.fecha) : 'Todavía sin cobrar'),
      e('span', 'q n', privado(n ? Number(n.importe) : D.ajustes['Nómina neta'], 'datos')),
      n
        ? bot('bt', () => pide('descobrar', [D.mes, D.mes]), 'Deshacer')
        : bot('bt p', () => fCobrar(D.mes), 'He cobrado la nómina'),
    ),
  ];
}
function filaCobro(c) {
  const cuando = c.dia
    ? ', el día ' + c.dia
    : { habil: ', el primer día hábil', semana: ', la primera semana' }[c.cuando] || '';
  const texto = c.activo ? (c.anual ? 'Una vez al año' : 'Cada mes') + cuando : 'En pausa, no cuenta';
  const editar = bot(
    'mv',
    () => fCobro(c),
    e('span', 'm', e('b', '', c.concepto), e('span', 's', texto)),
    e('b', 'n', privado(c.importe, 'cobros')),
  );
  if (c.activo) return e('div', 'cobro', sePuedeMarcar() ? marca(c) : null, editar);
  const activar = bot(
    'bt activar',
    () =>
      pide('guardarCobro', [
        {
          ...c,
          importe: String(c.importe).replace('.', ','),
          cuando: c.cuando || (c.dia ? 'dia' : ''),
          dia: String(c.dia || ''),
          activo: true,
        },
        D.mes,
      ]),
    'Activar',
  );
  activar.setAttribute('aria-label', 'Activar ' + c.concepto);
  return e('div', 'cobro pausa', editar, activar);
}
function banco() {
  const [, mes, dia] = D.saldo.desde.split('-');
  const texto = oculta('banco')
    ? 'Saldo oculto'
    : 'Saldo del ' + dia + '/' + mes + ' con lo apuntado después. Toca para corregirlo.';
  const editar = bot(
    'editar',
    () =>
      fPon(
        'Saldo en el banco',
        D.saldo.ahora,
        'ajuste',
        'Saldo en el banco',
        '¿Cuánto tienes ahora en la cuenta de la nómina?',
      ),
    e('span', 'm', e('b', '', 'En el banco'), e('span', 's', texto)),
    e('b', 'n', privado(D.saldo.ahora, 'banco')),
  );
  return e('div', 'banco', editar, ojo('banco'));
}
// Con cuánto se acaba el mes si se cobra todo lo fijo y se gasta todo el presupuesto.
let finAbierto = false;
function finDeMes() {
  const P = D.prev.mes;
  const tapado = oculta('finmes');
  const corto = P.fin < D.prev.minimo && !tapado;
  const ver = bot(
    'editar',
    () => {
      finAbierto = !finAbierto;
      pinta();
      $('vi').querySelector('.fin .editar').focus({ preventScroll: true });
    },
    e(
      'span',
      'm',
      e('b', '', 'A final de ' + nombreMes(D.mes)),
      e('span', 's', tapado ? 'Previsión oculta' : 'Si gastas todo el presupuesto. Toca para ver la cuenta.'),
    ),
    e('b', 'n q', privado(P.fin, 'finmes')),
  );
  ver.setAttribute('aria-expanded', finAbierto && !tapado);
  const caja = e('div', 'fin' + (corto ? ' x' : ''), e('div', 'banco', ver, ojo('finmes')));
  if (!finAbierto || tapado) return caja;
  const fila = (texto, n, signo) =>
    e('div', 'row', e('span', '', texto), e('span', 'n', (signo && n ? '−' : '') + eu(n)));
  const notas = [];
  if (P.porGastar)
    notas.push(
      'Si no gastas nada más, acabarías con ' + eu(P.tope) + '. Lo que no gastes se queda en tu cuenta.',
    );
  if (P.demas) notas.push('Ya llevas ' + eu(P.demas) + ' por encima del presupuesto.');
  if (corto) notas.push('Te quedarías por debajo de tu mínimo de ' + eu(D.prev.minimo) + '.');
  if (P.cobrada) notas.push('Ya cuenta la nómina de este mes.');
  else if (tocaCobrar() && mesNomina() < D.hoy.slice(0, 7))
    notas.push(
      'Falta por apuntar la nómina de ' + nombreMes(mesNomina()) + ', salvo que ya esté en tu saldo.',
    );
  caja.append(
    e(
      'div',
      'cuenta',
      e('div', 'row', e('span', '', 'En el banco ahora'), e('span', 'n', privado(P.ahora, 'banco'))),
      fila('Cobros fijos que faltan', P.porPagar, true),
      fila('Presupuesto por gastar', P.porGastar, true),
      P.porAhorrar ? fila('Ahorro por pasar', P.porAhorrar, true) : null,
      e('div', 'row total', e('b', '', 'A final de mes'), e('b', 'n', eu(P.fin))),
      ...notas.map((t) => e('p', 's', t)),
    ),
  );
  return caja;
}
// Qué pasará en los meses que quedan si se ahorra y se gasta lo previsto. El mes en curso está en Inicio.
let aniosAbierto = false;
function previsionAnio() {
  const P = D.prev;
  const tapado = oculta('anio');
  const ver = (n) => privado(n, 'anio');
  const mes = (m) => nombreMes(P.anio + '-' + String(m).padStart(2, '0'));
  const falta = Math.max(0, P.ahorro - P.ahorrado);
  const bloque = [
    seccion('Previsión de ' + P.anio, 'anio'),
    e(
      'div',
      'big',
      e('span', 's', 'Si cada mes ahorras lo previsto, en diciembre tendrás'),
      e('span', 'q n', ver(P.ahorro)),
      barra('ahorro', tapado || !(P.ahorro > 0) ? 0 : P.ahorrado / P.ahorro),
      e('div', 'par s', e('span', '', 'Ya tienes ' + ver(P.ahorrado)), e('span', '', 'Faltan ' + ver(falta))),
    ),
  ];
  const j = P.justo;
  if (!j) return bloque;
  const corto = j.cuenta < P.minimo && !tapado;
  const motivo = j.anuales.length ? 'Ese mes pagas: ' + j.anuales.join(', ') + '. ' : '';
  bloque.push(
    e(
      'div',
      'li',
      e(
        'div',
        'mv' + (corto ? ' x' : ''),
        e(
          'span',
          'm',
          e('b', 'suelto', 'Mes más apretado: ' + mes(j.m)),
          e(
            'span',
            'st',
            motivo +
              (tapado
                ? 'Lo que te quedaría en la cuenta antes de cobrar.'
                : corto
                  ? 'Te quedarías por debajo de tu mínimo de ' + eu(P.minimo) + '.'
                  : 'Aun así, no bajas de tu mínimo de ' + eu(P.minimo) + '.'),
          ),
        ),
        e('b', 'n', ver(j.cuenta)),
      ),
    ),
  );
  const b = bot(
    'bt',
    () => {
      aniosAbierto = !aniosAbierto;
      pinta();
      $('vi').querySelector('.mesames').focus({ preventScroll: true });
    },
    aniosAbierto ? 'Cerrar mes a mes' : 'Ver mes a mes',
  );
  b.classList.add('mesames');
  b.setAttribute('aria-expanded', aniosAbierto);
  bloque.push(b);
  if (aniosAbierto) {
    const celda = (t, c, x) => e(t, c, x);
    const tabla = e(
      'table',
      'tabla',
      e(
        'thead',
        '',
        e('tr', '', celda('th', '', 'Mes'), celda('th', 'n', 'Ahorrado'), celda('th', 'n', 'En la cuenta')),
      ),
      e(
        'tbody',
        '',
        ...P.meses.map((x) =>
          e(
            'tr',
            '',
            celda('td', '', mes(x.m)),
            celda('td', 'n', ver(x.ahorro)),
            celda('td', 'n' + (x.cuenta < P.minimo && !tapado ? ' poco' : ''), ver(x.cuenta)),
          ),
        ),
      ),
    );
    bloque.push(
      tabla,
      e('p', 's', '«En la cuenta» es lo que te quedaría en la de la nómina justo antes de cobrar.'),
    );
  }
  return bloque;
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
    if (D.saldo && D.hoy.slice(0, 7) === D.mes) v.append(banco(), finDeMes());
    const av = D.hoy.slice(0, 7) === D.mes && avisos();
    if (av) v.append(av);
    var r = e('div', 'rej');
    D.grupos.forEach(function (g) {
      var t = bot(
        'tj ' + (oculta('tarjetas') ? '' : est(g)),
        function () {
          ir(g.nombre);
        },
        e('span', 'no', ic(g.nombre), g.nombre),
        e(
          'span',
          '',
          e('span', 'q n', privado(Math.abs(g.queda), 'tarjetas')),
          e(
            'span',
            'st',
            oculta('tarjetas')
              ? 'Importe oculto'
              : (g.queda < 0 ? 'de más sobre ' : 'te quedan de ') + eu(g.limite),
          ),
        ),
        barra(g.nombre, oculta('tarjetas') ? 0 : raz(g)),
      );
      t.style.setProperty('--k', col(g.nombre));
      r.append(t);
    });
    v.append(seccion('Presupuestos', 'tarjetas'), r);
    v.append(seccion('Últimos movimientos', 'movimientos'), hist(D.movimientos, false, 5));
  } else if (V === 'mov') {
    v.append(cabMes(), seccion('Movimientos', 'movimientos'), hist(D.movimientos));
  } else if (V === 'fijos') {
    v.append(cabMes());
    var b = e('div', 'li'),
      t = 0;
    D.cobros.forEach(function (c) {
      if (c.activo) t += c.importe;
      b.append(filaCobro(c));
    });
    v.append(
      seccion('Cobros fijos', 'cobros'),
      e('p', 'dia', 'Este mes: ' + privado(t, 'cobros')),
      b,
      bot('bt', () => fCobro(), 'Añadir cobro fijo'),
      ...bloqueNomina(),
      ...bloqueAhorro(),
    );
    v.append(...previsionAnio());
    var z = e('div', 'li');
    Object.keys(D.ajustes)
      .filter((k) => k !== 'Saldo en el banco')
      .sort()
      .forEach(function (k) {
        z.append(edi(k, '', D.ajustes[k], 'ajuste', k));
      });
    v.append(
      seccion('Tus datos', 'datos'),
      z,
      e(
        'div',
        'dos',
        bot(
          'bt p',
          function () {
            ir('conectar');
          },
          D.admin ? 'Conectar iPhone y hoja' : 'Conectar iPhone',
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
    if (D.admin) v.append(bot('bt invita', invitar, 'Invitar a otra persona'));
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
    const tapada = oculta('tarjetas');
    var k = e(
      'div',
      'big ' + (tapada ? '' : est(g)),
      e(
        'div',
        'cab',
        e('span', 'no', ic(V), g.queda < 0 && !tapada ? 'Te has pasado' : 'Te quedan'),
        ojo('tarjetas'),
      ),
      e('span', 'q n', privado(Math.abs(g.queda), 'tarjetas')),
      e('span', 'st', 'de ' + privado(g.limite, 'tarjetas') + ' al mes'),
      barra(V, tapada ? 0 : raz(g)),
      e(
        'div',
        'par s',
        e('span', 'n', 'Gastado ' + privado(g.gastado, 'tarjetas')),
        e('span', 'n', g.limite && !tapada ? Math.round(raz(g) * 100) + ' %' : ''),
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
      seccion('Historial', 'movimientos'),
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
  const zona =
    cual === 'Saldo en el banco' ? 'banco' : { ajuste: 'datos', traspaso: 'nomina', limite: 'tarjetas' }[que];
  const i = campoImporte(et || 'Importe', n, zona);
  // El saldo se guarda con la hora: dejarlo vacío no puede contar como corregirlo.
  if (zona === 'banco') i.i.required = true;
  abre(t, [i], 'Guardar', () => $('di').manda('poner', [que, String(cual), i.valor(), D.mes]));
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
    e('b', 'n', privado(n, 'datos')),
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
    // La hoja necesita su propio script (Código.gs), que solo tiene quien administra la app.
    ...(D.admin
      ? [
          e('h2', '', 'Hoja de Google (en el ordenador)'),
          pasos([
            'En la hoja, abre Extensiones > Apps Script.',
            'Pulsa + junto a Archivos, elige Apps Script y pega este código.',
            'Elige la función conectar, pulsa Ejecutar y acepta los permisos.',
          ]),
          copia('Código para la hoja', API.codigoHoja(C, D.token), true),
          e('p', 's', 'La hoja se actualiza sola cada 5 minutos. Los cambios se hacen siempre en la app.'),
        ]
      : []),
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
// Primera vez que entra una persona: escribe sus cifras y ya tiene la app lista.
function bienvenida(conCodigo) {
  limpia();
  const dinero = (texto, obligatorio) => {
    const c = camp(texto, '', 'decimal');
    c.i.placeholder = '0,00';
    c.i.required = !!obligatorio;
    return c;
  };
  const codigo = camp('Código de invitación', '');
  codigo.i.required = conCodigo;
  codigo.i.autocapitalize = 'characters';
  codigo.i.autocomplete = 'off';
  const nomina = dinero('Lo que cobras al mes (neto)', true);
  const saldo = dinero('Lo que tienes ahora en esa cuenta', true);
  const minimo = dinero('Mínimo que quieres dejar siempre (opcional)');
  const ahorro = dinero('Lo que ya tienes ahorrado (opcional)');
  const traspaso = dinero('Lo que quieres ahorrar al mes (opcional)');
  const limites = {
    Comida: dinero('Comida'),
    Gasolina: dinero('Gasolina'),
    Luz: dinero('Luz'),
    Personal: dinero('Personal'),
  };
  const er = e('p', 'er');
  er.setAttribute('role', 'alert');
  const y = e('button', 'bt p', 'Empezar');
  const f = e(
    'form',
    '',
    conCodigo ? codigo : null,
    e('h2', '', 'Tu cuenta'),
    nomina,
    saldo,
    minimo,
    e('h2', '', 'Tu ahorro'),
    ahorro,
    traspaso,
    e('h2', '', 'Tu presupuesto de cada mes'),
    e('div', 'dos', ...Object.values(limites)),
    e(
      'p',
      's',
      'El alquiler, los seguros y las suscripciones los añades después en Fijos. Todo se puede cambiar.',
    ),
    er,
    y,
  );
  f.onsubmit = (x) => {
    x.preventDefault();
    y.disabled = true;
    er.textContent = '';
    const cifras = {
      nomina: nomina.i.value,
      saldo: saldo.i.value,
      minimo: minimo.i.value,
      ahorro: ahorro.i.value,
      traspaso: traspaso.i.value,
      limites: Object.fromEntries(Object.entries(limites).map(([k, c]) => [k, c.i.value])),
    };
    pide(
      'configurar',
      [codigo.i.value, cifras],
      () => scrollTo(0, 0),
      (t) => {
        y.disabled = false;
        er.textContent = t;
      },
    );
  };
  $('vi').append(
    e(
      'div',
      'ent alta',
      e('h1', '', 'Configura tu cuenta'),
      e('p', 's', 'Solo la primera vez. Tus datos son tuyos: nadie más los ve en la app.'),
      f,
      bot('enl', () => API.salir().then(() => entrar()), 'Cerrar sesión'),
    ),
  );
  scrollTo(0, 0);
}
function invitar() {
  API.invitar().then(
    (codigo) =>
      abre(
        'Invitar a alguien',
        [
          e('p', 's', 'Envíale las dos cosas. El código sirve para una sola persona y caduca en 7 días.'),
          copia('Dirección', location.origin + location.pathname),
          copia('Código', codigo),
        ],
        'Hecho',
        () => $('di').close(),
        e('span'),
      ),
    (z) => ($('av').textContent = z.message + '. Inténtalo otra vez.'),
  );
}
function fMov(g) {
  var i = campoImporte('Importe', g.importe, 'movimientos'),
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
        { id: g.id, importe: i.valor(), categoria: s.i.value, recordar: k.checked },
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
