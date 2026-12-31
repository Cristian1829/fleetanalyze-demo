/* Inicio, vehículos, ficha del vehículo y vista genérica de catálogos. */
'use strict';

/* ---------- Inicio */
const TIPO_ALERTA = { Documentos: ['file-circle-exclamation', 'documentos'], Mantenimiento: ['calendar-xmark', 'programacion'], Novedades: ['triangle-exclamation', 'novedades'], Órdenes: ['screwdriver-wrench', 'ordenes'], Checklist: ['list-check', 'checklist'], Bodega: ['boxes-stacked', 'existencias'],
  Compras: ['cart-shopping', 'compras'], Viajes: ['route', 'viajes'], Cartera: ['sack-dollar', 'cartera'], Presupuesto: ['bullseye', 'presupuesto'], Combustible: ['gas-pump', 'combustible'], Lecturas: ['gauge-high', 'cat/mediciones'], Comparendos: ['file-invoice-dollar', 'comparendos'], 'Seguridad vial': ['shield-halved', 'pesv'] };
VISTAS.inicio = {
  titulo: 'Qué atender hoy', grupo: 'Inicio',
  async ver(a) {
    if (YO.rol === 'conductor') return inicioConductor();
    const d = await leer('tablero'), op = d.estados.Disponible || 0, viaje = d.estados['En viaje'] || 0, taller = d.estados['En taller'] || 0, no = d.estados['No puede operar'] || 0;
    if (!d.flota) return tarjeta('Empiece por su flota', vacio('Todavía no hay vehículos', 'Regístrelos uno por uno o cárguelos desde Excel.', 'truck') + `<div class="fl-acciones" style="justify-content:center">${puede('vehiculos', 1) ? boton('Registrar vehículo', 'nuevo', { i: 'plus', id: 'vehiculos', clase: 'principal' }) + boton('Cargar desde Excel', 'importar', { i: 'file-import', id: 'vehiculos' }) : ''}</div>`);
    const graves = d.alertas.filter((x) => x.nivel === 'cr').length, avisos = d.alertas.length - graves, ver = a.q.ver || '', n = (l) => l.filter((x) => x.nivel === 'cr').length;
    const lista = d.alertas.filter((x) => !ver || (ver === 'urgentes') === (x.nivel === 'cr')), tipos = agrupar(lista, (x) => x.tipo).sort((x, y) => n(y[1]) - n(x[1]) || y[1].length - x[1].length);
    const abiertas = sumar(Object.values(d.ordenes), (x) => x), mes = d.meses?.at(-1), pres = d.presupuesto?.filter((p) => p.plan), peores = d.salud.filter((x) => x.indice < 80).slice(0, 6);
    return `${primerosPasos(d.pasos)}${empiece(d.alertas)}<div class="fl-kpis">
      ${kpi('Listos para operar', `${op + viaje} de ${d.flota}`, `${taller + no} detenidos`, { ir: 'vehiculos' })}
      ${d.disponibilidad != null ? kpi('Disponibilidad', num(d.disponibilidad, 1) + ' %', 'promedio en 30 días', { ir: 'indicadores' }) : ''}
      ${kpi('Novedades por decidir', d.novedades, 'reportes sin atender', { ir: 'novedades' })}
      ${kpi('Órdenes abiertas', abiertas, d.ordenes.Preorden === 1 ? '1 espera aprobación' : `${d.ordenes.Preorden || 0} esperan aprobación`, { ir: 'ordenes' })}
      ${mes ? kpi('Gasto del mes', corto(mes.total), 'hasta hoy', { ir: 'indicadores' }) : ''}</div>
    <div class="fl-principal-lado">
      ${tarjeta('Qué atender hoy', `${lectura(graves ? `<b>${plural(graves, 'asunto urgente', 'asuntos urgentes')}</b> y ${plural(avisos, 'aviso', 'avisos')}, agrupados por tema. Toque uno para resolverlo.` : avisos ? `Nada urgente: ${plural(avisos, 'aviso', 'avisos')} para programar con tiempo.` : 'Todo al día.', graves ? 'cr' : avisos ? 'al' : 'ok')}
        ${d.alertas.length ? `<div style="margin:12px 0">${chips('ver', [['', 'Todo', d.alertas.length], ['urgentes', 'Urgentes', graves], ['avisos', 'Avisos', avisos]])}</div>` : ''}
        <div class="fl-grupos">${tipos.map(([t, l], i) => { const g = n(l), [ic, r] = TIPO_ALERTA[t] || ['bell', 'inicio']; return grupo('al-' + t, t, `<div class="fl-lista">${l.slice(0, 6).map((x) => `<button type="button" class="fl-item ${x.nivel}" data-ir="${esc(x.enlace)}"><div><b>${esc(x.titulo)}</b><small>${esc(x.detalle[0]?.toUpperCase() + x.detalle.slice(1))}</small></div>${icono('chevron-right')}</button>`).join('')}</div>${l.length > 6 ? `<div class="aire">${boton(`Ver todo en ${t.toLowerCase()} (${l.length})`, 'ir', { id: r, clase: 'chico' })}</div>` : ''}`,
      { i: ic, abierto: i < 2, der: `${g ? pastilla(plural(g, 'urgente', 'urgentes'), 'cr') : ''}${l.length - g ? pastilla(plural(l.length - g, 'aviso', 'avisos'), 'al') : ''}` }); }).join('')}</div>`, { i: 'bell' })}
      <div class="fl-col">
      ${grafica('Cómo está la flota hoy', `Los ${d.flota} vehículos activos según su estado. Toque un color para verlos.`, reparto([{ t: 'Disponibles', v: op, c: 'ok', ir: 'vehiculos?estado=Disponible' }, { t: 'En viaje', v: viaje, c: '', ir: 'vehiculos?estado=En viaje' }, { t: 'En taller', v: taller, c: 'al', ir: 'vehiculos?estado=En taller' }, { t: 'No pueden operar', v: no, c: 'cr', ir: 'vehiculos?estado=No puede operar' }]), { i: 'truck' })}
      ${d.meses ? grafica('Gasto por mes', 'Todo lo que costó la flota cada mes, en pesos. Toque un mes para ver en qué se fue.', columnas(d.meses, [{ k: 'total', t: 'Gasto', c: 's1' }], { linea: promedio(d.meses, 'total'), extra: desgloseMes, acc: 'mes' }), { acciones: boton('¿Vamos mejorando?', 'ir', { i: 'arrow-trend-up', id: 'indicadores?_tab=evolucion', clase: 'chico' }) }) : ''}
      ${pres?.length ? grafica('Presupuesto de este mes', 'Qué parte del presupuesto de cada gasto ya se usó. La línea punteada es el 100 %.', avances(pres.map((x) => ({ t: x.categoria, v: x.real, plan: x.plan, ir: 'presupuesto' }))), { i: 'bullseye' }) : ''}
      ${peores.length ? tarjeta('Vehículos que más atención necesitan', `<p class="fl-que">Índice de salud de 0 a 100: baja por fallas, documentos y mantenimientos vencidos.</p><div class="fl-lista">${peores.map((x) => `<button type="button" class="fl-item" data-ir="vehiculo/${x.id}"><div><b class="fl-placa">${esc(x.placa)}</b><small>${esc(x.motivos.slice(0, 2).map((m) => m.texto).join(', '))}</small></div>${salud(x)}</button>`).join('')}</div>`, { i: 'heart-pulse' }) : ''}</div></div>`;
  },
};
const CATEGORIAS = ['Combustible', 'Mantenimiento', 'Viajes', 'Documentos y seguros', 'Otros gastos'];
const desgloseMes = (m) => CATEGORIAS.filter((k) => m[k]).map((k) => `· ${k}: ${pesos(m[k])}`);

