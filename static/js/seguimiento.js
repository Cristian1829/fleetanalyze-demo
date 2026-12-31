/* Seguimiento: en qué va cada cosa, línea de tiempo, evolución, ayudas, búsqueda y botón «Registrar». */
'use strict';
const TIPO_SEG = { Orden: ['screwdriver-wrench', 'Órdenes'], Novedad: ['triangle-exclamation', 'Novedades'], Viaje: ['route', 'Viajes'], Cobro: ['sack-dollar', 'Cobros'], Compra: ['cart-shopping', 'Compras'], Comparendo: ['file-invoice-dollar', 'Comparendos'] };
const haceDias = (n) => (n <= 0 ? 'desde hoy' : n === 1 ? 'desde ayer' : `hace ${num(n)} días`);
const leToca = (roles) => { const l = (roles || []).map((r) => (YO.roles?.[r] || r).toLowerCase()); return l.length > 2 ? l[0] : l.join(' o '); };

/* Camino de un proceso: lo hecho con su fecha y persona, y abajo qué sigue y a quién le toca.
   l: [[nombre, fecha, quién]]; k: último paso cumplido */
function etapas(l, k, paso, { vence } = {}) {
  const dias = paso?.desde ? Math.max(0, Math.round((new Date(hoyISO()) - new Date(paso.desde.slice(0, 10))) / 864e5)) : 0, tarde = vence && vence < hoyISO(), jefes = ['admin', 'coordinador'], mio = paso?.roles?.includes(YO.rol) && (!jefes.includes(YO.rol) || paso.roles.every((r) => jefes.includes(r)));
  return `<section class="fl-camino no-imprimir" aria-label="En qué va"><ol>${l.map(([t, f, q], i) => `<li class="${i <= k ? 'hecho' : i === k + 1 ? 'sigue' : ''}" ${i === k + 1 ? 'aria-current="step"' : ''}><i>${i <= k ? icono('check') : i + 1}</i><b>${esc(t)}</b><small>${i <= k ? [f && fechaHora(f), q && esc(q)].filter(Boolean).join('<br>') : ''}</small></li>`).join('')}</ol>
  ${paso?.sigue ? `<p class="${tarde ? 'cr' : ''}">${icono('arrow-right')}<span><b>Qué sigue: ${esc(paso.sigue.toLowerCase())}.</b> ${mio ? 'Le toca a usted.' : `Le toca a: ${esc(leToca(paso.roles))}.`} Está así ${haceDias(dias)}.${vence ? ` ${tarde ? `<b>Se prometió para el ${fecha(vence)} y ya pasó.</b>` : `Prometida para el ${fecha(vence)}.`}` : ''}</span></p>` : ''}</section>`;
}

