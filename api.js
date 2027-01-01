// Habla con Supabase y calcula lo que muestra la app.
var API = (function () {
  var CATS = ['Comida', 'Gasolina', 'Luz', 'Personal'],
    ZONA = 'Atlantic/Canary',
    sb,
    C = window.CONFIG || {};
  function cli() {
    return sb || (sb = supabase.createClient(C.url, C.clave));
  }
  // Lo que trae la dirección al volver de un enlace del correo. Se lee antes de que supabase-js la limpie.
  const hash = new URLSearchParams(window.location ? window.location.hash.slice(1) : '');
  const regreso = { recuperar: hash.get('type') === 'recovery', error: hash.get('error_code') };
  function aqui() {
    return location.origin + location.pathname;
  }
  function dia(d) {
    return new Intl.DateTimeFormat('en-CA', {
      timeZone: ZONA,
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
    }).format(d);
  }
  function hora(d) {
    return new Intl.DateTimeFormat('es-ES', { timeZone: ZONA, hour: '2-digit', minute: '2-digit' }).format(d);
  }
  function r2(n) {
    return Math.round(n * 100) / 100;
  }
  function rpc(f, a) {
    return cli()
      .rpc(f, a || {})
      .then(function (r) {
        if (!r.error) return r.data;
        var x = new Error(r.error.message);
        if (r.status === 401 || r.error.code === 'PGRST301' || r.error.code === 'PGRST303') x.fuera = true;
        throw x;
      });
  }
  // Parte del saldo de hoy: le quita lo que falta por cobrar y por gastar este mes y sigue con los meses que quedan.
  function prevision(d, hoy, porPagar) {
    const aj = d.ajustes || {};
    const esteMes = hoy.slice(0, 7);
    const [anio, mesActual] = esteMes.split('-').map(Number);
    const clave = (a, m) => a + '-' + String(m).padStart(2, '0');
    const nominas = d.nominas || {};
    // Ciclo abierto: el de la última nómina cobrada. Lo ya apuntado manda; si no hay nada y la nómina está, falta por pasar.
    const previsto = (k) => Number(d.traspasos[Number(k.slice(5))] || 0);
    const abierto = nominas[esteMes]
      ? esteMes
      : mesActual === 1
        ? clave(anio - 1, 12)
        : clave(anio, mesActual - 1);
    const delCiclo = (d.ahorros || []).filter((x) => x.mes === abierto);
    const pasado = delCiclo.reduce((t, x) => t + Number(x.importe), 0);
    const porAhorrar = !delCiclo.length && nominas[abierto] ? previsto(abierto) : 0;
    const traspaso = (k) => (k === abierto ? pasado + porAhorrar : previsto(k));
    const limites = CATS.reduce((t, c) => t + Number(d.limites[c] || 0), 0);

    const gastado = {};
    d.mensual.forEach((x) => {
      if (x.mes === esteMes) gastado[x.categoria] = Number(x.importe);
    });
    let porGastar = 0;
    let demas = 0;
    CATS.forEach((c) => {
      const queda = Number(d.limites[c] || 0) - (gastado[c] || 0);
      if (queda > 0) porGastar += queda;
      else demas -= queda;
    });
    const ahora = d.saldo ? Number(d.saldo.ahora) : Number(aj['Saldo inicial cuenta nómina'] || 0);
    const fin = r2(ahora - porPagar - porGastar - porAhorrar);

    const ahorrado = (d.ahorros || []).reduce(
      (t, x) => t + Number(x.importe),
      Number(aj['Saldo inicial cuenta ahorro'] || 0),
    );

    // Meses que quedan. La cuenta se mira justo antes de cobrar; si la nómina de este mes ya está dentro, se aparta.
    const neto = (k) =>
      (nominas[k] ? Number(nominas[k].importe) : Number(aj['Nómina neta'] || 0)) - traspaso(k);
    const cobrada = nominas[esteMes];
    const meses = [];
    let nom = cobrada ? fin - neto(esteMes) : fin;
    let ahorro = ahorrado + porAhorrar;
    for (let m = mesActual + 1; m <= 12; m++) {
      const cobros = d.cobros.filter((c) => activo(c) && (c.mes == null || c.mes === m));
      nom += neto(clave(anio, m - 1)) - cobros.reduce((t, c) => t + Number(c.importe), 0) - limites;
      if (m > mesActual + 1 || !cobrada) ahorro += traspaso(clave(anio, m - 1));
      meses.push({
        m,
        cuenta: r2(nom),
        ahorro: r2(ahorro),
        anuales: cobros.filter((c) => c.mes != null).map((c) => c.concepto),
      });
    }

    return {
      anio,
      ahorrado: r2(ahorrado),
      ahorro: r2(ahorro),
      meses,
      ciclo: {
        mes: abierto,
        pasado: r2(pasado),
        previsto: previsto(abierto),
        hay: delCiclo.length > 0,
        cobrada: !!nominas[abierto],
      },
      justo: meses.reduce((x, y) => (!x || y.cuenta < x.cuenta ? y : x), null),
      minimo: Number(aj['Mínimo en cuenta nómina'] || 0),
      mes: {
        ahora: r2(ahora),
        porPagar,
        porGastar: r2(porGastar),
        fin,
        tope: r2(ahora - porPagar - porAhorrar),
        porAhorrar: r2(porAhorrar),
        demas: r2(demas),
        cobrada: !!cobrada,
      },
    };
  }
  // Todo lo que entra y sale de la cuenta en un mes, lo más nuevo primero.
  function movimientos(d, gastos, mes) {
    const otros = [
      ...(d.ahorros || []).map((x) => ({
        tipo: 'ahorro',
        id: x.id,
        fecha: x.fecha,
        importe: Number(x.importe),
        mes: x.mes,
      })),
      ...Object.entries(d.nominas || {}).map(([k, n]) => ({
        tipo: 'nomina',
        id: k,
        fecha: n.fecha,
        importe: Number(n.importe),
        mes: k,
      })),
      ...(d.pagos || [])
        .filter((p) => p.fecha)
        .map((p) => ({
          tipo: 'cobro',
          id: p.cobro,
          fecha: p.fecha,
          importe: Number(p.importe),
          concepto: p.concepto,
        })),
    ].map((x) => ({ ...x, t: new Date(x.fecha).getTime(), fecha: dia(new Date(x.fecha)) }));
    return [...gastos, ...otros.filter((x) => x.fecha.slice(0, 7) === mes)].sort((x, y) => y.t - x.t);
  }
  function monta(d, mes, hoy) {
    const pagados = new Set((d.pagos || []).map((p) => p.cobro + '|' + p.mes));
    const esteMes = hoy.slice(0, 7);
    const porPagar = d.cobros.filter(
      (c) =>
        activo(c) &&
        (c.mes == null || c.mes === Number(esteMes.slice(5))) &&
        !pagados.has(c.id + '|' + esteMes),
    );
    var m = Number(mes.slice(5)),
      ga = {};
    const faltaPagar = d.pagos ? r2(porPagar.reduce((t, c) => t + Number(c.importe), 0)) : 0;
    d.limites = d.limites || {};
    d.traspasos = d.traspasos || {};
    var l = d.gastos.map(function (g) {
      var f = new Date(g.fecha),
        n = Number(g.importe);
      ga[g.categoria] = (ga[g.categoria] || 0) + n;
      return {
        id: g.id,
        tipo: 'gasto',
        t: f.getTime(),
        fecha: dia(f),
        hora: g.origen === 'Apple Pay' ? hora(f) : '',
        importe: n,
        comercio: g.comercio,
        categoria: g.categoria,
        revisar: g.revisar,
      };
    });
    return {
      mes: mes,
      hoy: hoy,
      categorias: CATS.concat('No contar'),
      gastos: l,
      movimientos: movimientos(d, l, mes),
      ahorros: (d.ahorros || []).map((x) => ({
        tipo: 'ahorro',
        id: x.id,
        importe: Number(x.importe),
        mes: x.mes,
        fecha: dia(new Date(x.fecha)),
      })),
      token: d.token,
      admin: d.admin,
      nominas: d.nominas || {},
      traspasos: d.traspasos,
      proximos: proximos(d.cobros, pagados, hoy),
      porPagar: faltaPagar,
      sinMarcar: porPagar.filter((c) => !c.dia && !c.cuando).length,
      saldo: d.saldo ? { ahora: Number(d.saldo.ahora), desde: dia(new Date(d.saldo.desde)) } : null,
      ajustes: d.ajustes || {},
      grupos: CATS.map(function (c) {
        var x = Number(d.limites[c] || 0),
          y = r2(ga[c] || 0);
        return { nombre: c, limite: x, gastado: y, queda: r2(x - y) };
      }),
      cobros: d.cobros
        .filter(function (c) {
          return c.mes == null || c.mes === m;
        })
        .map(function (c) {
          return {
            id: c.id,
            concepto: c.concepto,
            importe: Number(c.importe),
            dia: c.dia,
            cuando: c.cuando,
            activo: activo(c),
            mes: c.mes,
            anual: c.mes != null,
            pagado: pagados.has(c.id + '|' + mes),
          };
        }),
      traspaso: Number(d.traspasos[m] || 0),
      prev: prevision(d, hoy, faltaPagar),
    };
  }
  // Cobros fijos sin pagar que conviene tener presentes: los anuales con 45 días y los demás con 14.
  // Primer día de lunes a viernes que no sea 1 de enero, 1 de mayo o 1 de noviembre. Igual que primer_habil en SQL.
  function primerHabil(anio, mes) {
    for (let d = 1; ; d++) {
      const semana = new Date(Date.UTC(anio, mes - 1, d)).getUTCDay();
      if (semana && semana < 6 && !(d === 1 && [1, 5, 11].includes(mes))) return d;
    }
  }
  function activo(c) {
    return c.activo !== false;
  }
  function proximos(cobros, pagados, hoy) {
    const [a, m, d] = hoy.split('-').map(Number);
    const base = Date.UTC(a, m - 1, d);
    const lista = [];
    for (let i = 0; i < 3; i++) {
      const f = new Date(Date.UTC(a, m - 1 + i, 1));
      const mes = f.toISOString().slice(0, 7);
      const ultimo = new Date(Date.UTC(a, m + i, 0)).getUTCDate();
      cobros.filter(activo).forEach((c) => {
        const anual = c.mes != null;
        if ((anual && c.mes !== f.getUTCMonth() + 1) || pagados.has(c.id + '|' + mes)) return;
        const dia =
          c.cuando === 'habil'
            ? primerHabil(f.getUTCFullYear(), f.getUTCMonth() + 1)
            : c.dia && Math.min(c.dia, ultimo);
        const semana = c.cuando === 'semana';
        if (!anual && ((!dia && !semana) || c.importe < 20)) return;
        const vence = Date.UTC(a, m - 1 + i, dia || 1);
        if (dia && vence < base) return;
        const faltan = Math.max(0, Math.round((vence - base) / 864e5));
        if (faltan > (anual ? 45 : 14)) return;
        lista.push({ concepto: c.concepto, importe: Number(c.importe), mes, dia, semana, faltan });
      });
    }
    return lista.sort((x, y) => x.faltan - y.faltan).slice(0, 3);
  }
  function datos(mes) {
    var hoy = dia(new Date());
    mes = mes || hoy.slice(0, 7);
    return rpc('datos', { p_mes: mes }).then(function (d) {
      // Sin llave, la cuenta aún no se ha configurado: la app pide las cifras.
      return d.token ? monta(d, mes, hoy) : { nuevo: true, conCodigo: d.necesita_codigo };
    });
  }
  function luego(p, mes) {
    return p.then(function () {
      return datos(mes);
    });
  }
  return {
    prevision: prevision,
    proximos: proximos,
    datos: datos,
    sesion: function () {
      return cli()
        .auth.getSession()
        .then(function (r) {
          return r.data.session;
        });
    },
    entrar: function (m, p) {
      return cli()
        .auth.signInWithPassword({ email: m, password: p })
        .then(function (r) {
          if (r.error) throw r.error;
        });
    },
    // Devuelve true si ya queda dentro, o false si antes hay que confirmar el correo.
    async registrar(correo, contrasena) {
      const { data, error } = await cli().auth.signUp({
        email: correo,
        password: contrasena,
        options: { emailRedirectTo: aqui() },
      });
      if (error) throw error;
      // Con un correo ya registrado, Supabase no da error: responde sin identidades.
      if (data.user && data.user.identities && !data.user.identities.length)
        throw Object.assign(new Error('Ya existe'), { code: 'user_already_exists' });
      return !!data.session;
    },
    async olvido(correo) {
      const { error } = await cli().auth.resetPasswordForEmail(correo, { redirectTo: aqui() });
      if (error) throw error;
    },
    async nuevaClave(contrasena) {
      const { error } = await cli().auth.updateUser({ password: contrasena });
      if (error) throw error;
      regreso.recuperar = false;
    },
    vuelta() {
      const v = { ...regreso };
      if (v.error) history.replaceState(null, '', aqui());
      return v;
    },
    salir: function () {
      return cli().auth.signOut({ scope: 'local' });
    },
    anadir: function (g, mes) {
      var f = g.fecha === dia(new Date()) ? new Date().toISOString() : g.fecha + 'T12:00:00Z';
      return luego(
        rpc('anadir', { p_importe: g.importe, p_categoria: g.categoria, p_comercio: g.comercio, p_fecha: f }),
        mes,
      );
    },
    cambiar: function (g, mes) {
      return luego(
        rpc('cambiar', {
          p_id: g.id,
          p_importe: g.importe,
          p_categoria: g.categoria,
          p_recordar: g.recordar,
        }),
        mes,
      );
    },
    borrar: function (id, mes) {
      return luego(rpc('borrar', { p_id: id }), mes);
    },
    poner: function (q, c, i, mes) {
      return luego(rpc('poner', { p_que: q, p_cual: c, p_importe: i }), mes);
    },
    guardarCobro: (c, mes) =>
      luego(
        rpc('guardar_cobro', {
          p_id: c.id,
          p_concepto: c.concepto,
          p_importe: c.importe,
          p_mes: c.mes,
          p_cuando: c.cuando,
          p_dia: c.dia,
          p_activo: c.activo,
        }),
        mes,
      ),
    configurar: (codigo, cifras) => luego(rpc('configurar', { p_codigo: codigo, p: cifras }), ''),
    invitar: () => rpc('invitar'),
    borrarCobro: (id, mes) => luego(rpc('borrar_cobro', { p_id: id }), mes),
    marcar: (id, mesCobro, pagado, incluido, mes) =>
      luego(rpc('marcar', { p_cobro: id, p_mes: mesCobro, p_pagado: pagado, p_incluido: incluido }), mes),
    cobrar: (mesNomina, nomina, mes) => luego(rpc('cobrar', { p_mes: mesNomina, p_nomina: nomina }), mes),
    guardarAhorro: (mesNomina, importe, saca, incluido, mes) =>
      luego(
        rpc('guardar_ahorro', { p_mes: mesNomina, p_importe: importe, p_saca: saca, p_incluido: incluido }),
        mes,
      ),
    borrarAhorro: (id, mes) => luego(rpc('borrar_ahorro', { p_id: id }), mes),
    descobrar: (mesNomina, mes) => luego(rpc('descobrar', { p_mes: mesNomina }), mes),
    nuevoCodigo: function (mes) {
      return luego(rpc('nuevo_codigo'), mes);
    },
    codigoHoja: function (c, t) {
      return `// Trae a esta hoja lo que hay en la app Mis gastos. No compartas este código: lleva tu código secreto.
var MG_URL = ${JSON.stringify(c.url)}, MG_CLAVE = ${JSON.stringify(c.clave)}, MG_TOKEN = ${JSON.stringify(t)};

// Ejecuta esta función una vez.
function conectar() {
  ScriptApp.getProjectTriggers().forEach(function (x) { if (x.getHandlerFunction() === 'sincronizar') ScriptApp.deleteTrigger(x); });
  sincronizar();
  ScriptApp.newTrigger('sincronizar').timeBased().everyMinutes(5).create();
}

function sincronizar() {
  var r = UrlFetchApp.fetch(MG_URL + '/rest/v1/rpc/exportar', { method: 'post', contentType: 'application/json',
    headers: { apikey: MG_CLAVE }, payload: JSON.stringify({ token: MG_TOKEN }) });
  var d = JSON.parse(r.getContentText());
  mgEscribe_('Gastos', d.gastos.map(function (g) {
    var c = /^[=+@-]/.test(g.comercio) ? "'" + g.comercio : g.comercio;
    return [g.id, new Date(g.fecha), Number(g.importe), c, g.categoria, g.origen, g.revisar ? 'Sí' : ''];
  }), 7);
  mgEscribe_('Límites', Object.keys(d.limites).map(function (k) { return [k, Number(d.limites[k])]; }), 2);
  mgEscribe_('Cobros', d.cobros.map(function (c) { return [c.concepto, Number(c.importe), c.mes || '', c.dia || '']; }), 4);
  mgEscribe_('Traspasos', Object.keys(d.traspasos).map(function (m) { return [Number(m), Number(d.traspasos[m])]; }), 2);
  var h = hoja_('Ajustes');
  h.getDataRange().getValues().forEach(function (f, i) { if (f[0] in d.ajustes) h.getRange(i + 1, 2).setValue(Number(d.ajustes[f[0]])); });
  actualizar_();
}

function mgEscribe_(nombre, filas, columnas) {
  var h = hoja_(nombre), antes = h.getLastRow() - 1;
  if (filas.length) h.getRange(2, 1, filas.length, columnas).setValues(filas);
  if (antes > filas.length) h.getRange(filas.length + 2, 1, antes - filas.length, columnas).clearContent();
}
`;
    },
  };
})();