async function inicioConductor() {
  const placa = decodeURIComponent(location.pathname.split('/v/')[1] || '');
  const v = (await opciones('vehiculos')).find((x) => (placa ? x.t === placa : x.conductor_id === YO.personal_id));
  /* Deja listo el checklist por si se pierde la señal */
  leer('checklists/formatos').catch(() => {});
  return `${v ? lectura(`Vehículo <b>${esc(v.t)}</b>, ${num(v.odometro)} ${esc(v.medida)}`) : lectura('No tiene un vehículo asignado. Puede elegirlo en cada formulario.', 'al')}${accionesVehiculo(v?.id)}`;
}
const accionesVehiculo = (id = '') => `<div class="fl-acciones-grandes">
  <button type="button" class="fl-grande" data-ir="hacer-checklist?vehiculo=${id}">${icono('list-check')}Hacer checklist</button>
  <button type="button" class="fl-grande" data-acc="rapido" data-id="novedades" data-v="${id}">${icono('triangle-exclamation')}Reportar una novedad</button>
  <button type="button" class="fl-grande" data-acc="rapido" data-id="combustible" data-v="${id}">${icono('gas-pump')}Registrar combustible</button>
  <button type="button" class="fl-grande" data-acc="rapido" data-id="mediciones" data-v="${id}">${icono('gauge-high')}Registrar kilometraje</button></div>`;
/* Registro rápido que también funciona sin señal */
ACC.rapido = async (ent, b) => {
  const e = YO.catalogos[ent], uuid = nuevoUuid();
  const campos = e.campos.filter((f) => !f.oculto && !(YO.rol === 'conductor' && ['conductor_id', 'reinicio'].includes(f.n)));
  formulario(`Registrar ${e.uno}`, campos, { vehiculo_id: b.dataset.v || undefined, conductor_id: YO.personal_id ?? undefined }, async (d) => {
    if (YO.rol === 'conductor') d.conductor_id = YO.personal_id;
    const nom = `${e.uno[0].toUpperCase() + e.uno.slice(1)} del ${fecha(d.fecha)}`;
    const r = await enviarOGuardar('e/' + ent, { ...d, uuid }, nom);
    avisar(r.guardado ? 'Sin señal: quedó guardado en este equipo y se enviará solo.' : 'Registro guardado.', r.guardado ? 'al' : 'ok');
    if (!r.guardado) { olvidarOpciones(); recargar(); }
  });
};

/* ---------- Vehículos */
VISTAS.vehiculos = {
  titulo: 'Vehículos', grupo: 'Flota',
  acciones: () => (puede('vehiculos', 1) ? boton('Vehículo', 'nuevo', { i: 'plus', id: 'vehiculos', clase: 'principal' }) : ''),
  async ver(a) {
    const est = a.q.estado || '', todos = await leer('vehiculos?' + qs({ _q: a.q._q, _todos: est === 'De baja' ? 1 : '' })), n = (e) => todos.filter((v) => v.estado === e).length;
    const l = todos.filter((v) => (est ? v.estado === est : v.estado !== 'De baja')), orden = YO.catalogos.vehiculos.campos.find((f) => f.n === 'tipo').op;
    const tipos = agrupar(l, (v) => v.tipo).sort((x, y) => orden.indexOf(x[0]) - orden.indexOf(y[0]));
    return `${chips('estado', [['', 'Todos', est === 'De baja' ? null : todos.length], ...['Disponible', 'En viaje', 'En taller', 'No puede operar'].map((e) => [e, e, est === 'De baja' ? null : n(e)]), ['De baja', 'De baja', est === 'De baja' ? l.length : null]])}
    <div class="fl-herramientas">${buscador('Buscar placa, marca o conductor')}<span class="empuja fl-acciones">${botonesExcel('vehiculos')}</span></div>
    <div class="fl-grupos">${tipos.map(([t, g]) => { const det = g.filter((v) => ['En taller', 'No puede operar'].includes(v.estado)).length, venc = g.filter((v) => v.proximo?.estado === 'Vencida').length, remolque = t === 'Tráiler';
      return grupo('veh-' + t, esc(t), tabla([{ t: 'Placa', a: '17%', v: (v) => `<b class="fl-placa">${esc(v.placa)}</b><small>${esc([v.marca, v.linea, v.modelo].filter(Boolean).join(' '))}</small>` }, { t: 'Estado', a: '14%', v: (v) => pastilla(v.estado) }, { t: 'Salud', a: '11%', v: (v) => salud(v.salud) },
        { t: 'Conductor', a: '14%', v: (v) => esc(v.conductor_id__t || (remolque ? '—' : 'Sin asignar')) }, { t: 'Lectura', a: '11%', der: 1, v: (v) => (remolque && !v.odometro ? '—' : `${num(v.odometro)} ${v.medida}`) },
        { t: 'Próximo mantenimiento', v: (v) => (v.proximo ? `${esc(v.proximo.rutina)}<small>${v.proximo.fecha ? `${fecha(v.proximo.fecha)}, ${cuandoToca(v.proximo.fecha)}` : 'sin fecha calculada'}</small>` : '<span class="sub">Sin programar</span>') }, { t: 'Le toca', a: '10%', v: (v) => (v.proximo ? pastilla(v.proximo.estado) : '') }],
      g, { ir: (v) => 'vehiculo/' + v.id }), { i: remolque ? 'trailer' : t === 'Camioneta' ? 'van-shuttle' : 'truck', abierto: tipos.length < 3 || g.length < 16, sub: plural(g.length, 'vehículo', 'vehículos'), der: `${det ? pastilla(plural(det, 'detenido', 'detenidos'), 'cr') : ''}${venc ? pastilla(`${venc} con mantenimiento vencido`, 'al') : ''}${!det && !venc ? pastilla('Sin pendientes', 'ok') : ''}` }); }).join('') || vacio('No hay vehículos con esos filtros', '', 'truck')}</div>`;
  },
};
const botonesExcel = (ent, mas = {}) => `<a class="fl-btn" href="/api/excel/${ent}?${esc(qs({ ...actual.q, ...mas }))}">${icono('file-excel')}Exportar</a>${YO.catalogos[ent].escribe && esRol('admin', 'coordinador', 'bodega', 'operaciones') ? boton('Importar', 'importar', { i: 'file-import', id: ent }) : ''}`;
ACC.nuevo = (ent) => editarCatalogo(ent, {}, ent === 'vehiculos' ? (id) => ir('vehiculo/' + id) : recargar);
ACC.importar = (ent) => ventana(`Cargar ${YO.catalogos[ent].titulo.toLowerCase()} desde Excel`, `<p>1. <a href="/api/excel/${ent}/plantilla">Descargue la plantilla</a> y llénela. La segunda hoja explica cada columna.</p><p>2. Elija el archivo lleno:</p>
  <input type="file" class="fl-control" accept=".xlsx" id="arch-excel" style="padding-top:8px" aria-label="Archivo de Excel">${lectura(`Si algo está mal no se guarda nada y le digo qué filas corregir.${YO.catalogos[ent].clave ? ' Los que ya existen se actualizan.' : ''}`)}`, {
  boton: 'Cargar', async alGuardar(_, f) {
    const a = $('#arch-excel', f).files[0];
    if (!a) throw new Error('Elija el archivo de Excel.');
    const d = new FormData();
    d.append('archivo', a);
    const r = await enviar('excel/' + ent, d);
    olvidarOpciones();
    avisar(`${r.nuevos} nuevos y ${r.actualizados} actualizados.`);
    recargar();
  } });