/* ---------- En qué va cada cosa */
VISTAS.seguimiento = {
  titulo: 'En qué va cada cosa', grupo: 'Inicio',
  async ver(a) {
    const todo = await leer('seguimiento'), ver = a.q.ver || '', q = (a.q._q || '').trim().toLowerCase(), tipo = a.q.tipo || '';
    const F = { '': () => true, urgentes: (x) => x.nivel === 'cr', detenidos: (x) => x.detenido, mios: (x) => x.mio }, base = todo.filter((x) => (!tipo || x.tipo === tipo) && (!q || `${x.placa} ${x.titulo} ${x.responsable}`.toLowerCase().includes(q)));
    const l = base.filter(F[ver] || F['']), n = (k) => base.filter(F[k]).length, det = todo.filter((x) => x.detenido), viejo = [...det].sort((x, y) => y.dias - x.dias)[0], sin = todo.filter((x) => x.tipo === 'Orden' && !x.responsable).length;
    const gs = agrupar(l, (x) => x.tipo).sort((x, y) => Object.keys(TIPO_SEG).indexOf(x[0]) - Object.keys(TIPO_SEG).indexOf(y[0])), nivel = (g) => ['cr', 'al', ''].map((v) => g.filter((x) => x.nivel === v).length);
    return `${lectura(todo.length ? `Hay <b>${plural(todo.length, 'asunto', 'asuntos')}</b> a medio camino${det.length ? ` y <b>${num(det.length)}</b> ${det.length === 1 ? 'necesita' : 'necesitan'} un empujón. El más viejo: ${esc(viejo.titulo)}, ${haceDias(viejo.dias)}.` : ' y ninguno está detenido.'}` : 'No hay nada a medio camino.', det.length ? 'al' : 'ok')}
    <div class="fl-kpis">${kpi('A medio camino', todo.length, 'en toda la operación')}${kpi('Urgentes o vencidos', todo.filter(F.urgentes).length, 'pasaron su fecha o no dan espera', { nivel: todo.some(F.urgentes) ? 'cr' : '' })}${kpi('Le tocan a usted', todo.filter(F.mios).length, 'según su rol')}${puede('ordenes') ? kpi('Órdenes sin responsable', sin, 'asígneles a alguien') : ''}</div>
    ${todo.length ? grafica('Dónde está detenido el trabajo', 'Asuntos abiertos de cada tema. Toque uno para ver solo esos.', barras(agrupar(todo, (x) => x.tipo).map(([t, g]) => { const [c, m, b] = nivel(g); return { t: TIPO_SEG[t][1], v: g.length, txt: num(g.length), ir: `seguimiento?tipo=${t}`, segs: [{ v: c, c: 'cr' }, { v: m, c: 'al' }, { v: b, c: '' }], globo: `${TIPO_SEG[t][1]}: ${g.length}\nUrgentes o vencidos: ${c}\nDemorados: ${m}\nA tiempo: ${b}` }; }).sort((x, y) => y.v - x.v), { fmt: num }), { i: 'list-check', ley: [['cr', 'Urgente o vencido'], ['al', 'Demorado'], ['', 'A tiempo']] }) : ''}
    ${chips('ver', [['', 'Todo', base.length], ['urgentes', 'Urgentes o vencidos', n('urgentes')], ['detenidos', 'Detenidos', n('detenidos')], ['mios', 'Me tocan a mí', n('mios')]])}
    <div class="fl-herramientas">${buscador('Buscar placa, asunto o persona')}${selector('tipo', Object.entries(TIPO_SEG).filter(([k]) => todo.some((x) => x.tipo === k)).map(([k, v]) => [k, v[1]]), 'Todos los temas')}</div>
    <div class="fl-grupos">${gs.map(([t, g], i) => { const [c, m] = nivel(g); return grupo('seg-' + t, TIPO_SEG[t][1], `<div class="fl-lista">${g.slice(0, a.estado['mas-' + t] ? 999 : 12).map(filaSeg).join('')}</div>${g.length > 12 && !a.estado['mas-' + t] ? `<div class="aire">${boton(`Ver los ${g.length}`, 'seg-mas', { id: t, clase: 'chico' })}</div>` : ''}`, { i: TIPO_SEG[t][0], abierto: i < 2 || !!tipo || !!q || !!ver, sub: plural(g.length, 'abierto', 'abiertos'), der: `${c ? pastilla(plural(c, 'urgente', 'urgentes'), 'cr') : ''}${m ? pastilla(plural(m, 'demorado', 'demorados'), 'al') : ''}${!c && !m ? pastilla('A tiempo', 'ok') : ''}` }); }).join('') || tarjeta('', vacio(ver || tipo || q ? 'Nada con esos filtros' : 'Todo está cerrado'))}</div>`;
  },
};
const filaSeg = (x) => `<button type="button" class="fl-item fl-seg ${x.nivel}" data-ir="${esc(x.enlace)}"><div><b>${x.placa ? `<span class="fl-placa">${esc(x.placa)}</span> ` : ''}${esc(x.titulo)}</b><small>${esc(x.sigue)}${x.responsable ? `, a cargo de ${esc(x.responsable)}` : `, le toca a ${esc(leToca(x.roles))}`}${x.valor ? `, ${pesos(x.valor)}` : ''}</small></div><span class="d">${pastilla(x.etapa, '')}<small class="${x.nivel}">${x.vence ? (x.tarde ? `venció el ${fecha(x.vence)}` : `hasta el ${fecha(x.vence)}`) : haceDias(x.dias)}</small></span>${icono('chevron-right')}</button>`;
ACC['seg-mas'] = (t) => { actual.estado['mas-' + t] = 1; recargar(); };

