/* Mantenimiento: programación, novedades, órdenes de trabajo y checklist. */
'use strict';

/* ---------- Programación */
const cadaCuanto = (p) => (p.ciclo ? `Parada ${p.parada} de ${p.ciclo.length} del plan, cada ` : 'Cada ') + [p.cada_medida && `${num(p.cada_medida)} ${p.unidad}`, p.cada_dias && plural(p.cada_dias, 'día', 'días')].filter(Boolean).join(' o ');
const cadaParada = (r) => 'cada ' + [r.parada_medida && `${num(r.parada_medida)} km u horas`, r.parada_dias && plural(r.parada_dias, 'día', 'días')].filter(Boolean).join(' o ');
const enLista = (l) => l.join(', ').replace(/, ([^,]*)$/, ' y $1');
const conLoDe = (p) => (p.incluye?.length ? `Incluye todo lo de ${enLista(p.incluye)}. ` : '');
const alTerminar = (p) => (p.sigue ? `Al terminar sigue ${p.sigue}${p.sigue_fecha ? `, hacia el ${fecha(p.sigue_fecha)}` : ''}` : '');
/* El orden de un plan, parada por parada. Los ciclos muy largos se recortan alrededor de la que toca */
function tiraPlan(ciclo) {
  const va = Math.max(0, ciclo.findIndex((x) => x.estado === 'toca')), d = ciclo.length > 12 ? Math.min(Math.max(0, va - 1), ciclo.length - 11) : 0, l = ciclo.slice(d, ciclo.length > 12 ? d + 11 : undefined);
  const nota = (x) => (x.estado === 'hecha' ? 'ya pasó' : x.estado === 'toca' ? (x.fecha && x.fecha > hoyISO() ? `la próxima, ${fecha(x.fecha)}` : 'toca ya') : `después${x.fecha ? `, ${fecha(x.fecha)}` : ''}`);
  return `<ol class="fl-ciclo" aria-label="Orden de las rutinas del plan">${d ? '<li class="mas">…</li>' : ''}${l.map((x, i) => `<li class="${x.estado || ''}"><i>${x.estado === 'hecha' ? icono('check') : d + i + 1}</i><span><b>${esc(x.rutina)}</b>${x.estado ? `<small>${nota(x)}</small>` : ''}</span></li>`).join('')}<li class="mas">${d + l.length < ciclo.length ? `… hasta la ${ciclo.length} ` : ''}y se repite</li></ol>`;
}
const cuandoToca = (f) => { const n = Math.round((new Date(f) - new Date(hoyISO())) / 864e5); return n < 0 ? `hace ${plural(-n, 'día', 'días')}` : n === 0 ? 'hoy' : `en ${plural(n, 'día', 'días')}`; };
/* Parte del intervalo ya recorrida: manda lo que se cumpla primero, kilómetros o días */
const gastado = (p) => Math.max(0, Math.min(100, 100 * Math.max(p.faltan_medida != null ? 1 - p.faltan_medida / p.cada_medida : 0, p.faltan_dias != null ? 1 - p.faltan_dias / p.cada_dias : 0)));
const nivelRutina = (p) => (p.orden_id ? '' : { Vencida: 'cr', Próxima: 'al' }[p.estado] || '');
const filaRutina = (p, elegir) => `<div class="fl-doc fl-prog ${nivelRutina(p)}" role="row"><span role="cell" class="marca no-imprimir">${elegir && !p.orden_id ? `<input type="checkbox" class="elige" value="${p.id}" ${nivelRutina(p) ? 'checked' : ''} aria-label="Incluir ${esc(p.rutina)} en la orden">` : ''}</span>
  <span role="cell" class="rutina"><b>${esc(p.rutina)}</b><small>${cadaCuanto(p)}</small></span>
  <span role="cell" class="falta">${esc(faltaTexto(p))}<span class="fl-avance"><i class="${nivelRutina(p)}" style="width:${gastado(p)}%"></i></span></span>
  <span role="cell" class="toca"><em>Toca: </em>${fecha(p.fecha)}${p.fecha ? `<small>${cuandoToca(p.fecha)}</small>` : ''}</span>
  <span role="cell" class="ultima"><em>Última vez: </em>${fecha(p.ultima_fecha)}${p.ultima_medida != null ? `<small>a los ${num(p.ultima_medida - (p.desfase || 0))} ${p.unidad}</small>` : ''}</span>
  <span role="cell" class="estado">${p.orden_id ? `<button type="button" class="fl-enlace" data-ir="orden/${p.orden_id}">En la OT-${p.orden_id}</button>` : pastilla(p.estado)}</span>
  <span role="cell" class="acc no-imprimir">${puede('programacion', 1) ? botonIcono('pen', 'prog-editar', p.id, 'Corregir última vez', '', `data-f="${p.ultima_fecha || ''}" data-m="${(p.ultima_medida || 0) - (p.desfase || 0)}" ${p.ciclo && !p.orden_id ? `data-p="${p.parada}" data-c="${esc(JSON.stringify(p.ciclo.map((x) => x.rutina)))}"` : ''}`) + (p.orden_id ? '' : botonIcono('trash', 'prog-quitar', p.id, p.plan ? 'Quitar el plan' : 'Quitar rutina', 'peligro', p.plan ? `data-plan="${esc(p.plan)}"` : '')) : ''}</span>
  ${p.ciclo ? `<div role="cell" class="ciclo"><p>${esc(conLoDe(p) + alTerminar(p))}.</p>${tiraPlan(p.ciclo)}</div>` : ''}</div>`;
/* Trabajos de rutina que se quitaron de una orden: siguen a la vista hasta que se hagan */
const avisoPendientes = (l) => (l?.length ? lectura(`<b>${l.length === 1 ? 'Un trabajo de rutina quedó' : `${l.length} trabajos de rutina quedaron`} sin hacer:</b><ul class="fl-pendientes">${l.map((n) => `<li>${esc(n.descripcion)} <button type="button" class="fl-enlace" data-ir="${n.orden_id ? `orden/${n.orden_id}` : `novedades?vehiculo=${n.vehiculo_id}`}">${n.orden_id ? `Se hace en la OT-${n.orden_id}` : 'Resolver'}</button></li>`).join('')}</ul>`, 'al') : '');
const listaRutinas = (l, elegir) => (l.length ? `${avisoPendientes(l[0].pendientes)}<div role="table" aria-label="Rutinas"><div class="fl-doc fl-prog titulos" role="row">${['', 'Rutina', 'Cuánto falta', 'Toca el', 'Última vez', 'Estado', ''].map((t) => `<span role="columnheader">${t}</span>`).join('')}</div>${l.map((p) => filaRutina(p, elegir)).join('')}</div>` : '<p class="fl-ayuda">No tiene rutinas programadas.</p>');
const estadoRutinas = (l) => { const libres = l.filter((p) => !p.orden_id).map((p) => p.estado); return !l.length ? 'Sin rutinas' : ['Vencida', 'Próxima', 'Sin datos'].find((e) => libres.includes(e)) || (libres.length < l.length ? 'En orden' : 'Al día'); };