/* ---------- Ficha */
VISTAS.vehiculo = {
  titulo: 'Ficha del vehículo', grupo: 'Flota', menu: 'vehiculos',
  async ver(a) {
    const v = await leer('vehiculos/' + a.id), t = a.estado.tab || 'resumen';
    a.v = v;
    const cabeza = `<div class="fl-cabeza"><div><h1><span class="fl-placa">${esc(v.placa)}</span>${pastilla(v.estado)}${v.salud ? salud(v.salud) : ''}</h1><p>${esc([v.tipo, v.marca, v.linea, v.modelo, v.conductor_id__t && `conduce ${v.conductor_id__t}`].filter(Boolean).join(' · '))}</p></div>
      <div class="fl-acciones no-imprimir">${puede('ordenes', 1) && v.activo ? boton('Orden de trabajo', 'orden-nueva', { i: 'screwdriver-wrench', id: v.id, clase: 'principal' }) : ''}${puede('novedades', 1) && v.activo ? `<button type="button" class="fl-btn" data-acc="rapido" data-id="novedades" data-v="${v.id}">${icono('triangle-exclamation')}Novedad</button>` : ''}
      ${YO.rol === 'conductor' ? '' : boton('Hoja de vida', 'ir', { i: 'print', id: 'hoja/' + v.id })}${boton('Código QR', 'qr', { i: 'qrcode', id: v.id })}${puede('vehiculos', 1) ? boton('Editar', 'editar-vehiculo', { i: 'pen' }) : ''}</div></div>`;
    if (YO.rol === 'conductor') return cabeza + accionesVehiculo(v.id);
    recordar('documentos', v.documentos);
    const abiertas = v.novedades.filter((n) => ['Pendiente', 'En orden'].includes(n.estado)).length, malos = v.documentos.filter((d) => !d.reemplazado && nivelVence(d) === 'cr').length;
    return cabeza + tabs([['resumen', 'Resumen'], ['mantenimiento', 'Mantenimiento'], ['novedades', `Novedades (${abiertas})`], ['documentos', malos ? `Documentos (${plural(malos, 'vencido', 'vencidos')})` : 'Documentos'], ['linea', 'Todo lo que ha pasado'], ['historia', 'Viajes y comparendos'], ['ficha', 'Ficha técnica'], ['fotos', 'Fotos']], t) + await FICHA[t](v);
  },
};
const FICHA = {
  resumen(v) {
    const r = v.resumen, ap = v.aptitud, x = v.reemplazo, proximas = v.programacion.filter((p) => p.estado !== 'Sin datos').slice(0, 5), ab = v.novedades.filter((n) => ['Pendiente', 'En orden'].includes(n.estado)).slice(0, 5);
    return `${v.activo ? (['En viaje', 'En taller'].includes(v.estado) ? lectura(`<b>${v.estado === 'En viaje' ? 'Está en viaje.' : 'Está en el taller.'}</b>${ap.bloqueos.length ? ` Tiene pendiente: ${esc(ap.bloqueos.join('; '))}.` : ''}`, ap.bloqueos.length ? 'al' : '') : ap.puede ? lectura(`<b>Puede salir a viaje.</b>${ap.avisos.length ? ` Tenga en cuenta: ${esc(ap.avisos.join('; '))}.` : ''}`, ap.avisos.length ? 'al' : 'ok') : lectura(`<b>No debe salir:</b> ${esc([...ap.imposible, ...ap.bloqueos].join('; '))}.`, 'cr')) : lectura(`Dado de baja el ${fecha(v.baja)}: ${esc(v.motivo_baja)}`, 'al')}
    ${r ? `<div class="fl-kpis">${kpi('Costo', corto(r.total), 'últimos 12 meses')}${kpi(`Costo por ${v.medida === 'km' ? 'kilómetro' : 'hora'}`, r.por_km ? pesos(r.por_km) : '—', `${num(r.km)} ${v.medida} en 12 meses`)}${r.ingreso ? kpi('Utilidad', corto(r.utilidad), `de ${corto(r.ingreso)} de ingresos`, { nivel: r.utilidad < 0 ? 'cr' : '' }) : ''}${kpi('Disponibilidad', r.disponibilidad == null ? '—' : num(r.disponibilidad, 1) + ' %', 'días en que pudo trabajar')}${kpi('Fallas', r.fallas, r.tmef ? `una cada ${num(r.tmef)} días` : 'en 12 meses')}</div>` : ''}
    <div class="fl-dos"><div class="fl-col">
      ${tarjeta('Por qué tiene ese índice de salud', v.salud?.motivos.length ? `<p class="fl-que">Empieza en 100 y cada pendiente le resta puntos.</p><div class="fl-lista">${v.salud.motivos.map((m) => `<div class="fl-item"><div>${esc(m.texto[0].toUpperCase() + m.texto.slice(1))}</div><b>−${m.puntos}</b></div>`).join('')}</div>` : vacio('Sin descuentos: 100 de 100'), { i: 'heart-pulse' })}
      ${ab.length ? tarjeta('Fallas sin resolver', `<div class="fl-lista">${ab.map((n) => `<div class="fl-item ${n.prioridad === 'Urgente' || n.inmoviliza ? 'cr' : n.prioridad === 'Media' ? 'al' : ''}"><div><b>${esc(n.descripcion)}</b><small>${esc(n.sistema)}, desde el ${fecha(n.fecha)}</small></div>${n.orden_id ? `<button type="button" class="fl-enlace" data-ir="orden/${n.orden_id}">OT-${n.orden_id}</button>` : pastilla('Sin orden', 'al')}</div>`).join('')}</div>`, { i: 'triangle-exclamation' }) : ''}
      ${tarjeta('Próximos mantenimientos', proximas.length ? `<div class="fl-lista">${proximas.map((p) => `<div class="fl-item ${NIVEL[p.estado] === 'ok' ? '' : NIVEL[p.estado]}"><div><b>${esc(p.rutina)}</b><small>${esc(faltaTexto(p))}</small></div><span>${fecha(p.fecha)}</span></div>`).join('')}</div>` : vacio('No tiene rutinas programadas', 'Prográmelas en Mantenimiento.', 'calendar'), { i: 'calendar-check' })}</div>
    <div class="fl-col">${v.meses ? grafica('Costo por mes', 'Lo que costó este vehículo cada mes, en pesos. Toque un mes para ver en qué se fue.', columnas(v.meses, [{ k: 'total', t: 'Costo', c: 's1' }], { linea: promedio(v.meses, 'total'), acc: 'mes', id: v.id })) : ''}
      ${x ? grafica('¿Reparar o reemplazar?', 'Mantenimiento de un año comparado con lo que el vehículo vale hoy. Desde 25 % se vigila y desde 50 % conviene evaluar el reemplazo.', x.depreciado ? lectura(`Ya cumplió su vida útil: en libros vale $ 0. En 12 meses costó ${pesos(x.mantenimiento)} mantenerlo.`, x.mantenimiento ? 'cr' : 'al') : x.razon == null ? lectura('Registre la fecha y el valor de compra en la ficha para calcularlo.', 'al') : barras([{ t: x.consejo, sub: `${corto(x.mantenimiento)} de ${corto(x.valor_hoy)}`, v: x.razon, txt: x.razon + ' %', nivel: NIVEL[x.consejo] === 'ok' ? '' : NIVEL[x.consejo] }], { max: Math.max(70, x.razon * 1.05), marcas: MARCAS_REEMPLAZO }) + `<div class="fl-datos" style="margin-top:14px">${dato('Edad', x.edad == null ? '—' : num(x.edad, 1) + ' años')}${dato('Mantenimiento, 12 meses anteriores', pesos(x.anterior))}</div>`, { i: 'scale-balanced' }) : ''}</div></div>`;
  },
  mantenimiento: (v) => tarjeta('Rutinas programadas', listaRutinas(v.programacion), { i: 'calendar-check', acciones: puede('programacion', 1) && v.activo ? boton('Programar rutina', 'programar', { i: 'plus', id: v.id }) : '' }) + tarjeta('Órdenes de trabajo', tablaOrdenes(v.ordenes, true), { i: 'screwdriver-wrench' }),
  novedades: (v) => tarjeta('Novedades', tabla([{ t: 'Fecha', a: '12%', v: (n) => fecha(n.fecha) }, { t: 'Qué pasa', v: (n) => `${esc(n.descripcion)}<small>${esc(n.sistema)}${n.veces > 1 ? `, reportada ${n.veces} veces` : ''}</small>` }, { t: 'Prioridad', a: '11%', v: (n) => pastilla(n.prioridad) }, { t: 'Estado', a: '13%', v: (n) => pastilla(n.estado) },
    { t: 'Solución', a: '24%', v: (n) => (n.orden_id ? `<button type="button" class="fl-enlace" data-ir="orden/${n.orden_id}">OT-${n.orden_id}</button>` : esc(n.solucion || '—')) }, { t: '', a: '60px', v: (n) => botonIcono('image', 'adjuntos', n.id, 'Fotos', '', 'data-ent="novedades"') }], v.novedades), { i: 'triangle-exclamation', acciones: puede('novedades', 1) ? boton('Decidir pendientes', 'ir', { id: 'novedades?vehiculo=' + v.id }) : '' }),
  documentos: (v) => tarjeta('Documentos', listaDocumentos(v.documentos.filter((d) => !d.reemplazado), v.documentos.filter((d) => d.reemplazado)), { i: 'file-lines', acciones: puede('documentos', 1) ? boton('Documento', 'documento-nuevo', { i: 'plus', id: v.id }) : '' }),
  linea: (v) => lineaTiempo(v),
  async historia(v) {
    const [k, e] = puede('gastos') ? await Promise.all([leer('comparendos'), leer(`e/eventos?vehiculo_id=${v.id}&_lim=500`)]) : [[], { filas: [] }], com = recordar('comparendos', k.filter((x) => x.vehiculo_id === v.id));
    recordar('eventos', e.filas);
    return `${v.viajes ? tarjeta('Últimos viajes', tablaViajes(v.viajes, true), { i: 'route' }) : ''}${tarjeta('Últimos checklist', tablaChecklists(v.checklists), { i: 'list-check' })}
    ${puede('gastos') ? tarjeta('Siniestros y paradas', tablaLista('eventos', e.filas, ['vehiculo_id']), { i: 'car-burst' }) + tarjeta('Comparendos', tablaComparendos(com), { i: 'file-invoice-dollar' }) : ''}`;
  },
  ficha(v) {
    const cs = YO.catalogos.vehiculos.campos.filter((f) => !f.oculto);
    return [...new Set(cs.map((f) => f.grupo))].map((g) => tarjeta(g, `<div class="fl-datos">${cs.filter((f) => f.grupo === g).map((f) => dato(f.e, celda(f, v))).join('')}</div>`)).join('') +
      (esRol('admin', 'coordinador') ? `<div class="fl-acciones">${v.activo ? boton('Dar de baja', 'baja', { i: 'ban', id: v.id, clase: 'peligro' }) : boton('Reactivar', 'reactivar', { i: 'rotate-left', id: v.id })}</div>` : '');
  },
  fotos: async (v) => tarjeta('Fotos y soportes', await adjuntosHtml('vehiculos', v.id, puede('vehiculos', 1)), { i: 'image' }),
};
const MARCAS_REEMPLAZO = [{ v: 25, t: '25 %' }, { v: 50, t: '50 %' }];
ACC.ir = (id) => ir(id);
ACC['editar-vehiculo'] = () => editarCatalogo('vehiculos', actual.v);
ACC['documento-nuevo'] = (id, b) => editarCatalogo('documentos', {}, recargar, { vehiculo_id: '', personal_id: '', proveedor_id: '', [b?.dataset.campo || 'vehiculo_id']: +id });
ACC.baja = (id) => confirmar('Dar de baja el vehículo', 'Sale de la programación y de los viajes. Su historia se conserva y se puede reactivar.', async (d) => { await enviar(`vehiculos/${id}/baja`, d); olvidarOpciones(); recargar(); }, { motivo: 'Motivo', boton: 'Dar de baja', peligro: true });
ACC.reactivar = (id) => hacer(enviar(`vehiculos/${id}/baja`, { reactivar: 1 }), 'Vehículo reactivado.');
ACC.qr = (id) => ventana('Código QR del vehículo', `<p>Imprímalo y péguelo en la cabina. Al leerlo con el celular se abren el checklist, las novedades, el combustible y el kilometraje de este vehículo.</p><img src="datos/qr/${id}.svg" alt="Código QR" style="width:220px;margin:auto;display:block">${['localhost', '127.0.0.1'].includes(location.hostname) ? lectura('Este código apunta a localhost, que solo abre en este computador. Entre a la app con la dirección de la red o de internet antes de imprimirlo.', 'al') : ''}`, { angosta: true });
function faltaTexto(p) {
  const v = p.estado === 'Vencida', t = (n, u) => (n == null || (v && n > 0) ? '' : n < 0 || v ? `se pasó ${num(-n)} ${u}` : `faltan ${num(n)} ${u}`);
  const r = [t(p.faltan_medida, p.unidad), t(p.faltan_dias, 'días')].filter(Boolean);
  return r.join(', ') || 'sin datos';
}