/* ---------- Inicio: por dónde empezar */
const HACER = { Documentos: 'Renovar', Mantenimiento: 'Crear la orden', Novedades: 'Decidir', Órdenes: 'Abrir la orden', Checklist: 'Hacerlo', Bodega: 'Ver qué falta', Compras: 'Revisar', Viajes: 'Abrir el viaje', Cartera: 'Ver el cobro', Presupuesto: 'Ver el gasto', Combustible: 'Revisar', Lecturas: 'Poner la lectura', Comparendos: 'Ver y pagar', 'Seguridad vial': 'Ver' };
/* Primero lo que pone en riesgo a la gente o detiene un vehículo; después la plata */
const ORDEN_EMPIECE = ['Novedades', 'Viajes', 'Documentos', 'Mantenimiento', 'Órdenes', 'Checklist', 'Comparendos', 'Cartera'];
function empiece(todas) {
  const pos = (x) => (ORDEN_EMPIECE.indexOf(x.tipo) + 1 || 99), l = [...todas].sort((x, y) => pos(x) - pos(y));
  const vistos = new Set(), tres = [...l.filter((x) => x.nivel === 'cr' && !vistos.has(x.tipo) && vistos.add(x.tipo)), ...l.filter((x) => x.nivel !== 'cr' && !vistos.has(x.tipo) && vistos.add(x.tipo))].slice(0, 3);
  return tres.length ? tarjeta('Empiece por aquí', `<div class="fl-empiece">${tres.map((x, i) => `<button type="button" class="${x.nivel}" data-ir="${esc(x.enlace)}"><i class="n">${i + 1}</i><span><small>${esc(x.tipo)}</small><b>${esc(x.titulo)}</b><small>${esc(x.detalle[0]?.toUpperCase() + x.detalle.slice(1))}</small></span><em>${HACER[x.tipo] || 'Abrir'} ${icono('arrow-right')}</em></button>`).join('')}</div>`, { i: 'flag', acciones: boton('En qué va cada cosa', 'ir', { i: 'list-check', id: 'seguimiento', clase: 'chico' }) }) : '';
}
function primerosPasos(l) {
  const hechos = l?.filter((x) => x.hecho).length;
  let oculto = false; try { oculto = localStorage.getItem('flota-pasos-' + YO.id) === '1'; } catch { /* sin memoria */ }
  if (!l || hechos === l.length || oculto) return '';
  return tarjeta(`Primeros pasos: ${hechos} de ${l.length} listos`, `<p class="fl-que">Con esto completo, la app avisa sola lo que se vence y lo que toca hacer.</p><div class="fl-lista">${l.map((x) => `<button type="button" class="fl-item ${x.hecho ? 'ok' : ''}" data-ir="${x.ir}">${icono(x.hecho ? 'circle-check' : 'circle')}<div><b>${esc(x.t)}</b><small>${esc(x.detalle)}</small></div>${icono('chevron-right')}</button>`).join('')}</div>`, { i: 'shoe-prints', acciones: boton('Ocultar', 'pasos-ocultar', { clase: 'chico' }) });
}
ACC['pasos-ocultar'] = () => { try { localStorage.setItem('flota-pasos-' + YO.id, '1'); } catch { /* sin memoria */ } recargar(); };

/* ---------- Línea de tiempo de un vehículo */
async function lineaTiempo(v) {
  const l = await leer(`vehiculos/${v.id}/linea`), t = actual.q.que || '', g = l.filter((x) => !t || x.tipo === t), T = agrupar(l, (x) => x.tipo), n = +(actual.estado.linea || 60), ano = l.filter((x) => x.fecha >= masDias(hoyISO(), -365)), f = ano.filter((x) => x.tipo === 'Fallas').length;
  return `${lectura(`En los últimos 12 meses: <b>${plural(ano.filter((x) => x.tipo === 'Taller').length, 'visita', 'visitas')} al taller</b> y <b>${plural(f, 'falla reportada', 'fallas reportadas')}</b>. Lo más reciente está arriba.`)}
  ${chips('que', [['', 'Todo', l.length], ...T.map(([k, x]) => [k, k, x.length])])}
  ${tarjeta('', agrupar(g.slice(0, n), (x) => x.fecha.slice(0, 7)).map(([m, x]) => `<h3 class="fl-mes">${nombreMes(m)}</h3><ol class="fl-linea">${x.map((e) => `<li class="${e.nivel}"><time>${fecha(e.fecha)}</time><div><small>${esc(e.tipo)}</small>${e.enlace ? `<button type="button" class="fl-enlace" data-ir="${esc(e.enlace)}">${esc(e.titulo)}</button>` : `<b>${esc(e.titulo)}</b>`}${e.detalle ? `<small>${esc(e.detalle)}</small>` : ''}</div>${e.valor ? `<span>${pesos(e.valor)}</span>` : ''}</li>`).join('')}</ol>`).join('') || vacio('Todavía no ha pasado nada', '', 'clock-rotate-left'))}
  ${g.length > n ? `<div class="fl-acciones">${boton('Ver más atrás', 'linea-mas', { i: 'clock-rotate-left' })}</div>` : ''}`;
}
ACC['linea-mas'] = () => { actual.estado.linea = (actual.estado.linea || 60) + 100; recargar(); };