function programacionPorSemana(todo) {
  const sem = [...Array(8)].map((_, i) => ({ d: masDias(hoyISO(), i * 7), h: masDias(hoyISO(), i * 7 + 6), l: [] }));
  const pend = todo.filter((p) => p.fecha && !p.orden_id), atras = { titulo: 'Vencidas, hacer ya', l: pend.filter((p) => p.estado === 'Vencida') };
  pend.filter((p) => p.estado !== 'Vencida').forEach((p) => (p.fecha < hoyISO() ? sem[0] : sem.find((x) => p.fecha <= x.h))?.l.push(p));
  const pico = sem.reduce((x, y) => (y.l.length > x.l.length ? y : x));
  const corta = (s) => `${fecha(s.d).slice(0, -5)} a ${fecha(s.h).slice(0, -5)}`;
  return `${lectura(`Las fechas salen del recorrido diario real de cada vehículo.${pico.l.length ? ` La semana más cargada es la del ${fecha(pico.d)}, con ${plural(pico.l.length, 'rutina', 'rutinas')}.` : ''}`)}
  ${grafica('Cuánto trabajo viene cada semana', 'Número de rutinas que tocan en cada una de las próximas 8 semanas. Sirve para reservar taller y repartir la carga.', barras([...(atras.l.length ? [{ t: 'Vencidas', v: atras.l.length, nivel: 'cr' }] : []), ...sem.map((s, i) => ({ t: i ? corta(s) : 'Próximos 7 días', v: s.l.length, globo: `${corta(s)}\n${plural(s.l.length, 'rutina', 'rutinas')}\n${[...new Set(s.l.map((x) => x.placa))].join(', ')}` }))], { fmt: num }), { i: 'calendar-week' })}
  <div class="fl-dos">${[...(atras.l.length ? [atras] : []), ...sem.map((s, i) => ({ ...s, titulo: i ? corta(s) : 'Próximos 7 días' }))].filter((s) => s.l.length).map((s) => {
    const g = Object.values(s.l.reduce((r, p) => { (r[p.placa] ||= []).push(p); return r; }, {})).sort((x, y) => x[0].placa.localeCompare(y[0].placa));
    return tarjeta('', `<div class="fl-tarjeta-cabeza"><h2 class="fl-titulo">${s.titulo}</h2>${s.l.length ? pastilla(plural(s.l.length, 'rutina', 'rutinas'), s === atras ? 'cr' : '') : ''}</div><div class="fl-lista">${g.map((x) => `<button type="button" class="fl-item ${s === atras ? 'cr' : ''}" data-ir="programacion?vehiculo=${x[0].vehiculo_id}"><div><b class="fl-placa">${esc(x[0].placa)}</b>${x.map((p) => `<small>${esc(p.rutina)}, ${fecha(p.fecha)}</small>`).join('')}</div>${icono('chevron-right')}</button>`).join('')}</div>`);
  }).join('')}</div>`;
}
VISTAS.programacion = {
  titulo: 'Programación', grupo: 'Mantenimiento',
  acciones: () => (puede('programacion', 1) ? boton('Programar rutina', 'programar', { i: 'plus', clase: 'principal' }) : ''),
  async ver(a) {
    if (a.q.vehiculo) a.estado.tab = 'placa';
    const t = a.estado.tab || 'placa', [todo, veh] = await Promise.all([leer('programacion'), opciones('vehiculos')]), p = tabs([['placa', 'Por placa'], ['semanas', 'Por semana']], t);
    if (t === 'semanas') return p + programacionPorSemana(todo);
    const grupos = veh.filter((v) => v.activo).map((v) => ({ v, l: todo.filter((x) => x.vehiculo_id === v.id) })).sort((x, y) => x.v.t.localeCompare(y.v.t));
    const n = (e) => grupos.filter((g) => estadoRutinas(g.l) === e).length, q = (a.q._q || '').trim().toLowerCase(), est = a.q.estado || '';
    const l = grupos.filter((g) => (!a.q.vehiculo || g.v.id == a.q.vehiculo) && (!est || estadoRutinas(g.l) === est)).map((g) => (!q || g.v.t.toLowerCase().includes(q) ? g : { ...g, l: g.l.filter((x) => x.rutina.toLowerCase().includes(q)), parcial: true })).filter((g) => !g.parcial || g.l.length);
    const libres = todo.filter((x) => !x.orden_id), ven = libres.filter((x) => x.estado === 'Vencida').length, pro = libres.filter((x) => x.estado === 'Próxima').length;
    const juntas = grupos.filter((g) => g.l.filter(nivelRutina).length > 1).map((g) => esc(g.v.t)), [pag, pie] = hojas(l), orden = puede('ordenes', 1);
    return `${p}${ven || pro ? lectura(`<b>${plural(ven, 'rutina vencida', 'rutinas vencidas')}</b> y ${plural(pro, 'próxima', 'próximas')}.${juntas.length ? ` ${juntas.slice(0, 5).join(', ')} ${juntas.length === 1 ? 'tiene' : 'tienen'} varias que se pueden hacer en una sola parada.` : ''}`, ven ? 'cr' : 'al') : ''}
    ${chips('estado', [['', 'Todos', grupos.length], ['Vencida', 'Con vencidas', n('Vencida')], ['Próxima', 'Próximas', n('Próxima')], ['En orden', 'En orden de trabajo', n('En orden')], ['Al día', 'Al día', n('Al día')], ['Sin datos', 'Sin datos', n('Sin datos')], ['Sin rutinas', 'Sin rutinas', n('Sin rutinas')]].filter(([k, , c]) => c || !k || k === 'Vencida'))}
    <div class="fl-herramientas">${buscador('Buscar placa o rutina')}${a.q.vehiculo ? boton('Ver toda la flota', 'ir', { id: 'programacion' }) : ''}</div>
    ${pag.map(({ v, l: r }) => { const x = r.filter((y) => nivelRutina(y) === 'cr').length, z = r.filter((y) => nivelRutina(y) === 'al').length; return tarjeta('', `<div class="fl-tarjeta-cabeza"><h2 class="fl-titulo"><button type="button" class="fl-enlace fl-placa" data-ir="vehiculo/${v.id}">${esc(v.t)}</button><span class="fl-doc-de">${esc([v.tipo, `${num(v.odometro)} ${v.medida}`, r[0]?.uso_diario && `recorre ${num(r[0].uso_diario)} ${v.medida} al día`].filter(Boolean).join(' · '))}</span></h2>
      <div class="fl-acciones">${x ? pastilla(plural(x, 'vencida', 'vencidas'), 'cr') : ''}${z ? pastilla(plural(z, 'próxima', 'próximas'), 'al') : ''}${estadoRutinas(r) === 'Al día' ? pastilla('Al día', 'ok') : ''}${orden && r.some((y) => !y.orden_id) ? boton('Crear orden con lo marcado', 'prog-orden', { i: 'screwdriver-wrench', id: v.id, clase: 'chico no-imprimir' }) : ''}${!r.length && puede('programacion', 1) ? boton('Programar rutina', 'programar', { i: 'plus', id: v.id, clase: 'chico no-imprimir' }) : ''}</div></div>${listaRutinas(r, orden)}`); }).join('') || vacio('No hay vehículos con ese filtro')}${pie}`;
  },
};
const campoDeParada = (ciclo) => ({ n: 'paso', e: '¿Cuál toca ahora?', t: 'ref', req: 1, ancho: 1, lista: ciclo.map((r, i) => ({ id: i + 1, t: `${i + 1}. ${r}` })) });
const campoParada = (ciclo, v) => { const f = campoDeParada(ciclo); return campoHtml(f, v, f.lista); };
ACC['prog-orden'] = (id, b) => {
  const s = $$('.elige:checked', b.closest('.fl-tarjeta'));
  if (!s.length) return avisar('Marque al menos una rutina de este vehículo.', 'al');
  nuevaOrden({ vehiculo_id: +id, tipo: 'Preventivo', descripcion: 'Mantenimiento programado', programaciones: s.map((x) => +x.value) });
};
ACC.programar = async (vid) => {
  const [rut, veh] = await Promise.all([opciones('rutinas'), opciones('vehiculos')]);
  if (!rut.length) return ventana('Programar rutina', vacio('Primero cree las rutinas', 'Están en Listas y configuración, Rutinas.', 'list'));
  const lista = (r) => { const x = rut.find((y) => y.id == r); return veh.filter((v) => v.activo && (vid ? v.id == vid : x && (!x.tipo_vehiculo || v.tipo === x.tipo_vehiculo) && (!x.marca || v.marca === x.marca))); };
  // Un plan se programa una sola vez: entra por su primera rutina y se dice cuál toca ahora
  const ops = rut.filter((r) => !r.ciclo || r.primera === 1).map((r) => (r.ciclo ? { ...r, t: `${r.plan} (plan: ${[...new Set(r.ciclo)].join(', ')})` } : r));
  formulario('Programar rutina', [{ n: 'rutina_id', e: 'Rutina o plan', t: 'ref', lista: ops, req: 1, ancho: 1 }, { n: 'ultima_fecha', e: 'Fecha del último mantenimiento', t: 'fecha', def: 'hoy', req: 1, ayuda: 'Desde ahí se cuenta la próxima parada.' }, ...(vid ? [{ n: 'ultima_medida', e: 'Lectura de esa vez', t: 'numero', ayuda: 'Vacío: la lectura actual.' }] : [])], {}, async (d, f) => {
    const r = await enviar('programacion', { ...d, vehiculos: $$('.vh:checked', f).map((x) => +x.value) });
    avisar(`Rutina programada en ${plural(r.creadas, 'vehículo', 'vehículos')}.${r.ya_estaban ? ` ${r.ya_estaban} ya la tenían.` : ''}`);
    recargar();
  }, { boton: 'Programar', despues: `<div id="plan"></div><div><h3>Vehículos</h3><p class="fl-ayuda">Aparecen los que corresponden al tipo y la marca de la rutina.</p><div id="vhs" class="fl-campos" style="margin-top:8px"></div></div>`, alAbrir(f) {
    const pintar = () => {
      const c = ops.find((r) => r.id == f.rutina_id.value)?.ciclo;
      $('#plan', f).innerHTML = c ? `${tiraPlan(c.map((rutina) => ({ rutina })))}<div class="fl-campos" style="margin-top:12px">${campoParada(c, 1)}</div>` : '';
      $('#vhs', f).innerHTML = lista(f.rutina_id.value).map((v) => `<label class="fl-check"><input type="checkbox" class="vh" value="${v.id}" checked>${esc(v.t)}</label>`).join('') || '<span class="fl-ayuda">Elija la rutina.</span>'; };
    f.rutina_id.addEventListener('change', pintar); pintar();
  } });
};
ACC['prog-editar'] = (id, b) => formulario(b.dataset.c ? 'Corregir la última vez o cuál toca' : 'Corregir la última vez', [...(b.dataset.c ? [campoDeParada(JSON.parse(b.dataset.c))] : []), { n: 'ultima_fecha', e: 'Fecha', t: 'fecha', req: 1 }, { n: 'ultima_medida', e: 'Lectura del tablero', t: 'numero', req: 1 }], { paso: b.dataset.p, ultima_fecha: b.dataset.f, ultima_medida: b.dataset.m }, async (d) => { await api('PUT', 'programacion/' + id, d); recargar(); }, { angosta: true });
ACC['prog-quitar'] = (id, b) => confirmar(b.dataset.plan ? 'Quitar el plan' : 'Quitar la rutina', b.dataset.plan ? `El vehículo deja de tener el plan «${b.dataset.plan}», con todas sus rutinas.` : 'El vehículo deja de tener esta rutina programada.', async () => { await api('DELETE', 'programacion/' + id); recargar(); }, { boton: 'Quitar', peligro: true });