/* ---------- Catálogos genéricos: #cat/<nombre> */
const celda = (f, r) => {
  const v = r[f.n];
  if (f.t === 'ref') return r[f.n + '__t'] == null ? '—' : esc(r[f.n + '__t']);
  if (v == null || v === '') return '—';
  if (f.t === 'dinero') return pesos(v);
  if (f.t === 'numero') return num(v, 2);
  if (f.t === 'entero') return ['anio', 'mes', 'modelo'].includes(f.n) ? esc(v) : num(v);
  if (f.t === 'fecha') return fecha(v);
  if (f.t === 'si_no') return v ? 'Sí' : 'No';
  if (f.n === 'orden_id') return `<button type="button" class="fl-enlace" data-ir="orden/${v}">OT-${v}</button>`;
  return ['estado', 'prioridad', 'nivel'].includes(f.n) ? pastilla(v) : esc(v);
};
/* Cómo se ordena cada lista. por: fila => grupo; nombre: título del grupo; der: resumen del grupo; dias: periodo que trae; cabeza: qué va encima;
   cols: [campo, ancho, campo que va debajo en letra pequeña] */
const inactivos = (l) => { const n = l.filter((x) => x.activo === 0).length; return n ? `<small>${plural(n, 'inactivo', 'inactivos')}</small>` : ''; };
const LISTAS = {
  gastos: { dias: 365, por: (x) => x.fecha.slice(0, 7), nombre: nombreMes, i: 'calendar', cols: [['fecha', '13%'], ['vehiculo_id', '14%'], ['categoria', null, 'detalle'], ['proveedor_id', '24%'], ['tipo', '10%'], ['valor', '15%']],
    der: (l) => { const g = sumar(l, (x) => (x.tipo === 'Gasto' ? x.valor : 0)), y = sumar(l, (x) => (x.tipo === 'Ingreso' ? x.valor : 0)); return `${y ? `<small>Ingresos</small> ${pesos(y)}` : ''}${g ? `<small>Gastos</small> ${pesos(g)}` : ''}`; },
    cabeza(l) { const g = l.filter((x) => x.tipo === 'Gasto'), y = l.filter((x) => x.tipo === 'Ingreso'), s = (z) => sumar(z, (x) => x.valor); return !l.length ? '' : `<div class="fl-kpis">${kpi('Otros gastos', corto(s(g)), plural(g.length, 'registro', 'registros'))}${kpi('Otros ingresos', corto(s(y)), plural(y.length, 'registro', 'registros'))}</div>${g.length ? grafica('En qué se van los otros gastos', 'Total por concepto en las fechas elegidas, en pesos. No incluye combustible, mantenimiento ni viajes, que tienen su propio módulo.', barras(agrupar(g, (x) => x.categoria).map(([t, z]) => ({ t, v: s(z), sub: plural(z.length, 'registro', 'registros') })).sort((x, z) => z.v - x.v).slice(0, 8))) : ''}`; } },
  eventos: { por: (x) => (x.hasta && x.hasta < hoyISO() ? x.tipo : 'Abiertos ahora'), primero: 'Abiertos ahora', i: 'car-burst', cols: [['desde', '13%', (x) => (x.hasta ? `hasta ${fecha(x.hasta)}` : 'sigue abierto')], ['vehiculo_id', '14%', 'conductor_id'], ['descripcion', null], ['tipo', '15%'], ['nivel', '15%'], ['valor', '14%']], der: (l) => (sumar(l, (x) => x.valor) ? `<small>Costo</small> ${pesos(sumar(l, (x) => x.valor))}` : ''),
    cabeza(l) { const s = l.filter((x) => x.tipo === 'Siniestro'), ano = s.filter((x) => x.desde >= masDias(hoyISO(), -364)), ab = l.filter((x) => !x.hasta || x.hasta >= hoyISO()); return !l.length ? '' : `<div class="fl-kpis">${kpi('Abiertos ahora', ab.length, `${ab.filter((x) => x.inmoviliza).length} con el vehículo detenido`, { nivel: ab.length ? 'cr' : '' })}${kpi('Siniestros', ano.length, 'últimos 12 meses')}${kpi('Costo de los siniestros', corto(sumar(ano, (x) => x.valor)), 'últimos 12 meses')}${kpi('Sin nivel de pérdida', s.filter((x) => !x.nivel).length, 'el PESV lo exige')}</div>`; } },
  mediciones: { dias: 90, por: (x) => x.vehiculo_id__t, i: 'gauge-high', cols: [['fecha', '30%'], ['valor', '30%'], ['origen', null], ['reinicio', '20%']], der: (l) => `<small>Última</small> ${num(l[0].valor)} <small>${fecha(l[0].fecha)}</small>`, orden: (a, b) => a[1][0].fecha.localeCompare(b[1][0].fecha), que: 'Primero los vehículos con la lectura más vieja: sin lecturas recientes no se sabe cuándo les toca mantenimiento.' },
  combustible: { dias: 90, por: (x) => x.fecha.slice(0, 7), nombre: nombreMes, i: 'calendar', cols: [['fecha', '13%'], ['vehiculo_id', '13%'], ['conductor_id', null], ['estacion', '22%'], ['medida', '12%'], ['galones', '10%'], ['valor', '14%']], der: (l) => `<small>${num(sumar(l, (x) => x.galones))} galones</small> ${pesos(sumar(l, (x) => x.valor))}` },
  novedades: { dias: 365, por: (x) => x.estado, i: 'triangle-exclamation', cols: [['fecha', '12%'], ['vehiculo_id', '13%'], ['descripcion', null, 'sistema'], ['prioridad', '11%'], ['veces', '9%'], ['orden_id', '10%']] },
  documentos: { por: (x) => x.tipo, i: 'file-lines', cols: [['vence', '15%', (x) => cuandoVence(x)], ['vehiculo_id', null, (x) => esc([x.personal_id__t, x.proveedor_id__t].filter(Boolean).join(' '))], ['numero', '26%', 'entidad'], ['bloquea', '20%']], der: (l) => { const v = l.filter((x) => nivelVence(x) === 'cr').length, p = l.filter((x) => nivelVence(x) === 'al').length; return `${v ? pastilla(plural(v, 'vencido', 'vencidos'), 'cr') : ''}${p ? pastilla(`${p} por vencer`, 'al') : ''}${v || p ? '' : pastilla('Al día', 'ok')}`; }, nivel: (x) => nivelVence(x) },
  personal: { por: (x) => x.cargo, i: 'id-card', cols: [['nombre', null, 'documento'], ['telefono', '18%', 'correo'], ['licencia', '16%'], ['sede_id', '18%'], ['activo', '10%']], der: inactivos },
  proveedores: { por: (x) => x.tipo, i: 'store', cols: [['nombre', null, 'nit'], ['contacto', '20%'], ['telefono', '18%', 'correo'], ['ciudad', '18%'], ['activo', '10%']], der: inactivos },
  clientes: { cols: [['nombre', null, 'nit'], ['contacto', '22%'], ['telefono', '20%', 'correo'], ['plazo_dias', '16%'], ['activo', '10%']] },
  trabajos: { por: (x) => x.sistema, i: 'wrench', cols: [['nombre', null], ['minutos', '20%'], ['valor', '20%'], ['garantia_dias', '16%']] },
  repuestos: { por: (x) => x.sistema, i: 'gears', cols: [['nombre', null, 'codigo'], ['marca', '16%'], ['unidad', '11%'], ['inventariable', '15%'], ['minimo', '13%'], ['costo', '15%']] },
  acuerdos: { por: (x) => x.proveedor_id__t, i: 'handshake', cols: [['trabajo_id', null, (x) => esc(x.repuesto_id__t || '')], ['precio', '20%'], ['desde', '18%'], ['hasta', '18%']], nivel: (x) => (x.hasta < hoyISO() ? 'cr' : ''), der: (l) => { const n = l.filter((x) => x.hasta < hoyISO()).length; return n ? pastilla(plural(n, 'vencido', 'vencidos'), 'cr') : ''; } },
  rutinas: { por: (x) => x.tipo_vehiculo || 'Cualquier vehículo', i: 'rotate', cols: [['nombre', null, 'marca'], ['cada_medida', '18%'], ['cada_dias', '15%'], ['plan', '20%'], ['activo', '9%']], der: inactivos,
    cabeza: (l) => Object.values(l.filter((x) => x.ciclo && x.activo).reduce((r, x) => { r[[x.plan.toLowerCase(), x.tipo_vehiculo, x.marca]] ||= x; return r; }, {})).map((x) => tarjeta(`Orden del plan: ${x.plan}`, `<p>Hay una parada ${cadaParada(x)}, en este orden:</p>
      ${tiraPlan(x.ciclo.map((rutina) => ({ rutina })))}<p class="fl-ayuda">Cuando coinciden varias se hace la más grande, y la app le suma lo que le falte de las pequeñas. Ningún trabajo se salta.${x.tipo_vehiculo || x.marca ? ` Este plan es para ${esc([x.tipo_vehiculo, x.marca].filter(Boolean).join(' '))}.` : ''}</p>`, { i: 'arrows-spin' })).join('') },
  plantillas: { cols: [['nombre', null], ['tipo_vehiculo', '20%'], ['cada_dias', '18%'], ['activo', '10%']] },
  rutas: { por: (x) => x.origen, i: 'map-location-dot', prefijo: 'Desde ', cols: [['destino', null, 'nombre'], ['km', '12%'], ['horas', '14%'], ['peajes', '15%'], ['viaticos', '15%'], ['flete', '15%']] },
  actividades: { por: (x) => x.tipo, i: 'shield-halved', cols: [['descripcion', null], ['responsable_id', '18%'], ['fecha', '14%', (x) => (x.estado === 'Programada' ? cuandoToca(x.fecha) : x.hecha ? `hecha el ${fecha(x.hecha)}` : '')], ['asistentes', '13%', (x) => (x.convocados ? `de ${x.convocados} convocados` : '')], ['estado', '13%']],
    der: (l) => { const t = l.filter((x) => x.estado !== 'Cancelada'), at = l.filter((x) => x.estado === 'Programada' && x.fecha < hoyISO()).length; return `${at ? pastilla(plural(at, 'atrasada', 'atrasadas'), 'cr') : ''}<small>${t.filter((x) => x.estado === 'Hecha').length} de ${t.length} hechas</small>`; }, nivel: (x) => (x.estado === 'Programada' && x.fecha < hoyISO() ? 'cr' : '') },
};
const enMenu = (r) => MENU.some(([, l]) => l.some(([x]) => x === r));
VISTAS.cat = {
  titulo: (id) => YO.catalogos[id]?.titulo, menu: (id) => (enMenu('cat/' + id) ? 'cat/' + id : id === 'actividades' ? 'pesv' : 'config'), grupo: (id) => MENU.find(([, l]) => l.some(([x]) => x === 'cat/' + id))?.[0] || (id === 'actividades' ? 'Seguridad vial' : 'Listas y configuración'),
  acciones: (a) => (YO.catalogos[a.id]?.escribe ? boton(YO.catalogos[a.id].uno[0].toUpperCase() + YO.catalogos[a.id].uno.slice(1), 'nuevo', { i: 'plus', id: a.id, clase: 'principal' }) : ''),
  async ver(a) {
    if (!YO.catalogos[a.id]) throw new Error('Su rol no tiene permiso para esto.');
    return listaCatalogo(a.id, a.q);
  },
};
/* Tabla de una lista con sus columnas de siempre; tocar una fila abre el detalle */
function tablaLista(ent, l, sin = []) {
  const e = YO.catalogos[ent], C = LISTAS[ent] || {}, campo = (n) => e.campos.find((f) => f.n === n);
  const cols = (C.cols || e.campos.filter((f) => f.lista).map((f) => [f.n])).filter(([n]) => campo(n) && !sin.includes(n)).map(([n, a, bajo]) => { const f = campo(n), b = typeof bajo === 'string' ? campo(bajo) : null; return { t: f.e, a, der: ['numero', 'dinero', 'entero'].includes(f.t) && n !== 'orden_id', clase: ['placa', 'vehiculo_id'].includes(n) ? 'placa' : '',
    v: (x) => { const y = typeof bajo === 'function' ? bajo(x) : b && x[b.n] != null && x[b.n] !== '' ? celda(b, x) : ''; return celda(f, x) + (y ? `<small>${y}</small>` : ''); } }; });
  if (e.hijo) cols.push({ t: '', a: '190px', v: (x) => boton(ent === 'rutinas' ? 'Trabajos y repuestos' : 'Qué se revisa', 'hijos', { id: x.id, clase: 'chico', mas: `data-ent="${ent}"` }) });
  return tabla(cols, l, { ver: ent, nivel: C.nivel });
}
async function listaCatalogo(ent, q, fijos = {}) {
  const e = YO.catalogos[ent], C = LISTAS[ent] || {}, p = C.dias ? periodo(C.dias) : null, { desde, hasta, _pag, ...resto } = q;
  const [r, refV] = await Promise.all([leer(`e/${ent}?${qs({ ...resto, ...fijos, ...(p ? { _desde: p.d, _hasta: p.h } : {}), _lim: 2000 })}`), e.campos.some((f) => f.n === 'vehiculo_id') ? opciones('vehiculos') : null]);
  const l = recordar(ent, r.filas), filtros = e.campos.filter((f) => f.t === 'opcion' && !f.libre && f.lista && f.op).slice(0, 2), sin = Object.keys(fijos);
  let gs = C.por ? agrupar(l, C.por) : [];
  if (C.orden) gs.sort(C.orden); else if (C.por && !C.nombre) gs.sort((x, y) => (y[0] === C.primero) - (x[0] === C.primero) || String(x[0]).localeCompare(String(y[0])));
  const todo = l.length <= 40 || gs.length < 2 || !!q._q;
  return `<div class="fl-herramientas">${buscador()}${refV && !sin.includes('vehiculo_id') ? selector('vehiculo_id', refV.map((v) => [v.id, v.t]), 'Todos los vehículos') : ''}${filtros.map((f) => selector(f.n, f.op, f.e)).join('')}${p ? filtroPeriodo(p) : ''}<span class="empuja fl-acciones">${botonesExcel(ent, p ? { _desde: p.d, _hasta: p.h } : {})}</span></div>
  ${C.cabeza && !q._q ? C.cabeza(l) : ''}${C.que && l.length ? `<p class="fl-ayuda">${C.que}</p>` : ''}
  ${!l.length ? tarjeta('', vacio('No hay registros', q._q || p ? 'Pruebe con otras fechas u otra búsqueda.' : e.escribe ? 'Regístrelos aquí o cárguelos desde Excel.' : '', 'inbox')) : !C.por ? tablaLista(ent, l, sin) : `<div class="fl-grupos">${gs.map(([k, g], i) => grupo(`${ent}-${k}`, (C.prefijo || '') + esc(C.nombre ? C.nombre(k) : k || 'Sin dato'), tablaLista(ent, g, sin), { i: C.i, abierto: todo || !i, sub: plural(g.length, 'registro', 'registros'), der: C.der?.(g) || '' })).join('')}</div>`}
  <p class="fl-ayuda">${plural(r.total, 'registro', 'registros')}${r.total > l.length ? `. Se muestran los ${num(l.length)} primeros: use la búsqueda o las fechas para ver los demás` : ''}${l.length ? '. Toque una fila para ver el detalle, los soportes o editarla' : ''}.</p>`;
}
/* Detalle de un registro, con sus acciones */
/* Lo propio de cada catálogo en su detalle: EXTRA[catálogo] = (registro) => [arriba, botones] */
const EXTRA = {};
ACC.ver = (id, b) => {
  const ent = b.dataset.ent, e = YO.catalogos[ent], r = actual.regs[ent][id], cs = e.campos.filter((f) => !f.oculto || f.lista), borra = e.escribe && esRol('admin', 'coordinador'), [arriba, propios] = EXTRA[ent]?.(r) || ['', ''];
  ventana(e.uno[0].toUpperCase() + e.uno.slice(1), `${arriba}<div class="fl-datos">${cs.map((f) => dato(f.e, celda(f, r))).join('')}</div><p class="fl-ayuda">Registrado por ${esc(r.creado_por)} el ${fechaHora(r.creado_en)}</p>
    <div class="fl-acciones">${propios}${r.vehiculo_id ? boton('Ver el vehículo', 'cerrar-ir', { i: 'truck', id: 'vehiculo/' + r.vehiculo_id }) : ''}${boton('Fotos y soportes', 'adjuntos', { i: 'paperclip', id, mas: `data-ent="${ent}"` })}${e.escribe && !e.sin_editar ? boton('Editar', 'editar', { i: 'pen', id, mas: `data-ent="${ent}"` }) : ''}${borra ? boton('Eliminar', 'eliminar', { i: 'trash', id, clase: 'peligro', mas: `data-ent="${ent}"` }) : ''}</div>`);
};
ACC['cerrar-ir'] = (r, b) => { b.closest('.fl-modal')?.remove(); ir(r); };
ACC.editar = (id, b) => { b.closest('.fl-modal')?.remove(); editarCatalogo(b.dataset.ent, actual.regs[b.dataset.ent][id]); };
ACC.eliminar = (id, b) => { b.closest('.fl-modal')?.remove(); confirmar('Eliminar', `Se elimina ${YO.catalogos[b.dataset.ent].uno}. No se puede deshacer.`, async () => { await api('DELETE', `e/${b.dataset.ent}/${id}`); olvidarOpciones(); avisar('Registro eliminado.'); recargar(); }, { boton: 'Eliminar', peligro: true }); };
/* Detalle de rutinas (trabajos y repuestos) y de checklist (criterios) */
ACC.hijos = async (id, b) => {
  const e = YO.catalogos[b.dataset.ent], h = e.hijo, eh = YO.catalogos[h], padre = eh.padre, f = actual.regs[b.dataset.ent][id];
  const abrir = async () => {
    $('.fl-modal')?.remove();
    const [r, plan] = await Promise.all([leer(`e/${h}?${padre}=${id}`), b.dataset.ent === 'rutinas' ? leer('e/rutinas?id=' + id) : null]), suma = plan?.filas[0]?.suma || [], cols = eh.campos.filter((c) => c.lista && c.n !== padre);
    const w = ventana(`${f.nombre}: ${eh.titulo.toLowerCase()}`, `${tabla([...cols.map((c) => ({ t: c.e, v: (x) => celda(c, x) })), ...(eh.escribe ? [{ t: '', v: (x) => `<div class="acc">${botonIcono('pen', 'nada', x.id, 'Editar', '', 'data-e')}${botonIcono('trash', 'nada', x.id, 'Quitar', 'peligro', 'data-x')}</div>` }] : [])], r.filas)}${suma.length ? `<div><h3>También se hace en esta parada</h3><p class="fl-ayuda" style="margin-bottom:8px">No están escritos en ${esc(f.nombre)}, pero se cumplen al mismo tiempo. La app los agrega sola a la orden.</p>${tabla([{ t: 'Trabajo o repuesto', v: (x) => esc(x.nombre) }, { t: 'Cantidad', der: 1, a: '20%', v: (x) => num(x.cantidad) }, { t: 'Viene de', a: '38%', v: (x) => esc(enLista(x.de)) }], suma)}</div>` : ''}${eh.escribe ? `<div>${boton('Agregar', 'nada', { i: 'plus', mas: 'data-mas' })}</div>` : ''}`);
    w.f.addEventListener('click', async (ev) => {
      const t = ev.target.closest('[data-e],[data-x],[data-mas]');
      if (!t) return;
      if (t.dataset.x != null) { try { await api('DELETE', `e/${h}/${t.dataset.id}`); abrir(); } catch (x) { errorEn(w.f, x); } } else editarCatalogo(h, t.dataset.e != null ? r.filas.find((x) => x.id == t.dataset.id) : {}, abrir, { [padre]: +id });
    });
  };
  abrir();
};
ACC.nada = () => {};