/* ---------- Un mes por dentro: se abre al tocar una columna */
ACC.mes = async (mes, b) => {
  const id = +b.dataset.v || null, l = (await leer('costos/detalle?mes=' + mes)).filter((x) => !id || x.vehiculo_id === id), solo = b.closest('.fl-tarjeta')?.querySelector('h2')?.textContent.includes('combustible') ? 'Combustible' : '', x = solo ? l.filter((y) => y.categoria === solo) : l;
  const tot = sumar(x, (y) => y.valor), por = (k) => agrupar(x, (y) => y[k] || '—').map(([t, g]) => ({ t, v: sumar(g, (y) => y.valor), g })).sort((y, z) => z.v - y.v), con = (y) => ({ t: y.t, v: y.v, sub: `${num((y.v / tot) * 100)} %` });
  ventana(`${nombreMes(mes)}: ${pesos(tot)}`, tot ? `${solo ? '' : `<h3>En qué se fue</h3>${barras(por('categoria').filter((y) => y.v > 0).map(con), { fmt: corto })}`}
    ${id ? '' : `<h3>Vehículos que más costaron</h3>${barras(por('placa').slice(0, 8).map((y) => ({ ...con(y), globo: [y.t, ...agrupar(y.g, (z) => z.categoria).map(([k, z]) => `${k}: ${pesos(sumar(z, (w) => w.valor))}`)].join('\n') })), { fmt: corto })}`}
    <h3>Los gastos más grandes</h3>${tabla([{ t: 'Fecha', a: '20%', v: (y) => fecha(y.fecha) }, ...(id ? [] : [{ t: 'Vehículo', a: '18%', clase: 'placa', v: (y) => esc(y.placa || '—') }]), { t: 'Gasto', v: (y) => `${esc(y.categoria)}<small>${esc(y.sub || '')}</small>` }, { t: 'Valor', a: '24%', der: 1, v: (y) => pesos(y.valor) }], x.slice(0, 15))}` : vacio('Sin gastos en este mes'));
};

