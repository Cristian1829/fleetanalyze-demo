/* Ingreso, menú y arranque. */
'use strict';
const MENU = [
  ['Inicio', [['inicio', 'Qué atender hoy', 'bell', null], ['seguimiento', 'En qué va cada cosa', 'list-check', 'vehiculos'], ['calendario', 'Calendario', 'calendar-days', 'vehiculos']]],
  ['Flota', [['vehiculos', 'Vehículos', 'truck', 'vehiculos'], ['conductores', 'Conductores', 'id-card', 'terceros'], ['documentos', 'Documentos', 'file-lines', 'documentos'], ['checklist', 'Checklist', 'clipboard-check', 'checklist'], ['combustible', 'Combustible', 'gas-pump', 'combustible']]],
  ['Mantenimiento', [['novedades', 'Novedades', 'triangle-exclamation', 'novedades'], ['ordenes', 'Órdenes de trabajo', 'screwdriver-wrench', 'ordenes'], ['programacion', 'Programación', 'calendar-check', 'programacion']]],
  ['Bodega', [['existencias', 'Existencias', 'boxes-stacked', 'inventario'], ['compras', 'Compras', 'cart-shopping', 'compras']]],
  ['Viajes', [['viajes', 'Viajes', 'route', 'viajes'], ['cartera', 'Fletes por cobrar', 'sack-dollar', 'viajes+indicadores']]],
  ['Seguridad vial', [['comparendos', 'Comparendos', 'file-invoice-dollar', 'gastos'], ['cat/eventos', 'Siniestros y paradas', 'car-burst', 'gastos'], ['pesv', 'Plan (PESV)', 'shield-halved', 'indicadores']]],
  ['Costos', [['indicadores', 'Indicadores', 'chart-line', 'indicadores'], ['presupuesto', 'Presupuesto', 'bullseye', 'indicadores'], ['reemplazo', 'Reparar o reemplazar', 'scale-balanced', 'indicadores'], ['cat/gastos', 'Otros gastos e ingresos', 'receipt', 'gastos']]],
  ['Configuración', [['config', 'Listas y configuración', 'sliders', '*']]],
];
const enElMenu = (m) => !m || (YO.rol === 'conductor' && m === 'vehiculos' ? false : m === '*' ? YO.rol !== 'conductor' && configVisible().length > 0 : m.split('+').every((x) => puede(x)));
function pintarMenu() {
  $('#menu').innerHTML = MENU.map(([g, l]) => {
    const v = l.filter(([, , , m]) => enElMenu(m));
    return v.length ? `<div class="fl-nav-grupo"><span class="fl-nav-titulo">${g}</span>${v.map(([r, t, i]) => `<button type="button" class="fl-nav" data-ir="${r}" title="${t}">${icono(i)}<span class="fl-nav-texto">${t}</span><span class="fl-nav-conteo" data-conteo="${r}"></span></button>`).join('')}</div>` : '';
  }).join('');
}
function pintarUsuario() {
  $('#top-empresa').textContent = YO.empresa;
  $('#top-demo').hidden = !YO.demo;
  $('#pie-nombre').textContent = YO.nombre;
  $('#pie-rol').textContent = YO.rol_nombre;
  $('#top-registrar').hidden = !queRegistrar().length;
  $('#top-buscar').hidden = YO.rol === 'conductor';
}
const marca = '<div class="fl-acceso-marca"><div class="fl-logo"><i class="fa-solid fa-truck-fast"></i></div><span class="fl-nombre">FleetAnalyze <span>Pro</span></span></div>';
const campoAcceso = (n, e, t = 'text', ac = 'off') => `<div class="fl-campo" style="margin-bottom:12px"><label for="a-${n}">${e}</label><input id="a-${n}" name="${n}" type="${t}" class="fl-control" autocomplete="${ac}" autocapitalize="none" required></div>`;
async function mostrarAcceso() {
  let i;
  try { i = await leer('inicio'); } catch { i = {}; }
  $('#app').hidden = true;
  $$('.fl-modal').forEach((m) => m.remove());
  const a = $('#acceso');
  a.hidden = false;
  a.innerHTML = i.primer_uso
    ? `<form class="fl-acceso-caja" id="f-acceso">${marca}<h1>Cree el administrador</h1><p class="fl-sub">Es la primera vez que se abre la app.</p><div class="fl-error" role="alert"></div>${campoAcceso('empresa', 'Nombre de la empresa')}${campoAcceso('nombre', 'Su nombre', 'text', 'name')}${campoAcceso('username', 'Usuario', 'text', 'username')}${campoAcceso('clave', 'Contraseña (mínimo 8 caracteres)', 'password', 'new-password')}<button class="fl-btn principal grande">Crear y entrar</button></form>`
    : `<form class="fl-acceso-caja" id="f-acceso">${marca}<h1>Ingreso</h1><p class="fl-sub">Administración de flotas</p><div class="fl-error" role="alert"></div>${i.sin_usuarios ? lectura('Cree el primer administrador desde el computador donde está instalada la app.', 'al') : ''}${campoAcceso('username', 'Usuario', 'text', 'username')}${campoAcceso('clave', 'Contraseña', 'password', 'current-password')}<button class="fl-btn principal grande">Ingresar</button>${i.demo ? '<p class="fl-ayuda" style="margin-top:14px">Flota de ejemplo: usuarios y clave en el archivo LEEME.md.</p>' : ''}</form>`;
  $('#f-acceso').onsubmit = async (e) => {
    e.preventDefault();
    const b = $('button', e.target);
    b.disabled = true;
    try { await enviar(i.primer_uso ? 'primer-admin' : 'ingresar', datosDe(e.target)); await arrancar(); } catch (x) { errorEn(e.target, x); }
    b.disabled = false;
  };
  $('input', a).focus();
}
const cambiarClave = (obligado) => ventana('Cambiar contraseña', `${obligado ? '<p>Por seguridad, elija su propia contraseña antes de continuar.</p>' : ''}${campoAcceso('actual', 'Contraseña actual', 'password', 'current-password')}${campoAcceso('nueva', 'Contraseña nueva (mínimo 8 caracteres)', 'password', 'new-password')}`, { angosta: true, alGuardar: async (d) => { await enviar('mi-clave', d); avisar('Contraseña cambiada.'); if (obligado) await arrancar(); } });
ACC['cambiar-clave'] = () => cambiarClave(false);
ACC.salir = async () => {
  const n = (await cola.todo().catch(() => [])).length;
  const salir = async () => { await enviar('salir').catch(() => {}); YO = null; olvidarOpciones(); if (window.caches) await Promise.all((await caches.keys()).map((k) => caches.delete(k))); mostrarAcceso(); };
  if (n) confirmar('Hay registros sin enviar', `${plural(n, 'registro está guardado', 'registros están guardados')} en este equipo. Se enviarán cuando usted vuelva a ingresar aquí con señal.`, salir, { boton: 'Salir' }); else salir();
};
ACC['abrir-menu'] = () => document.body.classList.add('fl-menu-abierto');
ACC['cerrar-menu'] = () => document.body.classList.remove('fl-menu-abierto');
ACC.contraer = () => document.body.classList.toggle('fl-panel-contraido');
async function arrancar() {
  try { YO = await leer('yo'); } catch (e) { return mostrarAcceso(); }
  $('#acceso').hidden = true;
  $('#app').hidden = false;
  pintarUsuario();
  pintarMenu();
  pintarConexion();
  if (YO.debe_cambiar) { $('#contenido').innerHTML = tarjeta('', vacio('Falta cambiar su contraseña', 'Es la primera vez que ingresa.', 'key') + `<div class="fl-acciones" style="justify-content:center">${boton('Cambiar contraseña', 'clave-obligada', { clase: 'principal' })}</div>`); return cambiarClave(true); }
  const placa = decodeURIComponent(location.pathname.split('/v/')[1] || '');
  if (placa && !location.hash && YO.rol !== 'conductor') { const v = (await opciones('vehiculos')).find((x) => x.t === placa); if (v) return ir('vehiculo/' + v.id); }
  recargar();
  contar();
  sincronizar();
}
ACC['clave-obligada'] = () => cambiarClave(true);
/* «Atrás» con una ventana abierta cierra la ventana y deja la pantalla donde estaba */
let _volviendo = false;
addEventListener('hashchange', () => {
  if (!YO || YO.debe_cambiar) return;
  const m = $$('.fl-modal').at(-1), app = porApp;
  porApp = false;
  if (_volviendo) { _volviendo = false; return; }
  if (!m || app) return recargar();
  m.dejar ? m.dejar() : m.remove();
  _volviendo = true;
  history.forward();
  setTimeout(() => { if (_volviendo) { _volviendo = false; recargar(); } }, 400);
});
arrancar();