/* ---------- Documentos */
const nivelVence = (d) => (d.vence < hoyISO() ? 'cr' : d.vence <= masDias(hoyISO(), YO.dias_aviso_documentos ?? 30) ? 'al' : '');
const cuandoVence = (d) => { const n = Math.round((new Date(d.vence) - new Date(hoyISO())) / 864e5); return n < 0 ? `venció hace ${plural(-n, 'día', 'días')}` : n === 0 ? 'vence hoy' : `en ${plural(n, 'día', 'días')}`; };
const filaDocumento = (d) => `<div class="fl-doc ${d.reemplazado ? '' : nivelVence(d)}" role="row"><b role="cell">${esc(d.tipo)}${d.bloquea && !d.reemplazado ? `<span class="candado" title="Impide despachar si está vencido">${icono('lock')}<span class="fl-solo-lector">Impide despachar si está vencido</span></span>` : ''}</b>
  <span role="cell" class="numero">${esc(d.numero || 'Sin número')}</span><span role="cell" class="vence">${fecha(d.vence)}${d.reemplazado ? '' : `<small>${cuandoVence(d)}</small>`}</span>
  <span role="cell" class="estado">${d.reemplazado ? pastilla('Renovado', '') : pastilla({ cr: 'Vencido', al: 'Por vencer' }[nivelVence(d)] || 'Vigente', nivelVence(d) || 'ok')}</span>
  <span role="cell" class="acc no-imprimir">${botonIcono('image', 'adjuntos', d.id, 'Ver soporte', '', 'data-ent="documentos"')}${puede('documentos', 1) ? botonIcono('pen', 'editar', d.id, 'Editar', '', 'data-ent="documentos"') : ''}${esRol('admin', 'coordinador') ? botonIcono('trash', 'eliminar', d.id, 'Eliminar', 'peligro', 'data-ent="documentos"') : ''}</span></div>`;