/* ---------- ¿Vamos mejorando? Un número por mes con su meta. bueno: 1 si subir es bueno, -1 si es malo */
function evolutiva(meses, k, fmt, meta, bueno, fdif = fmt) {
  const l = meses.map((m, i) => ({ ...m, i, v: m[k] })), d = l.filter((m) => m.v != null);
  if (d.length < 2) return vacio('Todavía no hay meses suficientes', 'Aparece cuando haya al menos dos con datos.', 'chart-line');
  const vals = d.map((m) => m.v).concat(meta ?? []), mn = Math.min(...vals), mx = Math.max(...vals), ho = (mx - mn) * 0.18 || 1, a = mn - ho, b = mx + ho, x = (i) => ((i + 0.5) / l.length) * 100, y = (v) => 100 - ((v - a) / (b - a)) * 100, cumple = (v) => meta == null || (v - meta) * bueno >= 0;
  const tramos = []; l.forEach((m) => { if (m.v == null) tramos.push([]); else (tramos.at(-1) || (tramos.push([]), tramos.at(-1))).push(m); });
  const ult = d.at(-1).mes === hoyISO().slice(0, 7) && d.length > 2 ? d.at(-2) : d.at(-1), antes = d.filter((m) => m.i < ult.i).slice(-3), pro = sumar(antes, (m) => m.v) / antes.length, dif = ult.v - pro, igual = Math.abs(dif) < Math.max(0.5, Math.abs(pro) * 0.02), bien = dif * bueno > 0;
  return `<div class="fl-evo-cabeza"><b>${fmt(ult.v)}</b><span>en ${nombreMes(ult.mes).split(' ')[0].toLowerCase()}</span>${pastilla(igual ? 'Sigue igual' : bien ? 'Mejorando' : 'Empeorando', igual ? '' : bien ? 'ok' : 'cr')}</div>
  <p class="fl-ayuda">${igual ? 'Parecido al' : `${fdif(Math.abs(dif))} ${dif > 0 ? 'más' : 'menos'} que el`} promedio de los ${antes.length === 1 ? 'meses anteriores' : `${antes.length} meses anteriores`} (${fmt(pro)}).${meta == null ? '' : ` La meta es ${bueno > 0 ? 'al menos' : 'máximo'} ${fmt(meta)}: <b>${cumple(ult.v) ? 'se cumple' : 'todavía no se cumple'}</b>.`}</p>
  <div class="fl-evo"><svg viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true">${meta == null ? '' : `<line class="meta" x1="0" x2="100" y1="${y(meta)}" y2="${y(meta)}"/>`}${tramos.map((t) => `<polyline points="${t.map((m) => `${x(m.i)},${y(m.v)}`).join(' ')}"/>`).join('')}</svg>${meta == null ? '' : `<em style="top:${y(meta)}%">Meta ${fmt(meta)}</em>`}
  ${d.map((m) => `<i tabindex="0" class="${meta == null ? '' : cumple(m.v) ? 'ok' : 'cr'}" style="left:${x(m.i)}%;top:${y(m.v)}%" data-globo="${esc(`${nombreMes(m.mes)}${m.mes === hoyISO().slice(0, 7) ? ' (hasta hoy)' : ''}: ${fmt(m.v)}${meta == null ? '' : `\n${cumple(m.v) ? 'Cumple' : 'No cumple'} la meta`}`)}"></i>`).join('')}</div>
  <div class="fl-evo-meses" aria-hidden="true">${l.map((m) => `<span>${MESES[+m.mes.slice(5, 7) - 1]}</span>`).join('')}</div>
  <details class="fl-ver-datos no-imprimir"><summary>Ver los datos</summary>${tabla([{ t: 'Mes', v: (m) => nombreMes(m.mes) }, { t: 'Valor', der: 1, v: (m) => fmt(m.v) }], [...d].reverse())}</details>`;
}
async function evolucion() {
  const { meses, metas } = await leer('tendencias'), pct = (v) => num(v, 1) + ' %', pts = (v) => num(v, 1) + ' puntos';
  return `${lectura('Cada gráfica muestra los últimos 12 meses completos, sin importar las fechas de arriba. El punto verde cumple la meta y el rojo no. Las metas se cambian en Configuración, Ajustes.')}<div class="fl-dos">
  ${grafica('Vehículos disponibles', 'De cada 100 días, cuántos pudo trabajar la flota. Mientras más alto, mejor.', evolutiva(meses, 'disponibilidad', pct, metas.disponibilidad, 1, pts), { i: 'truck' })}
  ${grafica('Lo que cuesta cada kilómetro', 'Pesos por kilómetro de toda la flota, sin tráileres. Mientras más bajo, mejor.', evolutiva(meses, 'por_km', pesos, null, -1), { i: 'road' })}
  ${grafica('Mantenimiento por daños', 'De cada $100 de mantenimiento, cuántos se fueron en daños y no en prevenir. Mientras más bajo, mejor.', evolutiva(meses, 'correctivo', pct, metas.correctivo, -1, pts), { i: 'wrench' })}
  ${grafica('Checklist hechos', 'De cada 100 días trabajados, en cuántos se hizo el checklist. Mientras más alto, mejor.', evolutiva(meses, 'checklist', pct, metas.checklist, 1, pts), { i: 'clipboard-check' })}</div>`;
}

/* ---------- Registrar desde cualquier pantalla */
const queRegistrar = () => [['Una falla o novedad', 'triangle-exclamation', 'rapido', 'novedades', 'novedades'], ['Un checklist', 'clipboard-check', 'ir', 'hacer-checklist', 'checklist'], ['Un tanqueo', 'gas-pump', 'rapido', 'combustible', 'combustible'], ['El kilometraje', 'gauge-high', 'rapido', 'mediciones', 'mediciones'],
  ['Una orden de trabajo', 'screwdriver-wrench', 'orden-nueva', '', 'ordenes'], ['Un viaje', 'route', 'viaje-nuevo', '', 'viajes'], ['Un documento', 'file-lines', 'nuevo', 'documentos', 'documentos'], ['Un gasto o ingreso', 'receipt', 'nuevo', 'gastos', 'gastos'], ['Un comparendo', 'file-invoice-dollar', 'nuevo', 'comparendos', 'gastos'], ['Una compra', 'cart-shopping', 'compra-nueva', '', 'compras']].filter((x) => YO.rol !== 'conductor' && puede(x[4], 1));
