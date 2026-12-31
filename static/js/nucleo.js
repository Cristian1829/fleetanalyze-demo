/* Núcleo: servidor, formatos, ventanas, formularios, tablas, gráficas, rutas y cola sin señal. */
'use strict';
let YO = null;
const $ = (s, d = document) => d.querySelector(s);
const $$ = (s, d = document) => [...d.querySelectorAll(s)];
const esc = (v) => String(v ?? '').replace(/[&<>"']/g, (x) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[x]));
const num = (v, d = 0) => (v == null || v === '' ? '—' : (Number(v) || 0).toLocaleString('es-CO', { maximumFractionDigits: d }).replace(/^-(0(,0+)?)$/, '$1').replace('-', '−'));
const pesos = (v) => (v == null || v === '' ? '—' : (v < 0 ? '−' : '') + '$' + Math.abs(Math.round(v)).toLocaleString('es-CO'));
const corto = (v) => (Math.abs(v) >= 1e6 ? (v < 0 ? '−' : '') + '$' + num(Math.abs(v) / 1e6, Math.abs(v) >= 1e8 ? 0 : 1) + ' M' : pesos(v));
const MESES = ['ene', 'feb', 'mar', 'abr', 'may', 'jun', 'jul', 'ago', 'sep', 'oct', 'nov', 'dic'];
const fecha = (v) => (v ? `${+v.slice(8, 10)} ${MESES[+v.slice(5, 7) - 1]} ${v.slice(0, 4)}` : '—');
const fechaHora = (v) => (v ? fecha(v) + (v.length > 10 ? ' ' + v.slice(11, 16) : '') : '—');
/* El día de Colombia según el reloj: la app puede quedar abierta o sin señal de un día para otro. La demostración tiene fecha fija */
const hoyISO = () => (YO.demo ? YO.hoy : new Intl.DateTimeFormat('en-CA', { timeZone: 'America/Bogota', year: 'numeric', month: '2-digit', day: '2-digit' }).format(new Date()));
const masDias = (f, n) => { const d = new Date(f + 'T12:00:00Z'); d.setUTCDate(d.getUTCDate() + n); return d.toISOString().slice(0, 10); };
const plural = (n, uno, varios) => `${num(n)} ${n === 1 ? uno : varios}`;
/* «9 unidades», «1 galón», «2,5 metros» */
const cantidad = (n, u) => { const x = (u || '').toLowerCase(), k = { galón: 'galones', unidad: 'unidades', kit: 'kits' }[x] || (x ? x + 's' : ''); return `${num(n, 2)} ${n === 1 ? x : k}`.trim(); };
const puede = (m, escribir) => YO.permisos[m] === 'E' || (!escribir && YO.permisos[m] === 'L');
const esRol = (...r) => r.includes(YO.rol);

/* ---------- Servidor */
class ErrorApi extends Error { constructor(m, d = {}) { super(m); Object.assign(this, d); } }
async function api(metodo, ruta, cuerpo) {
  let r;
  try {
    r = await fetch('/api/' + ruta, { method: metodo, headers: { 'X-Flota': '1', ...(cuerpo && !(cuerpo instanceof FormData) ? { 'Content-Type': 'application/json' } : {}) },
      body: cuerpo instanceof FormData ? cuerpo : cuerpo ? JSON.stringify(cuerpo) : undefined });
  } catch { throw new ErrorApi('No hay conexión con el servidor.', { sinRed: true }); }
  const d = await r.json().catch(() => ({}));
  if (r.status === 401 && YO) { YO = null; mostrarAcceso(); }
  if (!r.ok) throw new ErrorApi(typeof d.detail === 'string' ? d.detail : 'Revise los datos e intente de nuevo.', { estado: r.status, errores: d.errores });
  return d;
}
const leer = (r) => api('GET', r);
const enviar = (r, d = {}) => api('POST', r, d);
let _op = {};
async function opciones(n) { return (_op[n] ||= leer('opciones/' + n).catch((e) => { delete _op[n]; throw e; })); }
const olvidarOpciones = () => { _op = {}; };
const qs = (o) => new URLSearchParams(Object.entries(o).filter(([, v]) => v !== '' && v != null)).toString();

/* ---------- Avisos y ventanas */
function avisar(texto, nivel = 'ok') {
  const t = document.createElement('div');
  t.className = 'fl-toast ' + nivel;
  t.textContent = texto;
  $('#toasts').append(t);
  setTimeout(() => t.remove(), nivel === 'cr' ? 8000 : 4000);
}
function ventana(titulo, cuerpo, { boton = 'Guardar', angosta = false, peligro = false, alGuardar, alAbrir } = {}) {
  const m = document.createElement('div');
  const antes = document.activeElement;
  m.className = 'fl-modal';
  m.innerHTML = `<form class="${angosta ? 'angosta' : ''}" role="dialog" aria-modal="true" aria-label="${esc(titulo)}" novalidate><header><h2>${esc(titulo)}</h2><button type="button" class="fl-btn icono" data-cerrar aria-label="Cerrar"><i class="fa-solid fa-xmark"></i></button></header>
    <div class="cuerpo"><div class="fl-error" role="alert"></div>${cuerpo}</div>
    <footer><button type="button" class="fl-btn" data-cerrar>${alGuardar ? 'Cancelar' : 'Cerrar'}</button>${alGuardar ? `<button class="fl-btn ${peligro ? 'peligro-solido' : 'principal'}">${esc(boton)}</button>` : ''}</footer></form>`;
  let tocado = false;
  const cerrar = () => { m.remove(); antes?.focus?.(); }, dejar = () => { if (!tocado || !alGuardar || confirm('¿Cerrar sin guardar? Se pierde lo que escribió.')) cerrar(); };
  m.dejar = dejar;
  m.addEventListener('input', () => { tocado = true; });
  m.addEventListener('click', (e) => { if (e.target.closest('[data-cerrar]')) dejar(); });
  m.addEventListener('keydown', (e) => {
    if (e.key === 'Escape') { e.stopPropagation(); dejar(); }
    if (e.key === 'Tab') {
      const f = $$('button,input,select,textarea,a[href]', m).filter((x) => !x.disabled && x.offsetParent);
      if (e.shiftKey ? document.activeElement === f[0] : document.activeElement === f.at(-1)) { e.preventDefault(); (e.shiftKey ? f.at(-1) : f[0]).focus(); }
    }
  });
  const f = $('form', m);
  f.addEventListener('submit', async (e) => {
    e.preventDefault();
    if (!alGuardar) return cerrar();
    const b = $('footer .fl-btn:last-child', m);
    b.disabled = true;
    try { if ((await alGuardar(datosDe(f), f)) !== false) cerrar(); } catch (err) { errorEn(f, err); }
    b.disabled = false;
  });
  document.body.append(m);
  alAbrir?.(f, cerrar);
  ($('.cuerpo input:not([type=hidden]),.cuerpo select,.cuerpo textarea', m) || $('[data-cerrar]', m))?.focus();
  return { cerrar, f };
}
function errorEn(f, err) {
  const c = $('.fl-error', f);
  c.textContent = err.message;
  if (err.errores) c.innerHTML += '<ul>' + err.errores.slice(0, 30).map((x) => `<li>Fila ${x.fila}: ${esc(x.error)}</li>`).join('') + '</ul>';
  c.classList.add('visible');
  c.scrollIntoView({ block: 'nearest' });
}
const confirmar = (titulo, texto, hacer, op = {}) => ventana(titulo, `<p>${esc(texto)}</p>${op.motivo ? campoHtml({ n: 'motivo', e: op.motivo, t: 'largo', req: 1 }, '') : ''}`,
  { boton: op.boton || 'Continuar', peligro: op.peligro, angosta: true, alGuardar: hacer });

/* ---------- Formularios */
function campoHtml(f, v, lista = []) {
  const id = 'c-' + f.n, com = `id="${id}" name="${f.n}" class="fl-control ${f.mayus ? 'mayus' : ''}"`;
  if (v === undefined) v = f.def === 'hoy' ? hoyISO() : f.def ?? '';
  v ??= '';
  let h;
  if (f.t === 'si_no') return `<div class="fl-campo"><label class="fl-check"><input type="checkbox" id="${id}" name="${f.n}" ${+v ? 'checked' : ''}> ${esc(f.e)}</label>${f.ayuda ? `<small>${esc(f.ayuda)}</small>` : ''}</div>`;
  if (f.t === 'ref') {
    const filtro = Object.entries(f.filtro || {});
    const ops = lista.filter((o) => (o.activo !== 0 && filtro.every(([k, x]) => o[k] === x)) || o.id == v);
    h = `<select ${com}><option value="">${f.req ? 'Elija…' : 'Ninguno'}</option>${ops.map((o) => `<option value="${o.id}" ${o.id == v ? 'selected' : ''}>${esc(o.t)}</option>`).join('')}</select>`;
  } else if (f.t === 'opcion' && !f.libre) {
    h = `<select ${com}>${f.req && v ? '' : `<option value="">${f.req ? 'Elija…' : 'Ninguno'}</option>`}${f.op.map((o) => `<option ${o === v ? 'selected' : ''}>${esc(o)}</option>`).join('')}</select>`;
  } else if (f.t === 'largo') h = `<textarea ${com}>${esc(v)}</textarea>`;
  else {
    const tipo = { fecha: 'type="date"', numero: 'type="number" step="any" min="0" inputmode="decimal"', dinero: 'type="number" step="any" min="0" inputmode="decimal"', entero: 'type="number" step="1" min="0" inputmode="numeric"', clave: 'type="password" autocomplete="new-password"', momento: 'type="datetime-local"' }[f.t] || 'type="text"';
    h = `<input ${com} ${tipo} value="${esc(v)}" ${f.libre ? `list="l-${f.n}"` : ''}>${f.libre ? `<datalist id="l-${f.n}">${f.op.map((o) => `<option value="${esc(o)}">`).join('')}</datalist>` : ''}${f.t === 'dinero' ? `<small class="fl-en-pesos">${v === '' ? '' : pesos(+v)}</small>` : ''}`;
  }
  return `<div class="fl-campo ${f.t === 'largo' || f.ancho ? 'ancho' : ''}"><label for="${id}">${esc(f.e)}${f.req ? ' *' : ''}</label>${h}${f.ayuda ? `<small>${esc(f.ayuda)}</small>` : ''}</div>`;
}
/* Los montos se escriben sin puntos; debajo se ven con ellos para no equivocarse en un cero */
document.addEventListener('input', (e) => { const s = e.target.nextElementSibling; if (s?.classList.contains('fl-en-pesos')) s.textContent = e.target.value === '' ? '' : pesos(+e.target.value); });
async function camposHtml(campos, val = {}) {
  const refs = {};
  await Promise.all([...new Set(campos.filter((f) => f.t === 'ref' && !Array.isArray(f.lista)).map((f) => f.ref))].map(async (r) => { refs[r] = await opciones(r); }));
  const grupos = [...new Set(campos.map((f) => f.grupo || ''))];
  return grupos.map((g) => `${g ? `<h3>${esc(g)}</h3>` : ''}<div class="fl-campos">${campos.filter((f) => (f.grupo || '') === g).map((f) => campoHtml(f, val[f.n], Array.isArray(f.lista) ? f.lista : refs[f.ref])).join('')}</div>`).join('');
}
function datosDe(f) {
  const d = {};
  $$('[name]', f).forEach((x) => { d[x.name] = x.type === 'checkbox' ? +x.checked : x.value; });
  return d;
}
async function formulario(titulo, campos, val, alGuardar, op = {}) {
  try {
    const h = await camposHtml(campos, val);
    return ventana(titulo, (op.antes || '') + h + (op.despues || ''), { ...op, alGuardar, alAbrir(f, cerrar) { op.alAbrir?.(f, cerrar); delVehiculo(f); } });
  } catch (e) { avisar(e.message, 'cr'); }
}
/* Al elegir el vehículo: propone su conductor y muestra su última lectura, para no buscarlos aparte */
function delVehiculo(f) {
  const v = f.elements.vehiculo_id, k = f.elements.conductor_id;
  if (v?.tagName !== 'SELECT') return;
  const nota = document.createElement('small');
  v.after(nota);
  const ver = async (nuevo) => {
    const x = (await opciones('vehiculos').catch(() => [])).find((o) => o.id == v.value);
    nota.textContent = x?.odometro ? `Última lectura: ${num(x.odometro)} ${x.medida}` : '';
    if (nuevo && x?.conductor_id && k?.tagName === 'SELECT' && !k.value) k.value = x.conductor_id;
  };
  v.addEventListener('change', () => ver(true));
  if (v.value) ver(false);
}
async function editarCatalogo(ent, val = {}, alTerminar, fijos = {}) {
  const e = YO.catalogos[ent], id = val.id;
  let campos = e.campos.filter((f) => !f.oculto && !(id && f.solo_crear) && !(f.n in fijos));
  if (ent === 'rutinas') { const ya = (await opciones('rutinas')).map((r) => r.plan).filter(Boolean); campos = campos.map((f) => (f.n === 'plan' ? { ...f, op: [...new Set([...ya, ...f.op])] } : f)); }
  return formulario(`${id ? 'Editar' : 'Registrar'} ${e.uno}`, campos, val, async (d) => {
    const r = await api(id ? 'PUT' : 'POST', `e/${ent}${id ? '/' + id : ''}`, { ...fijos, ...d });
    olvidarOpciones();
    avisar(id ? 'Cambios guardados.' : 'Registro guardado.');
    (alTerminar || recargar)(r.id);
  });
}

/* ---------- Piezas */
const icono = (n) => `<i class="fa-solid fa-${n}" aria-hidden="true"></i>`;
const boton = (texto, acc, { i, id, clase = '', mas = '' } = {}) => `<button type="button" class="fl-btn ${clase}" data-acc="${acc}" ${id != null ? `data-id="${id}"` : ''} ${mas}>${i ? icono(i) : ''}${esc(texto)}</button>`;
const botonIcono = (i, acc, id, titulo, clase = '', mas = '') => `<button type="button" class="fl-btn icono ${clase}" data-acc="${acc}" data-id="${id}" title="${esc(titulo)}" aria-label="${esc(titulo)}" ${mas}>${icono(i)}</button>`;
const NIVEL = { Disponible: 'ok', 'En viaje': 'azul', 'En taller': 'al', 'No puede operar': 'cr', 'De baja': '', Vencida: 'cr', Próxima: 'al', 'Al día': 'ok', 'Sin datos': '', Urgente: 'cr', Media: 'al', Baja: '',
  Pendiente: 'al', 'En orden': 'azul', Solucionada: 'ok', Descartada: '', Aprobado: 'ok', 'Con novedades': 'al', Rechazado: 'cr', Preorden: '', Aprobada: 'azul', 'En proceso': 'al', 'Cierre técnico': 'azul', Cerrada: 'ok', Anulada: '',
  Programado: '', 'En curso': 'azul', Terminado: 'al', Liquidado: 'ok', Anulado: '', Solicitada: 'al', 'Recibida parcial': 'azul', Recibida: 'ok', Agotado: 'cr', Bajo: 'al', Bien: 'ok', Pausado: 'al',
  'Evaluar reemplazo': 'cr', Vigilar: 'al', Conservar: 'ok', 'Por pedir': 'azul', Pagado: 'ok', Impugnado: 'azul', 'Acuerdo de pago': 'azul', Programada: '', Hecha: 'ok', Cancelada: '',
  Fatalidad: 'cr', 'Heridos graves': 'cr', 'Heridos leves': 'al', 'Choque simple': '' };
/* Los nombres que ve la gente; en la base de datos el estado no cambia */
const NOMBRE_ESTADO = { Preorden: 'Por aprobar', 'Cierre técnico': 'Falta revisar costos' };
const pastilla = (t, n) => `<span class="fl-pastilla ${n ?? NIVEL[t] ?? ''}">${esc(NOMBRE_ESTADO[t] || t)}</span>`;
const lectura = (t, n = '') => `<div class="fl-lectura ${n}">${icono({ ok: 'check', al: 'triangle-exclamation', cr: 'circle-exclamation' }[n] || 'circle-info')}<span>${t}</span></div>`;
const vacio = (t, x = '', i = 'circle-check') => `<div class="fl-vacio">${icono(i)}<b>${esc(t)}</b>${x ? `<span>${esc(x)}</span>` : ''}</div>`;
const tarjeta = (titulo, cuerpo, { i, acciones = '', clase = '' } = {}) => `<section class="fl-tarjeta ${clase}">${titulo ? `<div class="fl-tarjeta-cabeza"><h2 class="fl-titulo">${i ? icono(i) : ''}${esc(titulo)}</h2><div class="fl-acciones no-imprimir">${acciones}</div></div>` : ''}${cuerpo}</section>`;
const kpi = (t, v, s = '', { nivel = '', ir } = {}) => `<${ir ? `button type="button" data-ir="${ir}"` : 'div'} class="fl-kpi"><span>${esc(t)}</span><b class="${nivel}">${v}</b>${s ? `<small>${s}</small>` : ''}</${ir ? 'button' : 'div'}>`;
/* Cambio contra un periodo anterior. `bueno`: si subir es bueno (1), malo (-1) o ninguno (0) */
const cambio = (v, antes, contra, bueno = 0) => {
  if (!antes || v == null) return '';
  if (v / antes > 4) return 'antes hubo muy pocos datos para comparar';
  const p = Math.round((v / antes - 1) * 100), b = bueno && Math.abs(p) >= 1 ? (p * bueno > 0 ? 'ok' : 'cr') : '';
  return `<span class="fl-cambio ${b}">${icono(p > 0 ? 'arrow-up' : p < 0 ? 'arrow-down' : 'equals')}${num(Math.abs(p))} %</span> ${contra}`;
};
const dato = (t, v) => `<div><span>${esc(t)}</span><b>${v == null || v === '' ? '—' : v}</b></div>`;
const salud = (s) => (s ? `<span class="fl-salud" data-globo="${esc(s.motivos.length ? s.motivos.map((m) => `−${m.puntos}: ${m.texto}`).join('\n') : 'Sin descuentos')}"><span class="fl-medidor ${s.nivel}"><i style="width:${s.indice}%"></i></span>${s.indice}</span>` : '—');
const tabs = (lista, activa, acc = 'tab') => `<div class="fl-tabs" role="tablist">${lista.map(([k, t]) => `<button type="button" role="tab" aria-selected="${k === activa}" class="fl-tab ${k === activa ? 'activo' : ''}" data-acc="${acc}" data-id="${k}">${esc(t)}</button>`).join('')}</div>`;
/* cols: {t: título, v: fila => html, der, clase, a: ancho}; con anchos, las columnas quedan iguales en todos los grupos y el texto baja de renglón.
   op.ir: fila => ruta; op.ver: catálogo cuyo detalle se abre al tocar la fila; op.nivel: fila => 'cr'|'al' */
function tabla(cols, datos, { ir, ver, nivel, nada = 'No hay registros', ayuda = '', pie } = {}) {
  if (!datos.length) return vacio(nada, ayuda, 'inbox');
  const fija = cols.some((c) => c.a);
  return `<div class="fl-tabla-caja"><table class="fl-tabla ${fija ? 'fija' : ''}">${fija ? `<colgroup>${cols.map((c) => `<col${c.a ? ` style="width:${c.a}"` : ''}>`).join('')}</colgroup>` : ''}<thead><tr>${cols.map((c) => `<th class="${c.der ? 'der' : ''}">${esc(c.t)}</th>`).join('')}</tr></thead><tbody>${datos.map((f) => {
    const r = ir?.(f);
    return `<tr class="${r || ver ? 'ir' : ''} ${nivel?.(f) || ''}" ${r ? `data-ir="${esc(r)}" tabindex="0"` : ver ? `data-acc="ver" data-id="${f.id}" data-ent="${ver}" tabindex="0"` : ''}>${cols.map((c) => `<td data-t="${esc(c.t)}" class="${c.der ? 'der' : ''} ${c.clase || ''}"><div>${c.v(f) ?? '—'}</div></td>`).join('')}</tr>`;
  }).join('')}</tbody>${pie ? `<tfoot><tr>${pie.map((x, i) => `<td data-t="${esc(cols[i].t)}" class="${cols[i].der ? 'der' : ''}">${x === '' ? '' : `<div>${x}</div>`}</td>`).join('')}</tr></tfoot>` : ''}</table></div>`;
}
/* Un bloque que se abre y se cierra: título, detalle corto y resumen a la derecha. Recuerda cómo lo dejó el usuario. */
const grupo = (clave, titulo, cuerpo, { sub = '', der = '', abierto = false, i } = {}) => `<details class="fl-grupo" data-grupo="${esc(clave)}" ${actual.estado.g?.[clave] ?? abierto ? 'open' : ''}><summary>${icono('chevron-right')}${i ? icono(i) : ''}<span class="t"><b>${titulo}</b>${sub ? `<small>${sub}</small>` : ''}</span><span class="d">${der}</span></summary><div class="c">${cuerpo}</div></details>`;
document.addEventListener('toggle', (e) => { if (e.target.dataset?.grupo) (actual.estado.g ||= {})[e.target.dataset.grupo] = e.target.open; }, true);
const agrupar = (l, f) => { const m = new Map(); l.forEach((x) => { const k = f(x); m.has(k) ? m.get(k).push(x) : m.set(k, [x]); }); return [...m]; };
const sumar = (l, f) => l.reduce((s, x) => s + (f(x) || 0), 0);
const nombreMes = (m) => (m ? `${['Enero', 'Febrero', 'Marzo', 'Abril', 'Mayo', 'Junio', 'Julio', 'Agosto', 'Septiembre', 'Octubre', 'Noviembre', 'Diciembre'][+m.slice(5, 7) - 1]} de ${m.slice(0, 4)}` : 'Sin fecha');
/* Filtros con cuenta: lista de [valor, texto, cuántos]; escribe ?param=valor */
const chips = (param, lista, activo = actual.q[param] ?? '') => `<div class="fl-chips" role="group" aria-label="Filtrar">${lista.map(([k, t, n]) => `<button type="button" class="fl-filtro ${String(k) === String(activo) ? 'activo' : ''}" aria-pressed="${String(k) === String(activo)}" data-acc="chip" data-p="${param}" data-id="${esc(k)}">${esc(t)}${n == null ? '' : ` <span>${num(n)}</span>`}</button>`).join('')}</div>`;

/* ---------- Gráficas. Todas dicen qué muestran, en qué unidad y cómo leerlas.
   Colores de serie: s1 azul y s2 turquesa (validados para daltonismo). Verde, ámbar y rojo solo para estado. */
const muestra = (c) => `<i class="fl-muestra ${c}"></i>`;
const leyenda = (l) => (l.length ? `<div class="fl-leyenda">${l.map(([c, t]) => `<span>${muestra(c)}${esc(t)}</span>`).join('')}</div>` : '');
/* que: una frase con lo que muestra y su unidad; ley: [[clase, texto]]; nota: cómo se calcula */
const grafica = (titulo, que, cuerpo, { i = 'chart-column', ley = [], nota = '', acciones = '', clase = '' } = {}) => tarjeta(titulo, `<p class="fl-que">${que}</p>${leyenda(ley)}${cuerpo}${nota ? `<p class="fl-ayuda fl-nota">${nota}</p>` : ''}`, { i, acciones, clase });

/* Barras acostadas sobre una misma escala. items: {t, sub, v, txt, nivel, globo, ir, segs: [{v, c}]}
   op.marcas: líneas de referencia comunes [{v, t}]; op.max: tope de la escala (en metas, para que 100 % quede en el mismo sitio) */
function barras(items, { fmt = pesos, max, marcas = [] } = {}) {
  const tope = max || Math.max(1, ...items.map((x) => x.v), ...marcas.map((m) => m.v * 1.05)), w = (v) => Math.max(0, Math.min(100, (v / tope) * 100));
  return `<div class="fl-barras">${items.map((x) => { const e = x.ir ? 'button' : 'div'; return `<${e} ${x.ir ? `type="button" data-ir="${esc(x.ir)}"` : 'tabindex="0"'} class="fl-barra" data-globo="${esc(x.globo || `${x.t}: ${x.txt || fmt(x.v)}`)}"><span class="et">${esc(x.t)}${x.sub ? `<small>${x.sub}</small>` : ''}</span><span class="riel">${(x.segs || [{ v: x.v, c: x.nivel || '' }]).filter((s) => s.v > 0).map((s) => `<i class="${s.c}" style="width:${w(s.v)}%"></i>`).join('')}${marcas.map((m) => `<u style="left:${w(m.v)}%"></u>`).join('')}</span><b>${x.txt ?? fmt(x.v)}</b></${e}>`; }).join('')}
    ${marcas.length ? `<div class="fl-barra eje" aria-hidden="true"><span></span><span class="riel">${marcas.map((m) => `<em style="left:${w(m.v)}%">${esc(m.t)}</em>`).join('')}</span><b></b></div>` : ''}</div>`;
}
/* Gastado contra un tope: cada barra es el % usado de su propio valor, así la línea del 100 % es la misma para todas. items: {t, v, plan, ir} */
const avances = (items, { tope = 'Presupuesto' } = {}) => {
  const l = items.map((x) => ({ ...x, p: x.plan ? Math.round((x.v / x.plan) * 100) : null })), max = Math.max(115, Math.min(200, ...[Math.max(0, ...l.map((x) => x.p || 0)) * 1.05]));
  return barras(l.map((x) => ({ t: x.t, ir: x.ir, v: x.p || 0, nivel: x.p > 100 ? 'cr' : x.p >= 90 ? 'al' : '', txt: x.p == null ? '—' : x.p + ' %', sub: x.plan ? `${corto(x.v)} de ${corto(x.plan)}` : `${corto(x.v)}, sin ${tope.toLowerCase()}`,
    globo: `${x.t}\nUsado: ${pesos(x.v)}\n${tope}: ${x.plan ? pesos(x.plan) : 'sin definir'}${x.plan ? `\n${x.v > x.plan ? 'Se pasó' : 'Queda'}: ${pesos(Math.abs(x.plan - x.v))}` : ''}` })), { max, marcas: [{ v: 100, t: '100 %' }] });
};
/* Diferencia a lado y lado de lo esperado (cero al centro). items: {t, v, txt, nivel, globo, ir} */
function desvios(items, { izq, der, tope } = {}) {
  const max = tope || Math.max(10, ...items.map((x) => Math.abs(x.v)));
  return `<div class="fl-barras"><div class="fl-barra eje arriba" aria-hidden="true"><span></span><span class="riel"><em style="left:0">${esc(izq)}</em><em class="fin">${esc(der)}</em></span><b></b></div>${items.map((x) => { const w = Math.min(50, (Math.abs(x.v) / max) * 50), e = x.ir ? 'button' : 'div'; return `<${e} ${x.ir ? `type="button" data-ir="${esc(x.ir)}"` : 'tabindex="0"'} class="fl-barra" data-globo="${esc(x.globo)}"><span class="et">${esc(x.t)}${x.sub ? `<small>${x.sub}</small>` : ''}</span><span class="riel centro"><i class="${x.v < 0 ? 'menos' : ''} ${x.nivel || ''}" style="width:${w}%;left:${x.v < 0 ? 50 - w : 50}%"></i><u class="cero" style="left:50%"></u></span><b>${x.txt}</b></${e}>`; }).join('')}</div>`;
}
/* Un total repartido en pocas partes. partes: {t, v, c, ir} */
const reparto = (partes, fmt = num) => { const l = partes.filter((x) => x.v), tot = sumar(l, (x) => x.v), cabe = (x) => (100 * x.v) / tot > 3 + 2.2 * fmt(x.v).length; return `<div class="fl-reparto">${l.map((x) => `<${x.ir ? `button type="button" data-ir="${esc(x.ir)}"` : 'div'} class="${x.c}" style="flex-grow:${x.v}" data-globo="${esc(`${x.t}: ${fmt(x.v)} (${num((x.v / tot) * 100)} %)`)}" aria-label="${esc(`${x.t}: ${fmt(x.v)}`)}">${cabe(x) ? fmt(x.v) : ''}</${x.ir ? 'button' : 'div'}>`).join('')}</div>${leyenda(l.map((x) => [x.c, cabe(x) ? x.t : `${x.t} (${fmt(x.v)})`]))}`; };
/* Columnas por mes con eje, cuadrícula y tabla de datos. series: [{k, t, c}]; op.linea: {v, t}; el mes en curso va más claro.
   op.extra: mes => renglones de más para el globo */
function columnas(meses, series, { fmt = corto, linea, extra, acc, id = '' } = {}) {
  const alto = Math.max(1, linea?.v || 0, ...meses.flatMap((m) => series.map((s) => m[s.k] || 0))), pot = 10 ** Math.floor(Math.log10(alto / 4)), paso = [1, 2, 2.5, 5, 10].find((x) => x * pot * 4 >= alto) * pot, n = Math.ceil(alto / paso - 1e-9), max = paso * n, h = (v) => ((v || 0) / max) * 100;
  const mes = (m) => MESES[+m.slice(5, 7) - 1], hoyM = hoyISO().slice(0, 7), pico = series.length === 1 ? Math.max(...meses.map((m) => m[series[0].k] || 0)) : null, enCurso = meses.at(-1)?.mes === hoyM;
  return `${leyenda([...(series.length > 1 ? series.map((s) => [s.c, s.t]) : []), ...(linea ? [['linea', `${linea.t}: ${fmt(linea.v)}`]] : []), ...(enCurso ? [[series[0].c + ' parcial', 'Mes en curso, va hasta hoy']] : [])])}
  <div class="fl-cols"><div class="eje">${[...Array(n + 1)].map((_, i) => `<span style="bottom:${(i / n) * 100}%">${fmt(paso * i)}</span>`).join('')}</div><div class="area">${[...Array(n + 1)].map((_, i) => `<u style="bottom:${(i / n) * 100}%"></u>`).join('')}
    ${meses.map((m, i) => `<${acc ? `button type="button" data-acc="${acc}" data-id="${m.mes}" data-v="${id}"` : 'div tabindex="0"'} class="col" data-globo="${esc([`${mes(m.mes)} ${m.mes.slice(0, 4)}${m.mes === hoyM ? ' (hasta hoy)' : ''}`, ...series.map((s) => `${s.t}: ${pesos(m[s.k])}`), ...(extra?.(m) || []), ...(acc ? ['Toque para ver el detalle'] : [])].join('\n'))}">${series.map((s) => `<i class="${s.c} ${m.mes === hoyM ? 'parcial' : ''}" style="height:${h(m[s.k])}%">${pico && m[s.k] === pico ? `<b>${fmt(pico)}</b>` : ''}</i>`).join('')}<span>${mes(m.mes)}${i === 0 || m.mes.endsWith('-01') ? `<small>${m.mes.slice(0, 4)}</small>` : ''}</span></${acc ? 'button' : 'div'}>`).join('')}
    ${linea ? `<s style="bottom:${h(linea.v)}%"></s>` : ''}</div></div>
  <details class="fl-ver-datos no-imprimir"><summary>Ver los datos</summary>${tabla([{ t: 'Mes', v: (m) => `${mes(m.mes)} ${m.mes.slice(0, 4)}` }, ...series.map((s) => ({ t: s.t, der: 1, v: (m) => pesos(m[s.k]) }))], [...meses].reverse())}</details>`;
}
/* Promedio de los meses completos que tienen datos (el mes en curso no cuenta) */
const promedio = (meses, k) => { const l = meses.filter((m) => m.mes !== hoyISO().slice(0, 7) && m[k]); return l.length ? { v: sumar(l, (m) => m[k]) / l.length, t: 'Promedio de los meses completos' } : null; };
const mostrarGlobo = (o, x, y) => {
  let g = $('.fl-globo');
  if (!o) return g?.remove();
  if (!g) { g = document.createElement('div'); g.className = 'fl-globo'; document.body.append(g); }
  g.textContent = o.dataset.globo;
  g.style.left = Math.max(8, Math.min(innerWidth - g.offsetWidth - 8, x + 14)) + 'px';
  g.style.top = Math.max(8, Math.min(innerHeight - g.offsetHeight - 8, y + 14)) + 'px';
};
/* En el teléfono no hay ratón: al tocar una barra se ve su dato un momento */
let _globo;
document.addEventListener('click', (e) => { const o = e.target.closest?.('[data-globo]'); if (!o || !matchMedia('(hover: none)').matches) return; mostrarGlobo(o, e.clientX, e.clientY); clearTimeout(_globo); _globo = setTimeout(() => mostrarGlobo(null), 3500); });
document.addEventListener('pointermove', (e) => mostrarGlobo(e.target.closest?.('[data-globo]'), e.clientX, e.clientY));
document.addEventListener('focusin', (e) => { const o = e.target.matches?.('[data-globo]') && e.target.matches(':focus-visible') ? e.target : null, r = o?.getBoundingClientRect(); mostrarGlobo(o, r ? r.left + 20 : 0, r ? r.top : 0); });

/* ---------- Rutas: #vista/id?filtros */
const VISTAS = {}, ACC = {};
let actual = {}, turno = 0, porApp = false;
function ir(r) { if (location.hash === '#' + r) recargar(); else { porApp = true; location.hash = r; } }
/* Cada pantalla nueva empieza arriba; al refrescar la misma, se queda donde estaba */
history.scrollRestoration = 'manual';
async function recargar() {
  const [camino, q] = location.hash.slice(1).split('?');
  const [vista, id] = camino.split('/').map(decodeURIComponent);
  const nombre = VISTAS[vista] ? vista : 'inicio', mio = ++turno, misma = actual.vista === nombre && actual.id === id;
  actual = { vista: nombre, id, q: Object.fromEntries(new URLSearchParams(q)), estado: misma ? actual.estado : {} };
  if (actual.q._tab) actual.estado.tab = actual.q._tab;
  const v = VISTAS[nombre], c = $('#contenido'), y = scrollY, de = (x) => (typeof x === 'function' ? x(id) : x) || '';
  mostrarGlobo(null);
  document.body.classList.remove('fl-menu-abierto');
  $$('#menu .fl-nav').forEach((b) => { const s = b.dataset.ir === (de(v.menu) || camino); b.classList.toggle('activo', s); if (s) b.setAttribute('aria-current', 'page'); else b.removeAttribute('aria-current'); });
  const gr = de(v.grupo);
  $('#ruta-grupo').innerHTML = gr === 'Listas y configuración' && nombre !== 'config' ? `<button type="button" class="fl-enlace" data-ir="config">${gr}</button>` : esc(gr);
  $('#ruta-seccion').textContent = de(v.titulo);
  if (!misma) { c.innerHTML = '<div class="fl-cargando">Cargando…</div>'; $('#ruta-acciones').innerHTML = ''; scrollTo(0, 0); }
  try {
    const h = await v.ver(actual);
    if (mio !== turno) return;
    c.innerHTML = h;
    c.classList.toggle('entra', !misma);
    $('#ruta-acciones').innerHTML = v.acciones?.(actual) || '';
    v.listo?.(actual);
    pintarAyuda();
    const ta = $('.fl-tab.activo', c);
    if (ta) ta.parentNode.scrollLeft = ta.offsetLeft - ta.parentNode.offsetLeft - 40;
    scrollTo(0, misma ? y : 0);
  } catch (e) {
    if (mio === turno && YO) c.innerHTML = tarjeta('', vacio('No se pudo abrir', e.message, 'circle-exclamation') + `<div class="fl-acciones" style="justify-content:center">${boton('Reintentar', 'recargar', { i: 'rotate-right' })}</div>`);
    if (!e.estado && !e.sinRed) console.error(e);
  }
}
const cambiarQ = (n) => { const q = qs({ ...actual.q, ...n }); history.replaceState(null, '', `#${actual.vista}${actual.id ? '/' + actual.id : ''}${q ? '?' + q : ''}`); recargar(); };
/* Hace algo en el servidor, avisa y refresca */
async function hacer(promesa, texto) { try { const r = await promesa; if (texto) avisar(texto); recargar(); return r; } catch (e) { avisar(e.message, 'cr'); } }

document.addEventListener('click', (e) => {
  const a = e.target.closest('[data-acc]');
  if (a) { if (a.tagName !== 'INPUT') e.preventDefault(); Promise.resolve(ACC[a.dataset.acc]?.(a.dataset.id, a)).catch((x) => { avisar(x.message, 'cr'); }); return; }
  if (e.target.closest('a[href],input,select,textarea,label')) return;
  const r = e.target.closest('[data-ir]');
  if (r) ir(r.dataset.ir);
});
document.addEventListener('keydown', (e) => { if (e.key === 'Enter' && e.target.matches?.('tr[data-ir],tr[data-acc]')) e.target.click(); });
let _espera;
document.addEventListener('input', (e) => {
  if (!e.target.matches('[data-q]')) return;
  clearTimeout(_espera);
  _espera = setTimeout(async () => { const n = e.target.dataset.q, p = e.target.selectionStart; await cambiarQ({ [n]: e.target.value, _pag: '' }); if (e.target.type === 'search') setTimeout(() => { const x = $(`[data-q="${n}"]`); if (x && document.activeElement === document.body) { x.focus(); x.setSelectionRange?.(p, p); } }, 250); }, e.target.type === 'search' ? 350 : 0);
});
const buscador = (t = 'Buscar') => `<input type="search" class="fl-control buscar" data-q="_q" value="${esc(actual.q._q || '')}" placeholder="${esc(t)}" aria-label="${esc(t)}">`;
const selector = (n, ops, primero) => `<select class="fl-control" data-q="${n}" aria-label="${esc(primero)}"><option value="">${esc(primero)}</option>${ops.map((o) => { const [v, t] = Array.isArray(o) ? o : [o, o]; return `<option value="${esc(v)}" ${String(actual.q[n] ?? '') === String(v) ? 'selected' : ''}>${esc(t)}</option>`; }).join('')}</select>`;
/* Registros a la vista, para abrir su detalle o editarlos sin volver a pedirlos */
const recordar = (ent, l) => { const r = (actual.regs ||= {}); r[ent] = Object.assign(r[ent] || {}, Object.fromEntries(l.map((x) => [x.id, x]))); return l; };
const hojas = (l, por = 50) => {
  const pag = Math.max(1, +actual.q._pag || 1), n = Math.ceil(l.length / por);
  return [l.slice((pag - 1) * por, pag * por), n > 1 ? `<div class="fl-pie-tabla"><span>${num(l.length)} en total</span><span class="fl-acciones">${boton('Anterior', 'pagina', { id: pag - 1, clase: 'chico', mas: pag < 2 ? 'disabled' : '' })}Página ${pag} de ${n}${boton('Siguiente', 'pagina', { id: pag + 1, clase: 'chico', mas: pag >= n ? 'disabled' : '' })}</span></div>` : ''];
};
ACC.pagina = (n) => cambiarQ({ _pag: n });
/* Filtro de fechas con atajos; sin escoger, los últimos `dias` */
const periodo = (dias = 90) => ({ d: actual.q.desde || masDias(hoyISO(), 1 - dias), h: actual.q.hasta || hoyISO() });
const filtroPeriodo = ({ d, h }) => `${rango(d, h)}<div class="fl-chips">${[[30, '30 días'], [90, '90 días'], [365, '12 meses']].map(([n, x]) => { const s = d === masDias(hoyISO(), 1 - n) && h === hoyISO(); return `<button type="button" class="fl-filtro ${s ? 'activo' : ''}" aria-pressed="${s}" data-acc="periodo" data-id="${n}">${x}</button>`; }).join('')}</div>`;
ACC.periodo = (n) => cambiarQ({ desde: masDias(hoyISO(), 1 - n), hasta: hoyISO(), _pag: '' });
const rango = (d, h) => `<label class="fl-ayuda">Desde <input type="date" class="fl-control" data-q="desde" value="${d}"></label><label class="fl-ayuda">Hasta <input type="date" class="fl-control" data-q="hasta" value="${h}"></label>`;
ACC.chip = (id, b) => cambiarQ({ [b.dataset.p]: id, _pag: '' });
ACC.recargar = recargar;
ACC.tab = (id) => { actual.estado.tab = id; cambiarQ({ _tab: id, _pag: '' }); };
ACC.imprimir = () => print();

/* ---------- Cola sin señal (IndexedDB): lo que registra el celular se guarda y se envía al volver la red */
const cola = {
  abrir: () => new Promise((ok, no) => { const r = indexedDB.open('flota', 1); r.onupgradeneeded = () => r.result.createObjectStore('cola', { keyPath: 'uuid' }); r.onsuccess = () => ok(r.result); r.onerror = () => no(r.error); }),
  async usar(modo, f) { const b = await this.abrir(); return new Promise((ok, no) => { const t = b.transaction('cola', modo), r = f(t.objectStore('cola')); t.oncomplete = () => { b.close(); ok(r.result); }; t.onerror = () => { b.close(); no(t.error); }; }); },
  todo() { return this.usar('readonly', (s) => s.getAll()).then((l) => l.filter((x) => x.usuario === YO?.id)); },
};
const nuevoUuid = () => (crypto.randomUUID ? crypto.randomUUID() : Array.from(crypto.getRandomValues(new Uint8Array(16)), (x) => x.toString(16).padStart(2, '0')).join(''));
async function enviarOGuardar(ruta, datos, nombre) {
  datos.uuid ||= nuevoUuid();
  try { return await enviar(ruta, datos); } catch (e) {
    if (!e.sinRed) throw e;
    await cola.usar('readwrite', (s) => s.put({ uuid: datos.uuid, ruta, datos, nombre, usuario: YO.id }));
    pintarConexion();
    return { guardado: true };
  }
}
let _sincronizando = false;
async function sincronizar() {
  if (_sincronizando || !YO) return;
  _sincronizando = true;
  let bien = 0;
  try {
    for (const x of await cola.todo()) {
      if (x.error) continue;
      try { await enviar(x.ruta, x.datos); await cola.usar('readwrite', (s) => s.delete(x.uuid)); bien++; } catch (e) {
        if (e.sinRed || e.estado === 401) break;
        await cola.usar('readwrite', (s) => s.put({ ...x, error: e.message }));
      }
    }
    if (bien) avisar(bien === 1 ? 'Se envió el registro que estaba guardado en este equipo.' : `Se enviaron ${bien} registros que estaban guardados en este equipo.`);
  } finally { _sincronizando = false; pintarConexion(); }
}
async function pintarConexion() {
  const n = YO ? (await cola.todo().catch(() => [])).length : 0, c = $('#conexion');
  c.classList.toggle('sin-red', !navigator.onLine);
  c.innerHTML = `<span>${navigator.onLine ? 'En línea' : 'Sin señal'}${n ? ` · ${n} por enviar` : ''}</span>`;
}
ACC.sincronizar = async () => {
  await sincronizar();
  const l = await cola.todo();
  if (!l.length) return avisar('Todo está enviado.');
  ventana('Registros por enviar', `<div class="fl-lista">${l.map((x) => `<div class="fl-item ${x.error ? 'cr' : 'al'}"><div><b>${esc(x.nombre)}</b><small>${esc(x.error || 'Se envía cuando vuelva la señal')}</small></div>${x.error ? `${boton('Reintentar', 'cola-reintentar', { id: x.uuid, clase: 'chico' })}${boton('Borrar', 'cola-borrar', { id: x.uuid, clase: 'chico peligro' })}` : ''}</div>`).join('')}</div>`);
};
ACC['cola-borrar'] = async (id, b) => { await cola.usar('readwrite', (s) => s.delete(id)); b.closest('.fl-item').remove(); pintarConexion(); };
ACC['cola-reintentar'] = async (id, b) => { const x = (await cola.todo()).find((y) => y.uuid === id); delete x.error; await cola.usar('readwrite', (s) => s.put(x)); b.closest('.fl-modal').remove(); ACC.sincronizar(); };
addEventListener('online', sincronizar);
addEventListener('offline', pintarConexion);

/* ---------- Fotos y adjuntos */
async function reducirFoto(archivo, lado = 1280) {
  const img = await createImageBitmap(archivo).catch(() => { throw new Error('Esa foto no se pudo leer. Use JPG o PNG.'); });
  const k = Math.min(1, lado / Math.max(img.width, img.height)), c = document.createElement('canvas');
  c.width = Math.round(img.width * k); c.height = Math.round(img.height * k);
  c.getContext('2d').drawImage(img, 0, 0, c.width, c.height);
  return c.toDataURL('image/jpeg', 0.7);
}
async function adjuntosHtml(ent, id, escribe) {
  const l = await leer(`adjuntos/${ent}/${id}`);
  return `${l.length ? `<div class="fl-fotos">${l.map((a) => `<a href="datos/archivos/${esc(a.archivo)}" target="_blank" rel="noopener">${a.tipo.startsWith('image') ? `<img src="datos/archivos/${esc(a.archivo)}" alt="${esc(a.nombre)}" loading="lazy">` : `<span class="pdf">${icono('file-pdf')}</span>`}<span>${esc(a.nombre)}</span></a>`).join('')}</div>` : '<p class="fl-ayuda">Sin fotos ni soportes.</p>'}
    ${escribe ? `<div style="margin-top:12px"><label class="fl-btn">${icono('paperclip')}Adjuntar foto o PDF<input type="file" accept="image/jpeg,image/png,application/pdf" data-adjuntar="${ent}/${id}" hidden></label></div>` : ''}`;
}
document.addEventListener('change', async (e) => {
  if (!e.target.dataset?.adjuntar || !e.target.files[0]) return;
  const f = new FormData();
  f.append('archivo', e.target.files[0]);
  const m = e.target.closest('.fl-modal');
  await hacer(enviar('adjuntos/' + e.target.dataset.adjuntar, f), 'Archivo guardado.');
  m?.remove();
});
ACC.adjuntos = async (id, b) => { const e = b.dataset.ent; ventana('Fotos y soportes', await adjuntosHtml(e, id, puede(YO.catalogos[e]?.modulo || e, true))); };