/* ---------- Novedades: decidir por vehículo */
VISTAS.novedades = {
  titulo: 'Novedades', grupo: 'Mantenimiento',
  acciones: () => (puede('novedades', 1) ? `<button type="button" class="fl-btn principal" data-acc="rapido" data-id="novedades">${icono('plus')}Novedad</button>` : ''),
  async ver(a) {
    const t = a.estado.tab || (puede('ordenes') ? 'decidir' : 'todas');
    const pest = puede('ordenes') ? tabs([['decidir', 'Por decidir'], ['todas', 'Todas']], t) : '';
    if (t === 'todas') return pest + await listaCatalogo('novedades', a.q);
    let g = await leer('novedades/triage');
    if (a.q.vehiculo) g = g.filter((x) => x.vehiculo_id == a.q.vehiculo);
    if (a.q._q) g = g.filter((x) => (x.placa + x.novedades.map((n) => n.descripcion).join()).toLowerCase().includes(a.q._q.toLowerCase()));
    const total = g.reduce((s, x) => s + x.novedades.length, 0), rep = g.flatMap((x) => x.novedades).filter((n) => n.parecidas).length, vol = g.flatMap((x) => x.novedades).filter((n) => n.volvio).length;
    return `${pest}${total ? lectura(`<b>${plural(total, 'novedad', 'novedades')}</b> en ${plural(g.length, 'vehículo', 'vehículos')}, del más urgente al menos.${rep ? ` ${rep} parecen repetidas: únalas.` : ''}${vol ? ` En ${vol} la falla volvió después de una reparación.` : ''}`, 'al') : ''}
    <div class="fl-herramientas">${buscador('Buscar placa o novedad')}${a.q.vehiculo ? boton('Ver toda la flota', 'ir', { id: 'novedades' }) : ''}</div>
    ${g.map((x) => tarjeta('', `<div class="fl-tarjeta-cabeza"><h2 class="fl-titulo"><button type="button" class="fl-enlace fl-placa" data-ir="vehiculo/${x.vehiculo_id}">${esc(x.placa)}</button>${pastilla(x.estado)}</h2>${puede('novedades', 1) ? `<div class="fl-acciones"><span class="fl-ayuda pista">Marque una o varias para decidir</span>${puede('ordenes', 1) ? boton('Crear orden', 'nov', { i: 'screwdriver-wrench', id: 'orden_nueva', clase: 'chico', mas: `data-v="${x.vehiculo_id}" disabled` }) : ''}${x.ordenes.length && puede('ordenes', 1) ? boton(`Agregar a una orden abierta`, 'nov', { id: 'orden_abierta', clase: 'chico', mas: `data-ot="${x.ordenes.map((o) => o.id)}" disabled` }) : ''}${x.novedades.length > 1 ? boton('Unir repetidas', 'nov', { id: 'unir', clase: 'chico', mas: 'data-min="2" disabled' }) : ''}${boton('Ya se solucionó', 'nov', { id: 'solucionada', clase: 'chico', mas: 'disabled' })}${boton('Descartar', 'nov', { id: 'descartar', clase: 'chico peligro', mas: 'disabled' })}</div>` : ''}</div>
      <div class="fl-lista">${x.novedades.map((n) => `<label class="fl-item ${n.prioridad === 'Urgente' || n.inmoviliza ? 'cr' : n.prioridad === 'Media' ? 'al' : ''}"><input type="checkbox" class="nv" value="${n.id}" style="width:18px;height:18px;flex:none"><div><b>${esc(n.descripcion)}</b><small>${esc(n.sistema)} · ${n.dias ? `hace ${plural(n.dias, 'día', 'días')}` : 'hoy'}${n.veces > 1 ? ` · reportada ${n.veces} veces` : ''}${n.volvio ? ` · ya se había reparado el ${fecha(n.volvio.resuelta)}${n.volvio.orden_id ? ` (OT-${n.volvio.orden_id})` : ''}` : ''}</small></div>
      ${n.trabajo_id ? pastilla('Pendiente de rutina', 'azul') : ''}${n.parecidas ? pastilla('Posible repetida', 'azul') : ''}${n.volvio ? pastilla('Volvió a fallar', 'cr') : ''}${n.inmoviliza ? pastilla('No puede operar', 'cr') : ''}${pastilla(n.prioridad)}${botonIcono('image', 'adjuntos', n.id, 'Fotos', '', 'data-ent="novedades"')}</label>`).join('')}</div>`)).join('') || vacio('No hay novedades por decidir')}`;
  },
};
document.addEventListener('change', (e) => {
  if (!e.target.matches?.('.nv')) return;
  const c = e.target.closest('.fl-tarjeta'), n = $$('.nv:checked', c).length;
  $$('[data-acc=nov]', c).forEach((b) => { b.disabled = n < +(b.dataset.min || 1); });
  $('.pista', c).textContent = n ? plural(n, 'elegida', 'elegidas') : 'Marque una o varias para decidir';
});
ACC.nov = (accion, b) => {
  const ids = $$('.nv:checked', b.closest('.fl-tarjeta')).map((x) => +x.value);
  if (!ids.length) return avisar('Marque primero las novedades de este vehículo.', 'al');
  const mandar = async (d = {}) => { const r = await enviar('novedades/decidir', { ids, accion, ...d }); if (r.orden_id) ir('orden/' + r.orden_id); else { avisar('Listo.'); recargar(); } };
  if (accion === 'orden_nueva') return formulario(`Orden con ${plural(ids.length, 'novedad', 'novedades')}`, [{ n: 'nota', e: 'Qué se va a hacer', t: 'largo', ayuda: 'Vacío: se usa la descripción de las novedades.' }, { n: 'proveedor_id', e: 'Taller externo', t: 'ref', ref: 'proveedores', ayuda: 'Ninguno: se hace en el taller propio.' }], {}, mandar, { boton: 'Crear orden', angosta: true });
  if (accion === 'orden_abierta') { const ots = b.dataset.ot.split(','); return ots.length === 1 ? mandar({ orden_id: +ots[0] }) : formulario('Agregar a una orden abierta', [{ n: 'orden_id', e: 'Orden', t: 'opcion', op: ots, req: 1 }], {}, (d) => mandar({ orden_id: +d.orden_id }), { angosta: true }); }
  if (accion === 'unir') return confirmar('Unir novedades', 'Queda la más antigua, con la prioridad más alta y la suma de reportes.', () => mandar(), { boton: 'Unir' });
  confirmar(accion === 'descartar' ? 'Descartar novedades' : 'Marcar como solucionadas', `${plural(ids.length, 'novedad', 'novedades')} sin orden de trabajo.`, mandar, { motivo: accion === 'descartar' ? 'Por qué se descarta' : 'Qué se hizo', boton: accion === 'descartar' ? 'Descartar' : 'Guardar', peligro: accion === 'descartar' });
};