ACC.registrar = () => ventana('¿Qué quiere registrar?', `<div class="fl-registrar">${queRegistrar().map(([t, i, acc, id]) => `<button type="button" data-acc="reg-abrir" data-que="${acc}" data-id="${id}">${icono(i)}<span>${t}</span></button>`).join('')}</div>`);
ACC['reg-abrir'] = (id, b) => { b.closest('.fl-modal').remove(); return ACC[b.dataset.que](id || undefined, b); };

/* ---------- Buscar en todo */
ACC.buscar = () => {
  let n = 0;
  ventana('Buscar', '<input type="search" class="fl-control" id="b-todo" placeholder="Placa, conductor, orden, viaje o cliente" aria-label="Qué busca" autocomplete="off"><div id="b-res" class="fl-lista"><p class="fl-ayuda">Escriba al menos dos letras o números.</p></div>', { alAbrir(f) {
    const buscar = async () => {
      const q = $('#b-todo', f).value.trim(), m = ++n, c = $('#b-res', f);
      if (q.length < 2) { c.innerHTML = '<p class="fl-ayuda">Escriba al menos dos letras o números.</p>'; return; }
      const pedir = (mod, r) => (puede(mod) ? leer(r).catch(() => []) : []), t = q.toLowerCase();
      const [v, o, k, w] = await Promise.all([opciones('vehiculos').catch(() => []), pedir('ordenes', 'ordenes?' + qs({ _q: q })), pedir('terceros', 'conductores'), pedir('viajes', 'viajes?' + qs({ _q: q }))]);
      if (m !== n) return;
      const men = MENU.flatMap(([, l]) => l).filter((x) => enElMenu(x[3]) && x[1].toLowerCase().includes(t));
      const r = [['Vehículos', v.filter((x) => x.t.toLowerCase().includes(t)).map((x) => ['vehiculo/' + x.id, x.t, x.tipo, 'truck'])], ['Personas', k.filter((x) => `${x.nombre} ${x.documento}`.toLowerCase().includes(t)).map((x) => ['conductor/' + x.id, x.nombre, x.cargo || 'Conductor', 'id-card'])],
        ['Órdenes', o.map((x) => ['orden/' + x.id, `OT-${x.id}, ${x.placa}`, `${NOMBRE_ESTADO[x.estado] || x.estado}: ${x.descripcion}`, 'screwdriver-wrench'])], ['Viajes', w.map((x) => ['viaje/' + x.id, `Viaje ${x.id}, ${x.placa}`, `${x.estado}: ${x.ruta || 'sin ruta'}, ${x.cliente || 'sin cliente'}`, 'route'])], ['Pantallas', men.map((x) => [x[0], x[1], 'Abrir esta parte de la app', x[2]])]].filter(([, l]) => l.length);
      c.innerHTML = r.map(([g, l]) => `<h3>${g}</h3>${l.slice(0, 6).map(([e, a, b, i]) => `<button type="button" class="fl-item" data-acc="cerrar-ir" data-id="${esc(e)}">${icono(i)}<div><b>${esc(a)}</b><small>${esc(b || '')}</small></div>${icono('chevron-right')}</button>`).join('')}`).join('') || vacio(`Nada con «${q}»`, 'Pruebe con la placa, el nombre o el número.', 'magnifying-glass');
    };
    let t; $('#b-todo', f).addEventListener('input', () => { clearTimeout(t); t = setTimeout(buscar, 300); });
    f.addEventListener('submit', () => $('#b-res .fl-item', f)?.click());
  } });
};
document.addEventListener('keydown', (e) => { if (e.key === '/' && YO && YO.rol !== 'conductor' && !$('.fl-modal') && !e.target.closest('input,textarea,select')) { e.preventDefault(); ACC.buscar(); } });

