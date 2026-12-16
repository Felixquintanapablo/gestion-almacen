/* 17-init.js — Arranque de la aplicación (init)
   (parte de la suite; se carga en orden junto al resto de js/*.js) */
/* ============================================================
   INIT
   ============================================================ */
/* Resumen compacto de alertas de TODOS los módulos, para el aviso que
   aparece una vez al entrar en la app. Reutiliza los mismos criterios que
   las secciones del Inicio (stock bajo/sin stock, sin enlazar, duplicados,
   ciclovida urgentes, ITV/seguro) pero solo cuenta, no genera las filas
   completas — eso ya lo hace el propio Inicio si el usuario quiere mirar. */
async function calcularAlertasResumenGlobal(){
  const moduleKeys = Object.keys(MODULES);
  const lists = await Promise.all(moduleKeys.map(k=> getList(k)));
  const by = {};
  moduleKeys.forEach((k,i)=> by[k] = Array.isArray(lists[i]) ? lists[i] : []);

  const invList = INVENTARIO_KEYS.flatMap(k=> by[k]||[]);
  const sinStock = invList.filter(it=> (Number(it.stock)||0) <= 0).length;
  const stockBajo = invList.filter(it=> { const s = Number(it.stock)||0; return s > 0 && s < 5; }).length;

  const anioActual = new Date().getFullYear();
  const ciclovidaUrgentes = (by.ciclovida||[]).filter(it=>{
    const m = /(\d{4})/.exec(String(it.horizonte||''));
    if(!m) return false;
    return parseInt(m[1],10) <= anioActual + 1 && (it.estadoRenovacion || 'Pendiente') === 'Pendiente';
  }).length;

  const sinEnlazar = [...(by.almacen||[]), ...(by.transportista||[])]
    .filter(it=> !it.productoId && (Number(it.cantidad)||0) > 0).length;

  const dupTotal = INVENTARIO_KEYS.reduce((n,k)=> n + _contarPosiblesDuplicados(by[k]||[]), 0);

  const { sinClasificar: fibraSinClasificar } = await _construirMatrizFibra();
  const { sinClasificar: pigtailsSinClasificar } = await _construirMatrizPigtails();
  const { sinClasificar: cablesRedSinClasificar } = await _construirMatrizCablesRed();

  function _diasHastaGlobal(s){
    if(!s) return null;
    const d = new Date(s+'T00:00:00');
    if(isNaN(d)) return null;
    const hoy = new Date(); hoy.setHours(0,0,0,0);
    return Math.round((d - hoy) / 86400000);
  }
  let vehAviso = 0;
  (by.vehiculos||[]).forEach(v=>{
    const diasItv = _diasHastaGlobal(v.itv), diasSeguro = _diasHastaGlobal(v.seguro);
    if(diasItv !== null && diasItv <= 30) vehAviso++;
    if(diasSeguro !== null && diasSeguro <= 30) vehAviso++;
  });

  // Citas de HOY (a partir de las 00:00 del día marcado — comparación de
  // solo fecha, sin hora, así cuenta todo el día) — van las primeras del
  // aviso, para que sea lo primero que se vea al entrar en la app.
  const hoyAgendaStr = fechaLocalISO();
  const citasHoy = (by.agenda||[]).filter(a=> a.fecha === hoyAgendaStr && !a.completada).length;

  return [
    {icono:'📅', titulo:'Citas de hoy en la Agenda', count:citasHoy, goto:'agenda'},
    {icono:'⛔', titulo:'Productos sin stock', count:sinStock, goto:'inventario'},
    {icono:'⚠️', titulo:'Productos con stock bajo', count:stockBajo, goto:'inventario'},
    {icono:'🔌', titulo:'Ciclo de vida — urgentes pendientes', count:ciclovidaUrgentes, goto:'ciclovida'},
    {icono:'🔍', titulo:'Movimientos sin producto enlazado', count:sinEnlazar, goto:'almacen'},
    {icono:'🧹', titulo:'Posibles duplicados en Inventario', count:dupTotal, goto:null},
    {icono:'🔀', titulo:'Posibles duplicados entre ADTI e ISP', count:(await _buscarDuplicadosCruzados()).length, accion:'dupcruzado'},
    {icono:'⚠️', titulo:'Sin clasificar del todo (Latiguillos + Pigtails + Cable de Red)', count:fibraSinClasificar.length+pigtailsSinClasificar.length+cablesRedSinClasificar.length, accion:'sinclasificar-todo'},
    {icono:'🚗', titulo:'ITV / seguro próximos a vencer', count:vehAviso, goto:'vehiculos'},
  ].filter(a=> a.count > 0);
}

/* Muestra el aviso de alertas al entrar en la app, una sola vez por sesión
   (se marca como visto aunque no haya alertas, para no volver a comprobar
   en cada navegación). Se puede cerrar con la ✕, como cualquier ventana. */