/* ---------- Órdenes */
const atrasada = (o) => o.estado === 'En proceso' && o.prometida && o.prometida < hoyISO();
/* conEstado: para listas mezcladas (la ficha); en Órdenes el estado ya es el título del grupo */
const tablaOrdenes = (l, conEstado) => tabla([{ t: 'Orden', a: '12%', v: (o) => `<b>OT-${o.id}</b><small>${esc(o.tipo)}</small>` }, conEstado ? { t: 'Estado', a: '14%', v: (o) => pastilla(o.estado) } : { t: 'Vehículo', a: '12%', clase: 'placa', v: (o) => esc(o.placa) },
  { t: 'Trabajo', v: (o) => `${esc(o.descripcion)}<small>${esc(o.proveedor || 'Taller propio')}</small>` }, { t: 'Responsable', a: '13%', v: (o) => `${esc(o.responsable || 'Sin asignar')}<small>creada el ${fecha(o.fecha)}</small>` }, { t: 'Prometida', a: '14%', v: (o) => (o.prometida ? `${fecha(o.prometida)}${['Preorden', 'Aprobada', 'En proceso'].includes(o.estado) ? `<small>${cuandoToca(o.prometida)}</small>` : ''}` : '—') },
  { t: 'Avance', a: '13%', v: (o) => (o.trabajos ? `<span class="fl-nivel-caja">${o.terminados || 0} de ${plural(o.trabajos, 'trabajo', 'trabajos')}<span class="fl-nivel"><i style="width:${(100 * (o.terminados || 0)) / o.trabajos}%"></i></span></span>` : '<span class="sub">Sin trabajos</span>') }, { t: 'Valor', a: '13%', der: 1, v: (o) => pesos(o.total) }], l,
{ ir: (o) => 'orden/' + o.id, nada: 'No hay órdenes', nivel: (o) => (atrasada(o) ? 'cr' : '') });
const ETAPAS = { Preorden: 'Esperan aprobación', Aprobada: 'Aprobadas, por empezar', 'En proceso': 'En el taller', 'Cierre técnico': 'Trabajo terminado, falta revisar costos y factura' };
VISTAS.ordenes = {
  titulo: 'Órdenes de trabajo', grupo: 'Mantenimiento',
  acciones: () => (puede('ordenes', 1) ? boton('Orden', 'orden-nueva', { i: 'plus', clase: 'principal' }) : ''),
  async ver(a) {
    const e = a.q.estado || '', f = { _q: a.q._q, tipo: a.q.tipo }, cerradas = ['Cerrada', 'Anulada'].includes(e), ab = await leer('ordenes?' + qs({ ...f, estado: 'abiertas' })), l = cerradas ? await leer('ordenes?' + qs({ ...f, estado: e })) : ab.filter((o) => !e || o.estado === e);
    const n = (x) => ab.filter((o) => o.estado === x).length, tarde = ab.filter(atrasada), s = (x) => sumar(x, (o) => o.total);
    const gs = cerradas ? agrupar(l, (o) => (o.cierre || o.cierre_tecnico || o.fecha).slice(0, 7)).sort((x, y) => y[0].localeCompare(x[0])).map(([k, g]) => [nombreMes(k), g]) : Object.keys(ETAPAS).map((k) => [k, l.filter((o) => o.estado === k)]).filter(([, g]) => g.length);
    return `<div class="fl-kpis">${kpi('Abiertas', ab.length, `por ${corto(s(ab))}`)}${kpi('Atrasadas', tarde.length, 'pasaron la fecha prometida', { nivel: tarde.length ? 'cr' : '' })}${kpi('Esperan aprobación', n('Preorden'), corto(s(ab.filter((o) => o.estado === 'Preorden'))))}${kpi('Sin cierre final', n('Cierre técnico'), 'falta revisar costos')}</div>
    ${chips('estado', [['', 'Abiertas', ab.length], ...Object.keys(ETAPAS).map((k) => [k, NOMBRE_ESTADO[k] || k, n(k)]), ['Cerrada', 'Cerradas'], ['Anulada', 'Anuladas']])}
    <div class="fl-herramientas">${buscador('Buscar orden, placa, taller o trabajo')}${selector('tipo', ['Preventivo', 'Correctivo', 'Mejora'], 'Todos los tipos')}</div>
    <div class="fl-grupos">${gs.map(([k, g], i) => { const t = g.filter(atrasada).length; return grupo('ot-' + k, ETAPAS[k] || k, tablaOrdenes(g), { i: cerradas ? 'calendar' : { Preorden: 'hourglass-half', Aprobada: 'thumbs-up', 'En proceso': 'screwdriver-wrench', 'Cierre técnico': 'file-invoice-dollar' }[k], abierto: !cerradas || !i, sub: plural(g.length, 'orden', 'órdenes'), der: `${t ? pastilla(plural(t, 'atrasada', 'atrasadas'), 'cr') : ''}${pesos(s(g))}` }); }).join('') || tarjeta('', vacio('No hay órdenes con esos filtros', '', 'screwdriver-wrench'))}</div>${l.length === 500 ? '<p class="fl-ayuda">Se muestran las 500 más recientes: use la búsqueda para ver otras.</p>' : ''}`;
  },
};
ACC['orden-nueva'] = (vid) => nuevaOrden({ vehiculo_id: vid ? +vid : undefined });
const nuevaOrden = (v) => formulario('Nueva orden de trabajo', [{ n: 'vehiculo_id', e: 'Vehículo', t: 'ref', ref: 'vehiculos', req: 1 }, { n: 'tipo', e: 'Tipo', t: 'opcion', op: ['Preventivo', 'Correctivo', 'Mejora'], def: 'Correctivo', req: 1 }, { n: 'prioridad', e: 'Prioridad', t: 'opcion', op: ['Baja', 'Media', 'Urgente'], def: 'Media', req: 1 },
  { n: 'proveedor_id', e: 'Taller externo', t: 'ref', ref: 'proveedores', ayuda: 'Ninguno: taller propio.' }, { n: 'responsable_id', e: 'Responsable', t: 'ref', ref: 'personal' }, { n: 'prometida', e: 'Fecha prometida', t: 'fecha' }, { n: 'medida', e: 'Lectura del tablero', t: 'numero' }, { n: 'descripcion', e: 'Qué se va a hacer', t: 'largo', req: 1 },
  { n: 'inmoviliza', e: 'El vehículo queda detenido', t: 'si_no', def: 1 }, { n: 'directa', e: 'Urgente: empezar ya, sin esperar aprobación', t: 'si_no', def: 0 }], v, async (d) => { const r = await enviar('ordenes', { ...d, programaciones: v.programaciones || [] }); olvidarOpciones(); ir('orden/' + r.id); }, { boton: 'Crear orden' });