/* Los documentos de un dueño, siempre en el mismo orden, y los renovados plegados debajo */
const listaDocumentos = (docs, ant = []) => `${docs.length ? `<div role="table" aria-label="Documentos"><div class="fl-doc titulos" role="row">${['Documento', 'Número', 'Vence', 'Estado', ''].map((t) => `<span role="columnheader">${t}</span>`).join('')}</div>${docs.map(filaDocumento).join('')}</div>` : '<p class="fl-ayuda">No tiene documentos vigentes registrados.</p>'}
  ${ant.length ? `<details class="fl-anteriores"><summary>${plural(ant.length, 'documento anterior', 'documentos anteriores')}, ya ${ant.length === 1 ? 'renovado' : 'renovados'}</summary>${ant.map(filaDocumento).join('')}</details>` : ''}`;
const estadoDocs = (g) => (g.documentos.some((d) => nivelVence(d) === 'cr') ? 'vencidos' : g.documentos.some((d) => nivelVence(d)) ? 'porvencer' : g.documentos.length ? 'aldia' : 'sin');
VISTAS.documentos = {
  titulo: 'Documentos', grupo: 'Flota', acciones: () => (puede('documentos', 1) ? boton('Documento', 'nuevo', { i: 'plus', id: 'documentos', clase: 'principal' }) : ''),
  async ver(a) {
    const t = a.estado.tab || a.q.ver || 'placa', p = tabs([['placa', 'Por placa'], ['terceros', 'Personas y proveedores'], ['lista', 'Por tipo de documento']], t);
    if (t === 'lista') { const { ver, est, ...q } = a.q; return p + await listaCatalogo('documentos', q); }
    const todos = await leer('documentos/' + (t === 'placa' ? 'vehiculos' : 'terceros')), n = (e) => todos.filter((g) => estadoDocs(g) === e).length, q = (a.q._q || '').trim().toLowerCase(), est = a.q.est || '';
    recordar('documentos', todos.flatMap((g) => [...g.documentos, ...g.anteriores]));
    // Si lo buscado es el dueño salen todos sus documentos; si es un documento o número, solo ese
    const l = todos.filter((g) => !est || estadoDocs(g) === est).map((g) => {
      if (!q || g.nombre.toLowerCase().includes(q)) return g;
      const si = (d) => `${d.tipo} ${d.numero || ''}`.toLowerCase().includes(q);
      return { ...g, documentos: g.documentos.filter(si), anteriores: g.anteriores.filter(si), parcial: true };
    }).filter((g) => !g.parcial || g.documentos.length || g.anteriores.length);
    const cuenta = (g, k) => g.documentos.filter((d) => nivelVence(d) === k).length, ven = sumar(todos, (g) => cuenta(g, 'cr')), por = sumar(todos, (g) => cuenta(g, 'al')), [pag, pie] = hojas(l);
    return `${p}${todos.length ? lectura(ven || por ? `<b>${plural(ven, 'documento vencido', 'documentos vencidos')}</b> y ${por} por vencer en los próximos ${num(YO.dias_aviso_documentos)} días.` : 'Todos los documentos registrados están vigentes.', ven ? 'cr' : por ? 'al' : 'ok') : ''}
    ${chips('est', [['', 'Todos', todos.length], ['vencidos', 'Con vencidos', n('vencidos')], ['porvencer', 'Por vencer', n('porvencer')], ['aldia', 'Al día', n('aldia')], ['sin', 'Sin documentos', n('sin')]])}
    <div class="fl-herramientas">${buscador(t === 'placa' ? 'Buscar placa, documento o número' : 'Buscar persona, proveedor o documento')}<span class="fl-ayuda">${icono('lock')} impide despachar si está vencido</span></div>
    ${pag.map((g) => { const v = cuenta(g, 'cr'), x = cuenta(g, 'al'); return tarjeta('', `<div class="fl-tarjeta-cabeza"><h2 class="fl-titulo">${t === 'placa' ? `<button type="button" class="fl-enlace fl-placa" data-ir="vehiculo/${g.id}">${esc(g.nombre)}</button>` : esc(g.nombre)}<span class="fl-doc-de">${esc(g.detalle)}</span></h2>
      <div class="fl-acciones">${v ? pastilla(plural(v, 'vencido', 'vencidos'), 'cr') : ''}${x ? pastilla(`${x} por vencer`, 'al') : ''}${!v && !x && g.documentos.length ? pastilla('Al día', 'ok') : ''}${puede('documentos', 1) ? boton('Agregar', 'documento-nuevo', { i: 'plus', id: g.id, clase: 'chico no-imprimir', mas: `data-campo="${g.campo}" aria-label="Agregar documento a ${esc(g.nombre)}"` }) : ''}</div></div>${listaDocumentos(g.documentos, g.anteriores)}`); }).join('') || vacio('No hay documentos con ese filtro')}${pie}`;
  },
};