let _alertasInicioMostrado = false;
async function mostrarResumenAlertasInicio(){
  if(_alertasInicioMostrado) return;
  _alertasInicioMostrado = true;
  let alertas = [];
  try{ alertas = await calcularAlertasResumenGlobal(); }catch(e){ console.error(e); return; }
  if(!alertas.length) return;

  const box = document.getElementById('modal-box-2');
  box.dataset.vista = 'alertas-inicio';
  const total = alertas.reduce((s,a)=> s + a.count, 0);
  const filas = alertas.map(a=> `
    <div class="task-row" style="cursor:${(a.goto||a.accion)?'pointer':'default'};" ${a.goto?`data-alertinicio-goto="${a.goto}"`:''} ${a.accion?`data-alertinicio-accion="${a.accion}"`:''}>
      <span class="task-dot" style="background:#D97706"></span>
      <span class="task-desc">${a.icono} ${esc(a.titulo)}</span>
      <span class="task-date mono">${a.count}</span>
    </div>`).join('');

  box.innerHTML = `
    <button class="modal-x-close" id="alertinicio-close">✕</button>
    <h2>🔔 Avisos al entrar (${total})</h2>
    <p style="color:var(--text-dim);font-size:13px;margin:-8px 0 16px;">Resumen de alertas pendientes reunidas de todos los módulos. Puedes cerrar esta ventana y seguir trabajando; siguen visibles en las secciones del Inicio cuando quieras revisarlas.</p>
    <div class="tasks-panel" style="max-height:55vh;overflow-y:auto;box-shadow:none;border:none;padding:0;">${filas}</div>
  `;
  document.getElementById('modal-overlay-2').classList.add('active');
  box.scrollTop = 0;
  document.getElementById('alertinicio-close').addEventListener('click', ()=> closeModal('modal-overlay-2'));
  box.querySelectorAll('[data-alertinicio-goto]').forEach(row=>{
    row.addEventListener('click', ()=>{
      closeModal('modal-overlay-2');
      navigateTo(row.dataset.alertinicioGoto);
    });
  });
  box.querySelectorAll('[data-alertinicio-accion]').forEach(row=>{
    row.addEventListener('click', ()=>{
      if(row.dataset.alertinicioAccion === 'dupcruzado') mostrarDuplicadosCruzados();
      else if(row.dataset.alertinicioAccion === 'sinclasificar-todo') mostrarSinClasificarTodo();
    });
  });
}

function initApp(){
  // Todas las listas empiezan siempre ordenadas A-Z (ascendente) al abrir
  // la app, sea cual sea el estado que hubiera quedado de antes.
  moduleSortState = {};
  buildNav();
  navigateTo('dashboard');
  document.querySelector('.nav-btn[data-page="dashboard"]').classList.add('active');
  mostrarResumenAlertasInicio();
  try{ if(typeof precargarCarpeta === 'function') precargarCarpeta(); }catch(e){}
  wireSidebarCollapse();
  wireGlobalTableScrollArrows();
  abrirDesdeEnlaceQR();
  try{ if(typeof iniciarCopiasAutomaticas === 'function') iniciarCopiasAutomaticas(); }catch(e){ console.warn('Copias automáticas no disponibles:', e); }
}
/* Si se entra desde un enlace de una etiqueta QR (URL con "?abrir=modulo:id"
   al final), abre esa ficha en concreto directamente al entrar — así,
   escaneando la etiqueta pegada en la balda, se llega directo al producto
   sin tener que buscarlo a mano. Se limpia el parámetro de la URL después,
   para que un F5 no lo vuelva a abrir solo. */
async function abrirDesdeEnlaceQR(){
  const params = new URLSearchParams(location.search);
  const abrir = params.get('abrir');
  if(!abrir) return;
  const [modulo, id] = abrir.split(':');
  if(!modulo || !id || !MODULES[modulo]) return;
  history.replaceState(null, '', location.pathname + location.hash);
  await new Promise(r=> setTimeout(r, 300)); // deja que termine de pintarse el Inicio primero
  await navigateTo(modulo);
  openForm(modulo, id);
}
/* Plegar/expandir el panel lateral a solo iconos — útil en pantallas más
   pequeñas o cuando se quiere más sitio para las tablas anchas (Fibra
   Óptica, Pigtails, Cable de Red...). Recuerda la preferencia entre
   sesiones. */
function wireSidebarCollapse(){
  const btn = document.getElementById('sidebar-collapse-btn');
  if(!btn) return;
  const app = document.getElementById('app');
  function aplicar(colapsado){
    app.classList.toggle('sidebar-collapsed', colapsado);
    btn.textContent = colapsado ? '▶' : '◀';
  }
  aplicar(localStorage.getItem('ui_sidebarColapsado') === '1');
  btn.addEventListener('click', ()=>{
    const colapsado = !app.classList.contains('sidebar-collapsed');
    aplicar(colapsado);
    localStorage.setItem('ui_sidebarColapsado', colapsado ? '1' : '0');
  });
}

/* Aviso de "sigo viva" cada pocos segundos — así el servidor local puede
   pararse solo en cuanto se cierra esta pestaña o el navegador entero (lo
   vigila vigilante.ps1). Sin esto, el servidor se quedaría corriendo en
   segundo plano indefinidamente hasta acordarse de pulsar "Detener" a
   mano. Si la app se abre de otra forma (p.ej. un servidor que no conozca
   esta ruta), simplemente no pasa nada — el error se ignora.
*/
setInterval(()=>{ fetch('/__ping').catch(()=>{}); }, 5000);

/* La rueda del ratón NO debe cambiar cantidades: si un campo numérico tiene
   el foco y se gira la rueda, se le quita el foco (así la página sigue
   haciendo scroll con normalidad y el número no se toca). Se puede seguir
   escribiendo el número o usando las flechas del teclado. */
document.addEventListener('wheel', function(e){
  const el = document.activeElement;
  if(el && el.tagName === 'INPUT' && el.type === 'number' && (e.target === el || el.contains(e.target))){
    el.blur();
  }
}, { passive: true, capture: true });

checkSession();

/* Botones "Mostrar más" / "Mostrar todos" de la paginación de tablas. */
document.addEventListener('click', function(e){
  const b = e.target.closest && e.target.closest('[data-mostrar-mas],[data-mostrar-todos]');
  if(!b) return;
  const key = b.dataset.mostrarMas || b.dataset.mostrarTodos;
  if(b.dataset.mostrarTodos) moduleLimit[key] = Infinity;
  else moduleLimit[key] = (moduleLimit[key] || PAGINA_FILAS) + 300;
  refreshModuleTable(key);
});