const minutos = (m) => (m ? `${Math.floor(m / 60)} h ${Math.round(m % 60)} min` : '—');
VISTAS.orden = {
  titulo: 'Orden de trabajo', grupo: 'Mantenimiento', menu: 'ordenes',
  async ver(a) {
    const o = await leer('ordenes/' + a.id), ed = puede('ordenes', 1) && ['Preorden', 'Aprobada', 'En proceso'].includes(o.estado), pr = o.estado === 'En proceso' && puede('ordenes', 1), costo = puede('ordenes', 1) && ed || (o.estado === 'Cierre técnico' && puede('ordenes', 1));
    a.o = o;
    const pasos = ['Preorden', 'Aprobada', 'En proceso', 'Cierre técnico', 'Cerrada'], k = pasos.indexOf(o.estado), gar = o.items.filter((i) => i.garantia), falta = o.falta_aprobacion;
    const jefe = esRol('admin', 'coordinador'), aprueba = o.total > o.limite ? esRol('admin') : jefe;
    const acc = !puede('ordenes', 1) ? '' : [
      ((o.estado === 'Preorden' || (falta && k > 0 && k < 4)) && aprueba) && boton('Aprobar', 'ot', { i: 'check', id: 'aprobar', clase: o.estado === 'Preorden' ? 'principal' : '' }),
      o.estado === 'Aprobada' && boton('Empezar trabajo', 'ot', { i: 'play', id: 'iniciar', clase: 'principal' }), o.estado === 'En proceso' && boton('Terminar y devolver el vehículo', 'ot', { i: 'flag-checkered', id: 'cierre_tecnico', clase: 'principal' }),
      o.estado === 'Cierre técnico' && jefe && boton('Revisar y cerrar', 'ot', { i: 'lock', id: 'cerrar', clase: 'principal' }), o.estado === 'Cerrada' && esRol('admin') && boton('Reabrir', 'ot', { i: 'lock-open', id: 'reabrir' }), ed && jefe && boton('Anular', 'ot', { i: 'ban', id: 'anular', clase: 'peligro' })].filter(Boolean).join('');
    const filas = (t) => o.items.filter((i) => i.tipo === t);
    const val = (i) => (costo && !i.entregada ? `<button type="button" class="fl-enlace" data-acc="item-editar" data-id="${i.id}">${pesos(i.valor)}</button>` : pesos(i.valor));
    return `<div class="solo-imprimir"><h1>${esc(YO.empresa)}</h1><p>${YO.nit ? 'NIT ' + esc(YO.nit) : ''}</p></div>
    <div class="fl-cabeza"><div><h1>OT-${o.id} ${pastilla(o.estado)}${o.prioridad === 'Urgente' ? pastilla('Urgente') : ''}</h1><p><button type="button" class="fl-enlace fl-placa" data-ir="vehiculo/${o.vehiculo_id}">${esc(o.placa)}</button> ${esc([o.vehiculo_tipo, o.marca, o.linea].filter(Boolean).join(' '))}</p></div><div class="fl-acciones no-imprimir">${acc}${boton('Imprimir', 'imprimir', { i: 'print' })}</div></div>
    ${o.estado === 'Anulada' ? lectura(`Anulada: ${esc(o.motivo)}`, 'al') : etapas([['Creada', o.fecha, o.creado_por], ['Aprobada', o.aprobada_en, o.aprobada_por], ['En el taller', o.inicio, o.responsable || o.proveedor], ['Trabajo terminado', o.cierre_tecnico], ['Cerrada', o.cierre]], o.estado === 'Preorden' ? 0 : k, o.paso, { vence: ['Preorden', 'Aprobada', 'En proceso'].includes(o.estado) ? o.prometida : null })}
    ${falta ? lectura(`El valor supera ${pesos(o.limite)}: necesita aprobación de un administrador${o.aprobada_por ? ' de nuevo, porque subió después de aprobada' : ''}.`, 'al') : ''}
    ${gar.length && !['Cerrada', 'Anulada'].includes(o.estado) ? lectura(`<b>Reclame la garantía antes de pagar:</b> ${gar.map((i) => `${esc(i.descripcion)} se hizo en la OT-${i.garantia.orden_id} con ${esc(i.garantia.proveedor)} y tiene garantía hasta el ${fecha(i.garantia.hasta)}`).join('; ')}.`, 'cr') : ''}
    ${ed ? `<div class="fl-acciones no-imprimir">${boton('Responsable y fecha', 'ot-cambiar', { i: 'user-clock' })}${pr && o.items.some((i) => (i.tipo === 'Trabajo' ? i.estado !== 'Terminado' : i.inventariable && !i.entregada)) ? boton('Entregar repuestos y terminar todo', 'ot-todo', { i: 'check-double' }) : ''}${puede('compras', 1) && faltanRep(o).length ? boton(`Pedir ${plural(faltanRep(o).length, 'repuesto que falta', 'repuestos que faltan')}`, 'ot-comprar', { i: 'cart-shopping' }) : ''}</div>` : ''}
    ${tarjeta('', `<div class="fl-datos">${dato('Qué se va a hacer', esc(o.descripcion))}${dato('Tipo', esc(o.tipo))}${dato('Taller', esc(o.proveedor || 'Propio'))}${dato('Responsable', esc(o.responsable))}${dato('Creada', fechaHora(o.fecha))}${dato('Prometida', fecha(o.prometida))}${dato('Lectura', o.medida ? `${num(o.medida)} ${o.unidad}` : '—')}${dato('Aprobó', esc(o.aprobada_por))}${dato('Factura', esc(o.factura))}${dato('Rutinas', o.rutinas.map((r) => esc(r.nombre) + (r.sigue ? `<br><small>${esc(conLoDe(r))}Al terminar sigue ${esc(r.sigue)}</small>` : '')).join('<br>'))}</div>`)}
    ${tarjeta('Trabajos', tabla([{ t: 'Trabajo', clase: 'largo', v: (i) => esc(i.descripcion) + (i.garantia ? ' ' + pastilla('En garantía', 'cr') : '') }, { t: 'Estado', v: (i) => pastilla(i.estado, i.estado === 'Terminado' ? 'ok' : i.estado === 'En curso' ? 'azul' : i.estado === 'Pendiente' ? '' : 'al') }, { t: 'Mecánico', v: (i) => (ed ? `<button type="button" class="fl-enlace" data-acc="item-editar" data-id="${i.id}">${esc(i.mecanico || 'Asignar')}</button>` : esc(i.mecanico || '—')) },
      { t: 'Tiempo', v: (i) => minutos(i.minutos_ahora ?? i.minutos) + (i.minutos_estandar ? ` <span class="sub">de ${minutos(i.minutos_estandar)}</span>` : '') }, { t: 'Valor', der: 1, v: val }, { t: 'IVA', der: 1, v: (i) => num(i.iva) + ' %' }, { t: 'Total', der: 1, v: (i) => pesos(i.cantidad * i.valor * (1 + i.iva / 100)) },
      ...(ed ? [{ t: '', v: (i) => `<div class="acc no-imprimir">${pr ? (i.estado === 'En curso' ? botonIcono('pause', 'crono', i.id, 'Pausar', '', 'data-a="pausar"') : i.estado !== 'Terminado' ? botonIcono('play', 'crono', i.id, 'Iniciar', '', 'data-a="iniciar"') : '') + (i.estado !== 'Terminado' ? botonIcono('check', 'crono', i.id, 'Terminar', '', 'data-a="terminar"') : botonIcono('rotate-left', 'crono', i.id, 'Volver a abrir', '', 'data-a="reabrir"')) : ''}${botonIcono('trash', 'item-quitar', i.id, 'Quitar', 'peligro', i.de_rutina ? 'data-r="1"' : '')}</div>` }] : [])], filas('Trabajo'), { nada: 'Sin trabajos' }), { i: 'wrench', acciones: ed ? boton('Trabajo', 'item-trabajo', { i: 'plus', clase: 'chico' }) : '' })}
    ${tarjeta('Repuestos', tabla([{ t: 'Repuesto', clase: 'largo', v: (i) => esc(i.descripcion) + (i.garantia ? ' ' + pastilla('En garantía', 'cr') : '') }, { t: 'Cantidad', der: 1, v: (i) => `${esc(cantidad(i.cantidad, i.unidad))}` }, { t: 'Bodega', v: (i) => (i.inventariable ? i.entregada ? pastilla('Entregado', 'ok') : `${esc(i.bodega)} <span class="${i.existencia < i.cantidad ? '' : 'sub'}">(hay ${num(i.existencia, 2)})</span>` : 'Compra directa') },
      { t: 'Valor', der: 1, v: val }, { t: 'IVA', der: 1, v: (i) => num(i.iva) + ' %' }, { t: 'Total', der: 1, v: (i) => pesos(i.cantidad * i.valor * (1 + i.iva / 100)) }, ...(ed ? [{ t: '', v: (i) => `<div class="acc no-imprimir">${pr && i.inventariable && !i.entregada ? boton('Entregar', 'crono', { id: i.id, clase: 'chico', mas: 'data-a="entregar"' }) : ''}${botonIcono('trash', 'item-quitar', i.id, 'Quitar', 'peligro')}</div>` }] : [])], filas('Repuesto'), { nada: 'Sin repuestos' }), { i: 'gears', acciones: ed ? boton('Repuesto', 'item-repuesto', { i: 'plus', clase: 'chico' }) : '' })}
    <div class="fl-kpis compactos">${kpi('Mano de obra', pesos(filas('Trabajo').reduce((s, i) => s + i.cantidad * i.valor * (1 + i.iva / 100), 0)))}${kpi('Repuestos', pesos(filas('Repuesto').reduce((s, i) => s + i.cantidad * i.valor * (1 + i.iva / 100), 0)))}${kpi('Total', pesos(o.total))}</div>
    ${o.novedades.length ? tarjeta('Novedades que atiende', `<div class="fl-lista">${o.novedades.map((n) => `<div class="fl-item"><div><b>${esc(n.descripcion)}</b><small>${esc(n.sistema)}, reportada el ${fecha(n.fecha)}</small></div>${pastilla(n.estado)}</div>`).join('')}</div>`, { i: 'triangle-exclamation' }) : ''}
    <div class="fl-dos no-imprimir">${tarjeta('Seguimiento', `<div class="fl-lista">${o.seguimientos.map((s) => `<div class="fl-item"><div>${esc(s.texto)}<small>${esc(s.usuario)}, ${fechaHora(s.momento)}</small></div></div>`).join('')}</div>`, { i: 'comments', acciones: puede('ordenes', 1) ? boton('Anotar', 'ot-seguir', { i: 'plus', clase: 'chico' }) : '' })}${tarjeta('Fotos y facturas', await adjuntosHtml('ordenes', o.id, puede('ordenes', 1)), { i: 'paperclip' })}</div>
    <div class="solo-imprimir" style="margin-top:60px"><div class="fl-dos"><p>_______________________<br>Entrega</p><p>_______________________<br>Recibe a satisfacción</p></div></div>`;
  },
};
ACC.ot = (accion) => {
  const o = actual.o, mandar = async (d = {}) => { await enviar(`ordenes/${o.id}/${accion}`, d); olvidarOpciones(); avisar({ aprobar: 'Orden aprobada.', iniciar: 'El vehículo quedó en taller.', cierre_tecnico: 'Trabajo terminado: el vehículo vuelve a operar.', cerrar: 'Orden cerrada.', reabrir: 'Orden abierta otra vez.', anular: 'Orden anulada.' }[accion]); recargar(); };
  const lect = { n: 'medida', e: `Lectura del tablero (${o.unidad})`, t: 'numero', req: 1 };
  if (accion === 'aprobar') return confirmar(`Aprobar la OT-${o.id}`, `Valor: ${pesos(o.total)}. Si después sube por encima del límite, habrá que aprobarla otra vez.`, () => mandar(), { boton: 'Aprobar' });
  if (accion === 'iniciar') return formulario('Empezar el trabajo', [lect], { medida: o.odometro }, mandar, { boton: 'Empezar', angosta: true });
  if (accion === 'cierre_tecnico') return formulario('Terminar y devolver el vehículo', [lect], { medida: o.odometro }, mandar, { boton: 'Terminar', angosta: true, antes: '<p>El vehículo vuelve a operar, las novedades quedan solucionadas y las rutinas empiezan a contar de nuevo. Los costos se revisan después, al cerrar la orden.</p>' + o.rutinas.filter((r) => r.sigue).map((r) => `<p>Se termina <b>${esc(r.nombre)}</b> y sigue <b>${esc(r.sigue)}</b>.</p>`).join('') });
  if (accion === 'cerrar') return formulario('Revisar costos y cerrar', o.proveedor_id ? [{ n: 'factura', e: 'Factura o remisión', req: 1 }] : [], { factura: o.factura }, mandar, { boton: 'Cerrar orden', angosta: true, antes: `<p>Total: <b>${pesos(o.total)}</b>. Después de esto los costos no se cambian.</p>` });
  confirmar(accion === 'anular' ? `Anular la OT-${o.id}` : `Reabrir la OT-${o.id}`, accion === 'anular' ? 'Los repuestos vuelven a la bodega, y las novedades y rutinas quedan pendientes otra vez.' : 'Se pueden corregir valores y volver a cerrar.', mandar, { motivo: 'Motivo', boton: accion === 'anular' ? 'Anular orden' : 'Reabrir', peligro: accion === 'anular' });
};
const faltanRep = (o) => o.items.filter((i) => i.inventariable && !i.entregada && i.existencia < i.cantidad);
ACC['ot-comprar'] = () => formCompra(faltanRep(actual.o).map((i) => ({ repuesto_id: i.repuesto_id, cantidad: i.cantidad - Math.max(0, i.existencia) })), { orden_id: actual.o.id, motivo: `Para la OT-${actual.o.id}` });
ACC['ot-todo'] = () => confirmar('Entregar repuestos y terminar todo', 'Sale de la bodega lo que haya y los trabajos quedan terminados. Lo que no se hizo, quítelo antes de la orden.', async () => { const r = await enviar(`ordenes/${actual.o.id}/terminar_todo`); avisar(r.falta.length ? `Falta en bodega: ${r.falta.join(', ')}.` : 'Todo quedó terminado.', r.falta.length ? 'al' : 'ok'); recargar(); }, { boton: 'Terminar todo' });
ACC['ot-cambiar'] = () => { const o = actual.o; formulario('Responsable y fecha', [{ n: 'responsable_id', e: 'Responsable', t: 'ref', ref: 'personal' }, { n: 'prioridad', e: 'Prioridad', t: 'opcion', op: ['Baja', 'Media', 'Urgente'], req: 1 }, { n: 'prometida', e: 'Fecha prometida', t: 'fecha' }, ...(o.prometida ? [{ n: 'motivo', e: 'Por qué cambia la fecha', t: 'largo', ayuda: 'Solo si mueve la fecha. Queda en el seguimiento.' }] : [])], { ...o, motivo: '' }, async (d) => { await api('PUT', 'ordenes/' + o.id, d); avisar('Cambios guardados.'); recargar(); }, { angosta: true }); };
ACC.crono = (id, b) => hacer(enviar(`orden-items/${id}/${b.dataset.a}`), b.dataset.a === 'entregar' ? 'Repuesto entregado y descontado de la bodega.' : '');
ACC['item-quitar'] = (id, b) => (b.dataset.r ? confirmar('Dejar pendiente este trabajo', 'Es de una rutina, así que no se puede dejar de hacer. Sale de esta orden y queda pendiente en el vehículo hasta que se haga.', async (d) => { await api('DELETE', 'orden-items/' + id, d); avisar('Quedó pendiente en el vehículo.'); recargar(); }, { motivo: 'Por qué no se hace ahora', boton: 'Dejar pendiente', peligro: true }) : confirmar('Quitar de la orden', 'Si ya se había entregado, vuelve a la bodega.', async () => { await api('DELETE', 'orden-items/' + id); recargar(); }, { boton: 'Quitar', peligro: true }));
ACC['item-editar'] = (id) => {
  const i = actual.o.items.find((x) => x.id == id), t = i.tipo === 'Trabajo';
  formulario(i.descripcion, [...(i.inventariable && !i.entregada ? [{ n: 'bodega_id', e: 'Bodega de donde sale', t: 'ref', ref: 'bodegas', req: 1 }] : []), ...(t ? [{ n: 'mecanico_id', e: 'Mecánico', t: 'ref', ref: 'personal', filtro: { cargo: 'Mecánico' }, ayuda: 'Si no pone valor, al terminar se calcula con su costo por hora.' }] : []), { n: 'cantidad', e: 'Cantidad', t: 'numero', req: 1 }, { n: 'valor', e: 'Valor unitario sin IVA', t: 'dinero' }, { n: 'iva', e: 'IVA (%)', t: 'numero' }, { n: 'garantia_dias', e: 'Garantía (días)', t: 'entero' }], i, async (d) => { await api('PUT', 'orden-items/' + id, d); recargar(); }, { angosta: true });
};
const itemNuevo = (titulo, campos) => formulario(titulo, campos, {}, async (d) => { await enviar(`ordenes/${actual.o.id}/items`, d); recargar(); }, { boton: 'Agregar', angosta: true });
ACC['item-trabajo'] = () => itemNuevo('Agregar trabajo', [{ n: 'trabajo_id', e: 'Trabajo del catálogo', t: 'ref', ref: 'trabajos' }, { n: 'descripcion', e: 'O descríbalo', ayuda: 'Solo si no está en el catálogo.' }, { n: 'mecanico_id', e: 'Mecánico', t: 'ref', ref: 'personal', filtro: { cargo: 'Mecánico' } }, { n: 'valor', e: 'Valor sin IVA', t: 'dinero', ayuda: 'Vacío: el precio acordado con el taller o el del catálogo.' }, { n: 'iva', e: 'IVA (%)', t: 'numero', def: 0 }]);
ACC['item-repuesto'] = () => itemNuevo('Agregar repuesto', [{ n: 'repuesto_id', e: 'Repuesto', t: 'ref', ref: 'repuestos', req: 1 }, { n: 'cantidad', e: 'Cantidad', t: 'numero', def: 1, req: 1 }, { n: 'bodega_id', e: 'Bodega', t: 'ref', ref: 'bodegas', ayuda: 'Solo para repuestos que se manejan en bodega.' }, { n: 'valor', e: 'Valor sin IVA', t: 'dinero', ayuda: 'Vacío: costo del catálogo.' }, { n: 'iva', e: 'IVA (%)', t: 'numero', def: 0 }]);
ACC['ot-seguir'] = () => formulario('Anotar en el seguimiento', [{ n: 'texto', e: 'Qué pasó', t: 'largo', req: 1 }], {}, async (d) => { await enviar(`ordenes/${actual.o.id}/seguimiento`, d); recargar(); }, { angosta: true });