/* ---------- Cuentas del menú y refresco solo: la pantalla no se mueve si alguien está escribiendo o eligiendo */
async function contar() {
  if (!YO || YO.rol === 'conductor') return;
  const d = await leer('pendientes').catch(() => null);
  if (d) Object.entries(d).forEach(([k, [n, g]]) => $$(`[data-conteo="${k}"]`).forEach((x) => { x.textContent = g || n || ''; x.classList.toggle('alerta', g > 0); x.title = g ? `${g} urgentes o vencidos de ${n}` : `${n} abiertos`; }));
}
const REFRESCA = ['inicio', 'seguimiento', 'ordenes', 'novedades', 'viajes', 'compras', 'orden', 'viaje', 'compra'];
let _contado = 0;
addEventListener('hashchange', () => { if (Date.now() - _contado > 15000) { _contado = Date.now(); contar(); } });
setInterval(() => {
  if (!YO || YO.debe_cambiar || document.hidden || !navigator.onLine || $('.fl-modal')) return;
  contar();
  if (REFRESCA.includes(actual.vista) && !document.activeElement?.matches('input,select,textarea') && !$('#contenido input:checked') && !String(getSelection()) && !$('.fl-globo')) recargar();
}, 60000);

/* ---------- Ayuda de cada pantalla, en palabras de todos los días */
const PALABRAS = {
  'Novedad': 'Algo que está mal o raro en un vehículo. La reporta el conductor o sale del checklist.', 'Orden de trabajo (OT)': 'El papel que dice qué se le va a hacer a un vehículo, quién lo hace y cuánto cuesta.', 'Preventivo': 'Mantenimiento que se hace antes de que se dañe.', 'Correctivo': 'Arreglar algo que ya se dañó. Suele costar más y dejar el carro parado.',
  'Plan de rutinas': 'Varias rutinas que se turnan en las mismas paradas: pequeña, mediana, pequeña, grande.', 'Disponibilidad': 'De cada 100 días, cuántos pudo trabajar el vehículo.', 'Liquidar': 'Cerrar las cuentas del viaje: anticipos, gastos y comisión del conductor.', 'Cartera': 'Fletes que los clientes todavía deben.', 'Mora': 'Días que pasaron después del plazo para pagar.', 'Costo por kilómetro': 'Todo lo gastado dividido por los kilómetros recorridos.',
  'Mínimo': 'La cantidad de un repuesto que siempre debería haber en la bodega.', 'PESV': 'Plan Estratégico de Seguridad Vial.', 'Inmoviliza': 'Que el vehículo no puede salir hasta que se arregle.',
};
const AYUDA = {
  inicio: ['Lo primero que hay que ver en el día.', ['Mire «Empiece por aquí»: son los tres asuntos más importantes.', 'Toque uno y la app lo lleva a donde se resuelve.', 'Al resolverlo, desaparece solo de la lista.'], ['Disponibilidad', 'Novedad']],
  seguimiento: ['Todo lo que empezó y no ha terminado, con lo que sigue y a quién le toca.', ['El rojo está vencido o es urgente. El amarillo lleva más días de lo normal.', '«Me tocan a mí» deja solo lo que le corresponde a su rol.', 'Toque un renglón para abrirlo y dar el paso que sigue.'], ['Orden de trabajo (OT)', 'Liquidar', 'Mora']],
  vehiculos: ['Todos los vehículos, su estado y su salud de 0 a 100.', ['Toque una placa para ver su ficha completa.', 'En la ficha, «Todo lo que ha pasado» cuenta su historia en orden.', 'La salud baja por fallas, documentos y mantenimientos vencidos.'], ['Inmoviliza']],
  novedades: ['Las fallas reportadas que esperan una decisión.', ['Marque una o varias del mismo vehículo.', 'Cree una orden para arreglarlas, únalas si están repetidas o diga cómo se resolvieron.', 'Al terminar la orden, la novedad queda solucionada sola.'], ['Novedad', 'Orden de trabajo (OT)', 'Inmoviliza']],
  ordenes: ['Los trabajos del taller, desde que se piden hasta que se cierran.', ['Se crea la orden con sus trabajos y repuestos.', 'Un administrador o coordinador la aprueba.', 'El taller hace el trabajo y devuelve el vehículo.', 'Se revisan los costos y se cierra.'], ['Preventivo', 'Correctivo', 'Orden de trabajo (OT)']],
  programacion: ['Qué mantenimiento le toca a cada vehículo y cuándo.', ['La fecha se calcula con lo que el vehículo anda cada día y con los meses.', 'Cuando toque, cree la orden desde aquí.', 'Al terminarla, la app programa la siguiente sola.'], ['Plan de rutinas', 'Preventivo']],
  existencias: ['Qué repuestos hay, cuáles faltan y cuánto comprar.', ['El rojo ya se acabó y se necesita.', '«Crear la solicitud de compra» la llena sola con lo que falta.', 'En «Inventario físico» se corrige lo que hay contando de verdad.'], ['Mínimo']],
  compras: ['Las compras, desde que se piden hasta que llegan.', ['Se crea la solicitud y se ponen las cotizaciones.', 'Se elige una y se aprueba.', 'Al recibir, los repuestos entran solos a la bodega.'], ['Mínimo']],
  viajes: ['Los viajes y si dejaron ganancia.', ['Programe el viaje: la app revisa si el vehículo y el conductor pueden salir.', 'Dé la salida y, al volver, registre la llegada.', 'Liquide para cerrar las cuentas con el conductor.', 'El flete queda en «Fletes por cobrar» hasta que paguen.'], ['Liquidar', 'Cartera']],
  cartera: ['Quién debe, cuánto y desde cuándo.', ['El color muestra qué tan vieja es la deuda.', 'Abra el viaje y registre el pago cuando llegue.'], ['Cartera', 'Mora']],
  combustible: ['Cuánto se gasta y si algún vehículo gasta de más.', ['Cada tanqueo se compara con lo que ese mismo vehículo rinde normalmente.', 'Una alerta es para revisar, no es una prueba de robo.'], []],
  checklist: ['La revisión antes de salir, día por día.', ['Verde: hecho y bien. Rojo: hecho y rechazado. «No»: trabajó sin checklist.', 'Lo que sale mal crea la novedad sola.'], ['Novedad']],
  indicadores: ['Cuánto cuesta la flota, cuánto deja y si va mejor.', ['Elija el periodo. Se compara con los mismos días de antes.', 'Toque una columna para ver en qué se fue la plata ese mes.', '«¿Vamos mejorando?» muestra 12 meses contra la meta.'], ['Costo por kilómetro', 'Disponibilidad', 'Correctivo']],
  presupuesto: ['Lo que pensaba gastar contra lo que lleva.', ['Defina el valor de cada tipo de gasto por mes.', 'En amarillo va por encima del 90 % y en rojo ya se pasó.'], []],
  reemplazo: ['Qué vehículos ya cuesta más mantener que cambiar.', ['Compara el mantenimiento de un año con lo que vale hoy el vehículo.', 'Necesita la fecha y el valor de compra en la ficha.'], []],
  documentos: ['Los papeles de cada vehículo y persona, y cuándo vencen.', ['Al renovar, registre el nuevo: el viejo queda guardado como reemplazado.', 'Si un documento que impide operar se vence, el vehículo no puede salir.'], ['Inmoviliza']],
  comparendos: ['Las multas y hasta cuándo se pueden pagar con descuento.', ['Ponga la fecha de notificación para calcular el descuento.', 'Regístrelo como pagado cuando lo pague.'], []],
  pesv: ['Los números de seguridad vial que pide la norma.', ['La app calcula los que salen de sus datos.', 'En los demás dice qué dato falta.'], ['PESV']],
  calendario: ['Vencimientos, mantenimientos, cobros y festivos en un mes.', ['Toque un día para ver el detalle.'], []],
  conductores: ['Las personas, su licencia y cómo van.', ['Toque un nombre para ver sus viajes, comparendos y documentos.'], []],
};
Object.assign(AYUDA, { vehiculo: AYUDA.vehiculos, orden: AYUDA.ordenes, viaje: AYUDA.viajes, compra: AYUDA.compras, conductor: AYUDA.conductores });
function pintarAyuda() { $('#ayuda-boton').hidden = YO.rol === 'conductor' || !AYUDA[actual.vista]; }
ACC.ayuda = () => { const [para, pasos, p] = AYUDA[actual.vista]; ventana(`¿Cómo funciona? ${$('#ruta-seccion').textContent}`, `<p><b>${esc(para)}</b></p><ol class="fl-ayuda-pasos">${pasos.map((x) => `<li>${esc(x)}</li>`).join('')}</ol>${p.length ? `<h3>Qué quiere decir</h3><dl class="fl-palabras">${p.map((x) => `<dt>${esc(x)}</dt><dd>${esc(PALABRAS[x])}</dd>`).join('')}</dl>` : ''}`, { angosta: true }); };