/* ---------- Checklist */
const tablaChecklists = (l) => tabla([{ t: 'Fecha', a: '20%', v: (k) => fechaHora(k.fecha) }, { t: 'Vehículo', a: '14%', clase: 'placa', v: (k) => esc(k.placa) }, { t: 'Checklist', v: (k) => `${esc(k.plantilla)}<small>${esc(k.conductor || k.creado_por)}</small>` }, { t: 'Resultado', a: '18%', v: (k) => pastilla(k.resultado) }, { t: 'Puntos con falla', a: '14%', der: 1, v: (k) => k.malos || '—' }], l, { ir: (k) => 'ver-checklist/' + k.id, nada: 'No hay checklist', nivel: (k) => ({ Rechazado: 'cr', 'Con novedades': 'al' }[k.resultado] || '') });
const DIA = { Aprobado: ['ok', icono('check'), 'aprobado'], 'Con novedades': ['al', icono('triangle-exclamation'), 'con novedades'], Rechazado: ['cr', icono('xmark'), 'rechazado, no debía salir'], Falta: ['falta', 'No', 'trabajó sin checklist'] };
const letraDia = (f) => ['Dom', 'Lun', 'Mar', 'Mié', 'Jue', 'Vie', 'Sáb'][new Date(f + 'T12:00:00Z').getUTCDay()];
async function checklistCumplimiento(a) {
  const n = +(a.q.dias || 14), [d, k] = await Promise.all([leer('checklists/cumplimiento?dias=' + n), leer('checklists?')]), V = d.vehiculos, tr = sumar(V, (v) => v.trabajados), he = sumar(V, (v) => v.hechos), pct = tr ? Math.round((100 * he) / tr) : null;
  const hoyF = V.filter((v) => v.dias[hoyISO()]?.estado === 'Falta'), rech = sumar(V, (v) => Object.values(v.dias).filter((x) => x.estado === 'Rechazado').length), l = [...V].sort((x, y) => (y.trabajados - y.hechos) - (x.trabajados - x.hechos) || x.placa.localeCompare(y.placa)), at = agrupar(k.pendientes, (x) => x.plantilla);
  return `<div class="fl-kpis">${kpi('Cumplimiento', pct == null ? '—' : pct + ' %', `${num(he)} de ${num(tr)} días de trabajo`, { nivel: pct != null && pct < 70 ? 'cr' : '' })}${kpi('Días sin checklist', tr - he, `en los últimos ${n} días`)}${kpi('Rechazados', rech, 'el vehículo no debía salir', { nivel: rech ? 'cr' : '' })}${kpi('Hoy trabajan sin checklist', hoyF.length, hoyF.length ? esc(hoyF.slice(0, 3).map((v) => v.placa).join(', ')) : 'todos al día')}</div>
  ${tarjeta('Checklist de cada día', `<p class="fl-que">Cada fila es un vehículo y cada columna un día. Se espera un checklist los días que estuvo en viaje o tanqueó. Toque un día para abrirlo.</p>
    <div class="fl-leyenda">${Object.entries(DIA).map(([t, [c, i]]) => `<span><i class="fl-dia ${c}" style="font-style:normal">${i}</i>${t === 'Falta' ? 'Trabajó sin checklist' : t}</span>`).join('')}<span><i class="fl-dia">·</i>No trabajó</span></div>
    <div class="fl-matriz-caja"><table class="fl-matriz"><thead><tr><th>Vehículo</th>${d.fechas.map((f) => `<th>${letraDia(f)}<br>${+f.slice(8)}</th>`).join('')}<th>Hechos</th></tr></thead><tbody>${l.map((v) => `<tr><td><button type="button" class="fl-enlace fl-placa" data-ir="vehiculo/${v.id}">${esc(v.placa)}</button><small>${esc(v.conductor || 'Sin conductor')}</small></td>${d.fechas.map((f) => { const x = v.dias[f], [c, i, t] = x ? DIA[x.estado] : ['', '·', 'no trabajó']; return `<td><${x?.id ? `button type="button" data-ir="ver-checklist/${x.id}"` : 'span'} class="fl-dia ${c}" data-globo="${esc(`${v.placa}, ${fecha(f)}: ${t}`)}" aria-label="${esc(`${fecha(f)}: ${t}`)}">${i}</${x?.id ? 'button' : 'span'}></td>`; }).join('')}<td>${v.trabajados ? `${v.hechos} de ${v.trabajados}` : '—'}</td></tr>`).join('')}</tbody></table></div>`, { i: 'calendar-days', acciones: `<div class="fl-chips">${[14, 31].map((x) => `<button type="button" class="fl-filtro ${x === n ? 'activo' : ''}" data-acc="chip" data-p="dias" data-id="${x}">${x} días</button>`).join('')}</div>` })}
  ${at.length ? tarjeta('Checklist periódicos atrasados', `<p class="fl-que">Formatos que ya cumplieron su plazo. Toque una placa para hacerlo.</p><div class="fl-grupos">${at.map(([t, g], i) => grupo('ck-' + t, esc(t), `<div class="aire fl-chips">${g.map((x) => `<button type="button" class="fl-filtro" data-ir="hacer-checklist?vehiculo=${x.vehiculo_id}&plantilla=${x.plantilla_id}" title="${x.ultimo ? `Último el ${fecha(x.ultimo)}` : 'Nunca se ha hecho'}">${esc(x.placa)} <span>${x.ultimo ? cuandoToca(x.vence) : 'nunca'}</span></button>`).join('')}</div>`, { abierto: !i, der: pastilla(plural(g.length, 'vehículo', 'vehículos'), 'al') })).join('')}</div>`, { i: 'clock' }) : ''}`;
}
VISTAS.checklist = {
  titulo: 'Checklist', grupo: 'Flota', acciones: () => (puede('checklist', 1) ? boton('Hacer checklist', 'ir', { i: 'plus', id: 'hacer-checklist', clase: 'principal' }) : ''),
  async ver(a) {
    const con = YO.rol === 'conductor', t = con ? 'registros' : a.estado.tab || 'cumplimiento', p = con ? '' : tabs([['cumplimiento', 'Cumplimiento'], ['registros', 'Registros']], t);
    if (t === 'cumplimiento') return p + await checklistCumplimiento(a);
    const [d, v] = await Promise.all([leer('checklists?' + qs({ vehiculo_id: a.q.vehiculo_id })), opciones('vehiculos')]), r = a.q.resultado || '', l = d.lista.filter((k) => !r || k.resultado === r), n = (x) => d.lista.filter((k) => k.resultado === x).length, dias = agrupar(l, (k) => k.fecha.slice(0, 10));
    return `${p}${chips('resultado', [['', 'Todos', d.lista.length], ...['Aprobado', 'Con novedades', 'Rechazado'].map((x) => [x, x, n(x)])])}<div class="fl-herramientas">${selector('vehiculo_id', v.map((x) => [x.id, x.t]), 'Todos los vehículos')}</div>
    <div class="fl-grupos">${dias.map(([f, g], i) => { const m = g.filter((k) => k.resultado !== 'Aprobado').length; return grupo('ckd-' + f, `${letraDia(f)} ${fecha(f)}`, tablaChecklists(g), { i: 'calendar-day', abierto: i < 3, sub: plural(g.length, 'checklist', 'checklist'), der: m ? pastilla(`${m} con fallas`, 'al') : pastilla('Sin fallas', 'ok') }); }).join('') || tarjeta('', vacio('No hay checklist', '', 'list-check'))}</div>${d.lista.length === 300 ? '<p class="fl-ayuda">Se muestran los 300 más recientes.</p>' : ''}`;
  },
};
VISTAS['ver-checklist'] = {
  titulo: 'Checklist', grupo: 'Flota', menu: 'checklist',
  async ver(a) {
    const k = await leer('checklists/' + a.id), g = [...new Set(k.respuestas.map((r) => r.grupo))];
    return `<div class="fl-cabeza"><div><h1><span class="fl-placa">${esc(k.placa)}</span>${pastilla(k.resultado)}</h1><p>${esc(k.plantilla)}, ${fechaHora(k.fecha)}, ${num(k.medida)} · ${esc(k.conductor || k.creado_por)}</p></div><div class="fl-acciones no-imprimir">${boton('Imprimir o guardar PDF', 'imprimir', { i: 'print' })}</div></div>
    ${k.resultado === 'Rechazado' ? lectura('<b>El vehículo no debe salir.</b> Hay una falla crítica: avise al taller o al coordinador. La falla ya quedó reportada en Novedades.', 'cr') : k.resultado === 'Con novedades' ? lectura('Puede salir, pero quedaron fallas reportadas en Novedades para que el taller las revise.', 'al') : ''}
    ${g.map((x) => tarjeta(x, `<div class="fl-lista">${k.respuestas.filter((r) => r.grupo === x).map((r) => `<div class="fl-item ${r.respuesta === 'Mal' ? 'cr' : ''}"><div>${esc(r.nombre)}${r.nota ? `<small>${esc(r.nota)}</small>` : ''}</div>${r.novedad_id ? botonIcono('image', 'adjuntos', r.novedad_id, 'Fotos', 'no-imprimir', 'data-ent="novedades"') : ''}${pastilla(r.respuesta, { Bien: 'ok', Mal: 'cr' }[r.respuesta] || '')}</div>`).join('')}</div>`)).join('')}
    ${tarjeta('Firma', `${k.firma ? `<img src="datos/archivos/${esc(k.firma)}" alt="Firma" style="max-width:300px;max-height:120px">` : '<p class="fl-ayuda">Sin firma</p>'}${k.observacion ? `<p>${esc(k.observacion)}</p>` : ''}`)}`;
  },
};
/* Lo que se va respondiendo queda en el equipo hasta guardarlo; sirve el mismo día */
const borrador = {
  clave: () => 'flota-checklist-' + YO.id,
  leer() { try { const b = JSON.parse(localStorage.getItem(this.clave())); return b?.dia === hoyISO() ? b : null; } catch { return null; } },
  guardar(s) {
    if (!Object.keys(s.r || {}).length && !s.medida) return;
    const d = { dia: hoyISO(), uuid: s.uuid, vehiculo: s.vehiculo, plantilla: s.p?.id ?? s.plantilla, medida: s.medida, obs: s.obs, firma: s.firma, r: s.r };
    try { localStorage.setItem(this.clave(), JSON.stringify(d)); } catch { try { localStorage.setItem(this.clave(), JSON.stringify({ ...d, r: Object.fromEntries(Object.entries(s.r).map(([k, x]) => [k, { ...x, foto: undefined }])) })); } catch { /* sin espacio: se sigue sin borrador */ } }
  },
  borrar() { try { localStorage.removeItem(this.clave()); } catch { /* nada que borrar */ } },
};
ACC['ck-nuevo'] = () => { borrador.borrar(); actual.estado = {}; recargar(); };
VISTAS['hacer-checklist'] = {
  titulo: 'Hacer checklist', grupo: 'Flota', menu: 'checklist',
  async ver(a) {
    const [f, v] = await Promise.all([leer('checklists/formatos'), opciones('vehiculos')]), s = a.estado, b = !s.uuid && borrador.leer();
    if (b && (!a.q.vehiculo || a.q.vehiculo == b.vehiculo)) Object.assign(s, b, { recuperado: true });
    s.r ||= {}; s.uuid ||= nuevoUuid(); s.vehiculo ??= a.q.vehiculo || ''; s.plantilla ??= a.q.plantilla || '';
    const veh = v.find((x) => x.id == s.vehiculo), ps = f.filter((p) => !veh || !p.tipo_vehiculo || p.tipo_vehiculo === veh.tipo), p = ps.find((x) => x.id == s.plantilla) || (veh ? [...ps].sort((x, y) => (x.cada_dias || 1.5) - (y.cada_dias || 1.5))[0] : null);
    s.p = p; s.veh = veh;
    return `${s.recuperado ? `<div class="fl-aviso-fila">${lectura('Recuperé el checklist que había empezado hoy. Revise y termine.')}${boton('Empezar de nuevo', 'ck-nuevo', { clase: 'chico' })}</div>` : ''}${tarjeta('Vehículo', `<div class="fl-campos"><div class="fl-campo"><label for="ck-v">Vehículo *</label><select id="ck-v" class="fl-control"><option value="">Elija…</option>${v.filter((x) => x.activo).map((x) => `<option value="${x.id}" ${x.id == s.vehiculo ? 'selected' : ''}>${esc(x.t)}</option>`).join('')}</select></div>
      <div class="fl-campo"><label for="ck-p">Checklist *</label><select id="ck-p" class="fl-control"><option value="">Elija…</option>${ps.map((x) => `<option value="${x.id}" ${x === p ? 'selected' : ''}>${esc(x.nombre)}</option>`).join('')}</select></div>
      <div class="fl-campo"><label for="ck-m">Lectura del tablero *</label><input id="ck-m" class="fl-control" type="number" min="0" step="any" inputmode="decimal" value="${esc(s.medida ?? '')}">${veh ? `<small>Última: ${num(veh.odometro)} ${esc(veh.medida)}</small>` : ''}</div></div>`, { i: 'truck' })}
    ${p ? [...new Set(p.criterios.map((c) => c.grupo))].map((g) => tarjeta(g, p.criterios.filter((c) => c.grupo === g).map((c) => { const r = s.r[c.id] || {}; return `<div class="fl-criterio" data-c="${c.id}"><div class="fila"><p>${esc(c.nombre)}${c.critico ? ' ' + pastilla('Crítico', 'cr') : ''}</p><div class="fl-respuestas">${['Bien', 'Mal', 'No aplica'].map((x) => `<button type="button" data-acc="ck-r" data-id="${c.id}" data-r="${x}" aria-pressed="${r.respuesta === x}">${x}</button>`).join('')}</div></div>
      ${r.respuesta === 'Mal' ? `<div class="extra"><input class="fl-control" data-nota="${c.id}" value="${esc(r.nota || '')}" placeholder="Qué encontró" aria-label="Qué encontró"><label class="fl-btn">${icono('camera')}${r.foto ? 'Cambiar foto' : 'Foto'}<input type="file" accept="image/*" capture="environment" data-foto="${c.id}" hidden></label></div>${r.foto ? `<img src="${r.foto}" alt="Foto de la falla" style="height:90px;margin-top:8px;border-radius:7px">` : ''}` : ''}</div>`; }).join(''))).join('') +
      tarjeta('Observación y firma', `<div class="fl-campo"><label for="ck-o">Observación</label><textarea id="ck-o" class="fl-control">${esc(s.obs || '')}</textarea></div><div class="fl-campo" style="margin-top:12px"><label>Firma *</label><canvas id="firma" class="fl-firma" aria-label="Firme aquí con el dedo"></canvas></div><div class="fl-acciones" style="margin-top:12px">${boton('Borrar firma', 'ck-borrar', { i: 'eraser' })}${boton('Marcar lo que falta como «Bien»', 'ck-todo', { i: 'check-double' })}${boton('Guardar checklist', 'ck-guardar', { i: 'check', clase: 'principal grande' })}</div>`, { i: 'signature' }) : f.length ? '' : vacio('No hay formatos de checklist', 'Créelos en Listas y configuración, Tipos de checklist.', 'list')}`;
  },
  listo(a) {
    const s = a.estado, guardar = () => { s.medida = $('#ck-m')?.value; s.obs = $('#ck-o')?.value ?? s.obs; borrador.guardar(s); };
    $('#ck-m').onchange = guardar;
    $('#ck-v').onchange = (e) => { guardar(); s.vehiculo = e.target.value; recargar(); };
    $('#ck-p').onchange = (e) => { guardar(); s.plantilla = e.target.value; s.r = {}; recargar(); };
    $$('[data-nota]').forEach((x) => { x.oninput = () => { s.r[x.dataset.nota].nota = x.value; borrador.guardar(s); }; });
    $$('[data-foto]').forEach((x) => { x.onchange = async () => { try { s.r[x.dataset.foto].foto = await reducirFoto(x.files[0]); guardar(); recargar(); } catch (e) { avisar(e.message, 'cr'); } }; });
    const c = $('#firma');
    if (!c) return;
    c.width = c.clientWidth; c.height = c.clientHeight;
    const g = c.getContext('2d'); g.lineWidth = 2.5; g.lineCap = 'round'; g.strokeStyle = '#101c2e';
    if (s.firma) { const i = new Image(); i.onload = () => g.drawImage(i, 0, 0); i.src = s.firma; }
    let d = false;
    c.onpointerdown = (e) => { d = true; c.setPointerCapture(e.pointerId); g.beginPath(); g.moveTo(e.offsetX, e.offsetY); };
    c.onpointermove = (e) => { if (d) { g.lineTo(e.offsetX, e.offsetY); g.stroke(); } };
    c.onpointerup = () => { d = false; s.firma = c.toDataURL('image/png'); guardar(); };
    s.guardar = guardar;
  },
};
ACC['ck-r'] = (id, b) => { const s = actual.estado; s.guardar?.(); s.r[id] = { ...s.r[id], respuesta: b.dataset.r }; borrador.guardar(s); if (b.dataset.r === 'Mal' || $(`[data-c="${id}"] .extra`)) recargar(); else $$('button', b.parentNode).forEach((x) => x.setAttribute('aria-pressed', x === b)); };
ACC['ck-borrar'] = () => { const c = $('#firma'); c.getContext('2d').clearRect(0, 0, c.width, c.height); actual.estado.firma = null; };
ACC['ck-todo'] = () => { const s = actual.estado; s.guardar(); s.p.criterios.forEach((c) => { s.r[c.id]?.respuesta || (s.r[c.id] = { respuesta: 'Bien' }); }); recargar(); };
ACC['ck-guardar'] = async (_, b) => {
  const s = actual.estado;
  s.guardar();
  const falta = s.p.criterios.filter((c) => !s.r[c.id]?.respuesta);
  if (!s.veh) return avisar('Elija el vehículo.', 'cr');
  if (!s.medida) return avisar('Escriba la lectura del tablero.', 'cr');
  if (falta.length) { $(`[data-c="${falta[0].id}"]`).scrollIntoView({ block: 'center' }); return avisar(`Falta responder ${plural(falta.length, 'punto', 'puntos')}.`, 'cr'); }
  if (!s.firma) return avisar('Falta la firma.', 'cr');
  b.disabled = true;
  try {
    const ahora = new Date(), r = await enviarOGuardar('checklists', { uuid: s.uuid, vehiculo_id: s.veh.id, plantilla_id: s.p.id, medida: s.medida, observacion: s.obs, firma: s.firma, fecha: new Date(ahora - ahora.getTimezoneOffset() * 6e4).toISOString().slice(0, 16),
      respuestas: s.p.criterios.map((c) => ({ criterio_id: c.id, ...s.r[c.id] })) }, `Checklist de ${s.veh.t}`);
    borrador.borrar(); actual.estado = {}; olvidarOpciones();
    if (r.guardado) { avisar('Sin señal: el checklist quedó guardado en este equipo y se enviará solo.', 'al'); return ir('inicio'); }
    avisar(`Checklist ${r.resultado.toLowerCase()}.${r.novedades ? ` ${plural(r.novedades, 'novedad creada', 'novedades creadas')}.` : ''}${r.repetidas ? ` ${plural(r.repetidas, 'falla ya estaba reportada', 'fallas ya estaban reportadas')}.` : ''}`, r.resultado === 'Aprobado' ? 'ok' : 'al');
    ir('ver-checklist/' + r.id);
  } finally { b.disabled = false; }
};
