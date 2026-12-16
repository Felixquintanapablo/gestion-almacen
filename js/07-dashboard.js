/* 07-dashboard.js — Dashboard principal + render genérico de módulos tipo tabla CRUD
   (parte de la suite; se carga en orden junto al resto de js/*.js) */
/* ============================================================
   DASHBOARD
   ============================================================ */
async function renderDashboard(){
  const c = document.getElementById('content');
  c.innerHTML = '<div class="empty-note">Cargando…</div>';

  const moduleKeys = Object.keys(MODULES);
  const lists = await Promise.all(moduleKeys.map(k=> getList(k)));
  const countsByKey = {};
  moduleKeys.forEach((k,i)=> countsByKey[k] = Array.isArray(lists[i]) ? lists[i] : []);

  // Indicadores rápidos de Inventario (valor total, unidades, categorías)
  // — se calculan por separado para ADTI e ISP, ya que son dos catálogos
  // independientes y sumarlos de golpe confundiría más que ayudaría.
  function calcularKpisInventario(list){
    return {
      valorTotal: list.reduce((s,it)=> s + (Number(it.stock)||0) * (Number(it.precio)||0), 0),
      articulos: list.length,
      unidades: list.reduce((s,it)=> s + (Number(it.stock)||0), 0),
      categorias: new Set(list.map(it=> String(it.categoria||'').trim()).filter(Boolean)).size,
      recepcion: list.filter(it=> esUbicacionRecepcion(it.ubicacion)).length
    };
  }
  const kpiADTI = calcularKpisInventario(countsByKey.inventario || []);
  const kpiISP = calcularKpisInventario(countsByKey.inventario_isp || []);
  const kpiANX = calcularKpisInventario(countsByKey.inventario_anxanet || []);
  const kpiEXT = calcularKpisInventario(countsByKey.inventario_ext || []);
  const kpiEXTB = calcularKpisInventario(countsByKey.inventario_ext_base || []);
  function kpiStripHtml(titulo, kpi){
    return `
    <div class="kpi-strip-label">${titulo}</div>
    <div class="kpi-strip">
      <div class="kpi-card">
        <div class="kpi-label">Valor total del inventario</div>
        <div class="kpi-value mono">€ ${kpi.valorTotal.toLocaleString('es-ES',{minimumFractionDigits:2,maximumFractionDigits:2})}</div>
      </div>
      <div class="kpi-card">
        <div class="kpi-label">Artículos distintos</div>
        <div class="kpi-value mono">${kpi.articulos.toLocaleString('es-ES')}</div>
      </div>
      <div class="kpi-card">
        <div class="kpi-label">Unidades totales</div>
        <div class="kpi-value mono">${kpi.unidades.toLocaleString('es-ES')}</div>
      </div>
      <div class="kpi-card">
        <div class="kpi-label">Categorías</div>
        <div class="kpi-value mono">${kpi.categorias.toLocaleString('es-ES')}</div>
      </div>
      <div class="kpi-card">
        <div class="kpi-label">📥 En Recepción</div>
        <div class="kpi-value mono" style="${kpi.recepcion?'color:var(--accent-hi);':''}">${kpi.recepcion.toLocaleString('es-ES')}</div>
      </div>
    </div>`;
  }
  const kpiHtml = kpiStripHtml('📦 Inventario ADTI', kpiADTI) + kpiStripHtml('🌐 Inventario ISP', kpiISP) + kpiStripHtml('📡 Inventario ANXANET', kpiANX) + kpiStripHtml('♻️ Ext · Material de cliente', kpiEXT) + kpiStripHtml('🏬 Ext · Stock Base', kpiEXTB);

  let cards = '';
  // Tarjeta de Agenda — parpadea solo el día de la próxima cita a partir de las 8:00
  const agendaItems = (countsByKey.agenda || []).filter(a=>!a.completada);
  const hoyStr = fechaLocalISO();
  const agendaProximas = agendaItems.filter(a=> a.fecha && a.fecha >= hoyStr).sort((a,b)=> (a.fecha+((a.hora||'')).padStart(5,'0')).localeCompare(b.fecha+((b.hora||'')).padStart(5,'0')));
  const agendaVencidas = agendaItems.filter(a=> a.fecha && a.fecha < hoyStr);
  const proximaCita = agendaProximas[0];

  // ===== CONDICIÓN DE PARPADEO: solo el día de la próxima cita =====
  const ahora = new Date();
  const horaActual = ahora.getHours();
  const fechaProximaCita = proximaCita ? proximaCita.fecha : null;
  const HORA_ACTIVACION_CITA = 8; // 8:00 AM (cámbialo si quieres)

  // Parpadea SOLO si:
  // - hay una cita próxima
  // - hoy es exactamente el día de esa cita
  // - la hora actual es >= 8:00
  const activarParpadeo = fechaProximaCita && hoyStr === fechaProximaCita && horaActual >= HORA_ACTIVACION_CITA && agendaProximas.length > 0;

  // Punto rojo intermitente (opcional)
  const alertDot = activarParpadeo ? `<span class="agenda-alert-dot" title="Cita próxima"></span>` : '';

  cards += `<div class="dash-card${activarParpadeo ? ' agenda-hay-citas' : ''}" data-goto="agenda" style="--card-accent:#DB2777">
      <div class="dc-top">
        <div class="dc-icon" style="background:#DB277733;color:#DB2777">📅${alertDot}</div>
      </div>
      <div class="dc-count">${agendaProximas.length}</div>
      <div class="dc-label">Agenda — ${proximaCita ? `próxima: ${esc(proximaCita.titulo)} (${fmtDate(proximaCita.fecha)}${proximaCita.hora?' · '+esc(proximaCita.hora):''})` : 'sin citas próximas'}${agendaVencidas.length ? ` · <span style="color:#D97706;">${agendaVencidas.length} vencida${agendaVencidas.length===1?'':'s'} sin marcar</span>` : ''}</div>
    </div>`;
  Object.entries(MODULES).forEach(([key,m])=>{
    // fibra/pigtails/cablesred no llevan tarjeta automática — su contador
    // real (clasificados + sin clasificar) sale en la tarjeta-resumen de
    // abajo, ya que su lista propia (list.length) siempre está vacía.
    // agenda tampoco, porque ya tiene su propia tarjeta especial arriba.
    if(key==='fibra' || key==='pigtails' || key==='cablesred' || key==='agenda') return;
    const list = countsByKey[key] || [];
    cards += `<div class="dash-card" data-goto="${key}" style="--card-accent:${m.color}">
      <div class="dc-top">
        <div class="dc-icon" style="background:${m.color}33;color:${m.color}">${m.icon}</div>
      </div>
      <div class="dc-count">${list.length}</div>
      <div class="dc-label">${m.label}</div>
    </div>`;
  });
  const resumenFibra = await _contarResumenFibraGlobal();
  cards += `<div class="dash-card" data-fibra-resumen-card style="--card-accent:#0284C7">
    <div class="dc-top">
      <div class="dc-icon" style="background:#0284C733;color:#0284C7">🧵</div>
    </div>
    <div class="dc-count">${resumenFibra.latiguillos + resumenFibra.pigtails + resumenFibra.cablesred}</div>
    <div class="dc-label">Fibra Óptica — ${resumenFibra.latiguillos} latiguillos · ${resumenFibra.pigtails} pigtails · ${resumenFibra.cablesred} cables de red${resumenFibra.sinClasificar ? ` · <span style="color:#D97706;">${resumenFibra.sinClasificar} sin clasificar</span>` : ''}</div>
  </div>`;
  cards += `<div class="dash-card" data-goto="almacen3d" style="--card-accent:#2563EB">
    <div class="dc-top">
      <div class="dc-icon" style="background:#2563EB33;color:#2563EB">🧊</div>
    </div>
    <div class="dc-count">${(countsByKey.inventario||[]).length}</div>
    <div class="dc-label">Localizador Producto Almacén 3D</div>
  </div>`;

  // Tareas summary
  const tareas = (countsByKey.tareas || []).filter(t=>!t.completada);
  const hoy = new Date(); hoy.setHours(0,0,0,0);
  const vencidas=[], hoyList=[], proximas=[];
  tareas.forEach(t=>{
    if(!t.vencimiento){ proximas.push(t); return; }
    const v = new Date(t.vencimiento+'T00:00:00');
    if(v < hoy) vencidas.push(t);
    else if(v.getTime()===hoy.getTime()) hoyList.push(t);
    else proximas.push(t);
  });

  function taskRows(arr, dotColor){
    if(!arr.length) return '';
    return arr.slice(0,8).map(t=>`
      <div class="task-row">
        <span class="task-dot" style="background:${dotColor}"></span>
        <span class="task-desc">${esc(t.descripcion)}</span>
        <span class="task-date">${fmtDate(t.vencimiento)}</span>
      </div>`).join('');
  }

  let tasksHtml = '';
  if(!vencidas.length && !hoyList.length && !proximas.length){
    tasksHtml = '<div class="empty-note">No hay tareas pendientes. 🎉</div>';
  } else {
    if(vencidas.length) tasksHtml += `<div style="font-size:11.5px;font-weight:800;color:#DC2626;margin-bottom:4px;">⚠ VENCIDAS (${vencidas.length})</div>` + taskRows(vencidas,'#DC2626');
    if(hoyList.length) tasksHtml += `<div style="font-size:11.5px;font-weight:800;color:#B45309;margin:${vencidas.length?'14px':'0'} 0 4px;">📅 PARA HOY (${hoyList.length})</div>` + taskRows(hoyList,'#B45309');
    if(proximas.length) tasksHtml += `<div style="font-size:11.5px;font-weight:800;color:#2563EB;margin:${(vencidas.length||hoyList.length)?'14px':'0'} 0 4px;">⏳ PRÓXIMAS (${proximas.length})</div>` + taskRows(proximas,'#2563EB');
  }

  // Stock bajo / sin stock (Inventario ADTI + ISP juntos, con etiqueta de origen)
  const invListADTI = (countsByKey.inventario || []).map(it=>({...it, _inv:'inventario'}));
  const invListISP = (countsByKey.inventario_isp || []).map(it=>({...it, _inv:'inventario_isp'}));
  const invListANX = (countsByKey.inventario_anxanet || []).map(it=>({...it, _inv:'inventario_anxanet'}));
  const invListEXT = (countsByKey.inventario_ext || []).map(it=>({...it, _inv:'inventario_ext'}));
  const invListEXTB = (countsByKey.inventario_ext_base || []).map(it=>({...it, _inv:'inventario_ext_base'}));
  const invList = [...invListADTI, ...invListISP, ...invListANX, ...invListEXT, ...invListEXTB];
  const sinStock = invList.filter(it=> (Number(it.stock)||0) <= 0);
  const stockBajo = invList.filter(it=> { const s = Number(it.stock)||0; return s > 0 && s < 5; });
  _dashSinStock = sinStock; _dashStockBajo = stockBajo;
  const STOCK_ROW_LIMIT = 4;
  function origenTag(it){
    if(it._inv==='inventario_ext') return `<span class="cat-tag" style="background:#D9770633;color:#B45309;margin-left:6px;">EXT·CLIENTE</span>`;
    if(it._inv==='inventario_ext_base') return `<span class="cat-tag" style="background:#0F766E33;color:#0F766E;margin-left:6px;">EXT·BASE</span>`;
    return it._inv==='inventario_isp' ? `<span class="cat-tag" style="background:#0891B233;color:#0E7490;margin-left:6px;">ISP</span>` : (it._inv==='inventario_anxanet' ? `<span class="cat-tag" style="background:#E11D4833;color:#BE123C;margin-left:6px;">ANXANET</span>` : '');
  }
  function stockRows(arr){
    const shown = arr.slice(0, STOCK_ROW_LIMIT);
    const rest = arr.length - shown.length;
    let html = shown.map(it=>`
      <div class="task-row" style="cursor:pointer;" data-goto-inv="${esc(it.id)}" data-goto-inv-modulo="${it._inv}">
        <span class="task-dot" style="background:${(Number(it.stock)||0)<=0?'#E11D48':'#D97706'}"></span>
        <span class="task-desc">${esc(it.nombre||it.codigo||'—')} ${it.categoria?`<span class="cat-tag" style="${catTagStyle(it.categoria)}margin-left:6px;">${esc(it.categoria)}</span>`:''}${origenTag(it)}</span>
        <span class="task-date mono">${Number(it.stock)||0} ud.</span>
      </div>`).join('');
    if(rest > 0) html += `<div class="task-row task-more" data-open-stock-modal="1">+${rest} más — ver todos</div>`;
    return html;
  }
  let stockHtml = '';
  if(!sinStock.length && !stockBajo.length){
    stockHtml = '<div class="empty-note">Todo el inventario tiene stock suficiente. ✅</div>';
  } else {
    if(sinStock.length) stockHtml += `<div style="font-size:11.5px;font-weight:800;color:#E11D48;margin-bottom:4px;">⛔ SIN STOCK (${sinStock.length})</div>` + stockRows(sinStock);
    if(stockBajo.length) stockHtml += `<div style="font-size:11.5px;font-weight:800;color:#D97706;margin:${sinStock.length?'14px':'0'} 0 4px;">⚠ STOCK BAJO (${stockBajo.length})</div>` + stockRows(stockBajo);
  }
  const stockSectionAction = (sinStock.length + stockBajo.length) > 0
    ? `<button class="section-action" data-open-stock-modal="1">👁 Ver todos (${sinStock.length + stockBajo.length})</button>` : '';

  // Productos en Recepción (zona aparte, aún sin estantería asignada) — ADTI + ISP
  const enRecepcion = invList.filter(it=> esUbicacionRecepcion(it.ubicacion));
  let recepcionHtml = '';
  if(!enRecepcion.length){
    recepcionHtml = '<div class="empty-note">No hay productos en Recepción ahora mismo.</div>';
  } else {
    recepcionHtml = enRecepcion.slice(0,6).map(it=>`
      <div class="task-row" style="cursor:pointer;" data-goto-inv="${esc(it.id)}" data-goto-inv-modulo="${it._inv}">
        <span class="task-dot" style="background:#4F46E5"></span>
        <span class="task-desc">${esc(it.nombre||it.codigo||'—')} ${it.categoria?`<span class="cat-tag" style="${catTagStyle(it.categoria)}margin-left:6px;">${esc(it.categoria)}</span>`:''}${origenTag(it)}</span>
        <span class="task-date mono">${Number(it.stock)||0} ud.</span>
      </div>`).join('');
    if(enRecepcion.length > 6) recepcionHtml += `<div class="task-row task-more" data-goto="inventario">+${enRecepcion.length-6} más → ver en Inventario</div>`;
  }

  // Equipos de Ciclo de Vida Hardware con horizonte urgente que todavía
  // siguen "Pendiente" — se calcula según el AÑO ACTUAL, no con años fijos
  // escritos a mano, para que se vaya actualizando solo con el tiempo: se
  // considera urgente el año en curso y el siguiente (p.ej. en 2026 son
  // "2026-27" y "2027-28"; llegado 2028, pasarían a ser "2028-29" y
  // "2029-30" sin tener que tocar el código).
  function _horizonteEsUrgente(horizonte){
    const m = /(\d{4})/.exec(String(horizonte||''));
    if(!m) return false; // horizontes sin año (p.ej. "Sin urgencia") no cuentan como urgentes
    const anioInicio = parseInt(m[1], 10);
    const anioActual = new Date().getFullYear();
    return anioInicio <= anioActual + 1;
  }
  const ciclovidaList = countsByKey.ciclovida || [];
  const ciclovidaUrgentes = ciclovidaList.filter(it =>
    _horizonteEsUrgente(it.horizonte) &&
    (it.estadoRenovacion || 'Pendiente') === 'Pendiente'
  );
  let ciclovidaHtml = '';
  if(!ciclovidaUrgentes.length){
    ciclovidaHtml = '<div class="empty-note">No hay equipos urgentes pendientes de gestionar. ✅</div>';
  } else {
    const anioActual = new Date().getFullYear();
    ciclovidaHtml = ciclovidaUrgentes.slice(0,6).map(it=>{
      const m = /(\d{4})/.exec(String(it.horizonte||''));
      const esEsteAnio = m && parseInt(m[1],10) <= anioActual;
      const colorHor = esEsteAnio ? '#E11D48' : '#D97706';
      return `
      <div class="task-row" style="cursor:pointer;" data-goto-ciclovida="${esc(it.id)}">
        <span class="task-dot" style="background:${colorHor}"></span>
        <span class="task-desc">${esc(it.nombre||'—')} ${it.categoria?`<span class="cat-tag" style="${catTagStyle(it.categoria)}margin-left:6px;">${esc(it.categoria)}</span>`:''}</span>
        <span class="task-date mono">${esc(it.horizonte||'')}</span>
      </div>`;
    }).join('');
    if(ciclovidaUrgentes.length > 6) ciclovidaHtml += `<div class="task-row task-more" data-goto="ciclovida">+${ciclovidaUrgentes.length-6} más → ver en Ciclo de Vida</div>`;
  }

  // Movimientos de Almacén Salida/Entradas con cantidad puesta pero sin
  // producto enlazado a Inventario — para no perderlos de vista, ya que
  // sin ese enlace el stock no se está moviendo de verdad.
  const almacenList = (countsByKey.almacen || []).map(it=>({...it, _modulo:'almacen'}));
  const transportistaList = (countsByKey.transportista || []).map(it=>({...it, _modulo:'transportista'}));
  const sinEnlazarTotal = [...almacenList, ...transportistaList].filter(it=> !it.productoId && (Number(it.cantidad)||0) > 0);
  let sinEnlazarHtml = '';
  if(!sinEnlazarTotal.length){
    sinEnlazarHtml = '<div class="empty-note">Todos los movimientos con cantidad tienen su producto enlazado. ✅</div>';
  } else {
    sinEnlazarHtml = sinEnlazarTotal.slice(0,6).map(it=>{
      const label = it._modulo === 'almacen' ? (it.contenido || it.ubicacion || '—') : (it.nombre || '—');
      const moduloLabel = it._modulo === 'almacen' ? 'Almacén Salida' : 'Almacén Entradas';
      return `
      <div class="task-row" style="cursor:pointer;" data-goto-movimiento="${esc(it.id)}" data-goto-movimiento-modulo="${it._modulo}">
        <span class="task-dot" style="background:#D97706"></span>
        <span class="task-desc">${esc(label)} <span style="color:var(--text-faint);font-size:11.5px;">— ${moduloLabel}</span></span>
        <span class="task-date mono">${Number(it.cantidad)||0} ud.</span>
      </div>`;
    }).join('');
    if(sinEnlazarTotal.length > 6) sinEnlazarHtml += `<div class="task-row task-more" data-goto="almacen">+${sinEnlazarTotal.length-6} más → ver en Almacén</div>`;
  }

  // Posibles duplicados en Inventario ADTI/ISP — mismo criterio que el
  // botón "Eliminar duplicados", pero solo para avisar, sin borrar nada.
  const dupADTI = _contarPosiblesDuplicados(countsByKey.inventario || []);
  const dupISP = _contarPosiblesDuplicados(countsByKey.inventario_isp || []);
  const dupANX = _contarPosiblesDuplicados(countsByKey.inventario_anxanet || []);
  const dupTotal = dupADTI + dupISP + dupANX;
  let dupHtml = '';
  if(!dupTotal){
    dupHtml = '<div class="empty-note">No se han detectado duplicados en Inventario. ✅</div>';
  } else {
    const partes = [];
    if(dupADTI) partes.push(`<div class="task-row" style="cursor:pointer;" data-goto-dedup="inventario"><span class="task-dot" style="background:#D97706"></span><span class="task-desc">Inventario ADTI</span><span class="task-date mono">${dupADTI} posible${dupADTI===1?'':'s'}</span></div>`);
    if(dupISP) partes.push(`<div class="task-row" style="cursor:pointer;" data-goto-dedup="inventario_isp"><span class="task-dot" style="background:#D97706"></span><span class="task-desc">Inventario ISP</span><span class="task-date mono">${dupISP} posible${dupISP===1?'':'s'}</span></div>`);
    if(dupANX) partes.push(`<div class="task-row" style="cursor:pointer;" data-goto-dedup="inventario_anxanet"><span class="task-dot" style="background:#D97706"></span><span class="task-desc">Inventario ANXANET</span><span class="task-date mono">${dupANX} posible${dupANX===1?'':'s'}</span></div>`);
    dupHtml = partes.join('');
  }

  // Vehículos con ITV o seguro vencido, o a punto de vencer (30 días).
  const vehiculosList = countsByKey.vehiculos || [];
  function _diasHasta(s){
    if(!s) return null;
    const d = new Date(s+'T00:00:00');
    if(isNaN(d)) return null;
    const hoy = new Date(); hoy.setHours(0,0,0,0);
    return Math.round((d - hoy) / 86400000);
  }
  const vehiculosAviso = [];
  vehiculosList.forEach(v=>{
    const diasItv = _diasHasta(v.itv);
    const diasSeguro = _diasHasta(v.seguro);
    if(diasItv !== null && diasItv <= 30) vehiculosAviso.push({v, tipo:'ITV', dias:diasItv});
    if(diasSeguro !== null && diasSeguro <= 30) vehiculosAviso.push({v, tipo:'Seguro', dias:diasSeguro});
  });
  vehiculosAviso.sort((a,b)=>a.dias-b.dias);
  let vehiculosHtml = '';
  if(!vehiculosAviso.length){
    vehiculosHtml = '<div class="empty-note">Ningún vehículo con ITV o seguro a punto de vencer. ✅</div>';
  } else {
    vehiculosHtml = vehiculosAviso.slice(0,6).map(({v,tipo,dias})=>{
      const color = dias < 0 ? '#E11D48' : '#D97706';
      const texto = dias < 0 ? `${tipo} vencida hace ${Math.abs(dias)} días` : `${tipo} en ${dias} días`;
      return `<div class="task-row" style="cursor:pointer;" data-goto-vehiculo="${esc(v.id)}">
        <span class="task-dot" style="background:${color}"></span>
        <span class="task-desc">${esc(v.matricula||'—')} ${v.marca?`<span style="color:var(--text-faint);font-size:11.5px;">— ${esc(v.marca)} ${esc(v.modelo||'')}</span>`:''}</span>
        <span class="task-date mono" style="color:${color};">${texto}</span>
      </div>`;
    }).join('');
    if(vehiculosAviso.length > 6) vehiculosHtml += `<div class="task-row task-more" data-goto="vehiculos">+${vehiculosAviso.length-6} más → ver en Vehículos</div>`;
  }

  const agendaPanelHtml = agendaProximas.length ? agendaProximas.slice(0,5).map(a=>{
    const esHoy = a.fecha === hoyStr;
    return `<div class="task-row" data-goto-edit="agenda::${a.id}" style="cursor:pointer;">
      <span class="task-dot" style="background:${esHoy?'#DB2777':'#64748B'};"></span>
      <span class="task-desc"><b>${esHoy?'HOY':fmtDate(a.fecha)}</b>${a.hora?' · '+esc(a.hora):''} — ${esc(a.titulo)}${a.lugar?` <span style="color:var(--text-faint);">(${esc(a.lugar)})</span>`:''}</span>
    </div>`;
  }).join('') : '<div class="empty-note">No hay ninguna cita próxima apuntada.</div>';
  c.innerHTML = `
    <div class="agenda-destacada">
      <div class="dash-section-title" style="margin-top:0;">📅 Agenda ${agendaVencidas.length ? `· <span style="color:#D97706;font-weight:600;">${agendaVencidas.length} vencida${agendaVencidas.length===1?'':'s'} sin marcar</span>` : ''} <button class="section-action" id="agenda-nueva-btn">+ Nueva cita</button></div>
      <div class="tasks-panel tasks-panel-compact">${agendaPanelHtml}</div>
    </div>
    <div class="welcome-banner">
      <div class="wb-text">
        <div class="wb-title">Bienvenido, ${esc(currentUser||'')}</div>
        <div class="wb-sub">Resumen general · datos guardados en este navegador</div>
      </div>
      <div class="wb-badge">GA</div>
    </div>
    ${kpiHtml}
    <div class="dash-grid">${cards}</div>
    <div class="dash-section-title">📥 En Recepción <button class="section-action" data-goto="inventario">Ir a Inventario</button></div>
    <div class="tasks-panel tasks-panel-compact">${recepcionHtml}</div>

    <div class="dash-section-title">Stock bajo / sin stock ${stockSectionAction}</div>
    <div class="tasks-panel tasks-panel-compact" id="dash-stock-panel">${stockHtml}</div>

    <div class="dash-section-title">🔌 Ciclo de vida hardware — urgentes pendientes <button class="section-action" data-goto="ciclovida">Ir a Ciclo de Vida</button></div>
    <div class="tasks-panel tasks-panel-compact">${ciclovidaHtml}</div>

    <div class="dash-section-title">🔍 Movimientos sin producto enlazado <button class="section-action" data-goto="almacen">Ir a Almacén</button></div>
    <div class="tasks-panel tasks-panel-compact">${sinEnlazarHtml}</div>

    <div class="dash-section-title">🧹 Posibles duplicados en Inventario</div>
    <div class="tasks-panel tasks-panel-compact">${dupHtml}</div>

    <div class="dash-section-title">🚗 ITV / seguro próximos a vencer <button class="section-action" data-goto="vehiculos">Ir a Vehículos</button></div>
    <div class="tasks-panel tasks-panel-compact">${vehiculosHtml}</div>

    <div class="dash-section-title">Tareas pendientes</div>
    <div class="tasks-panel">${tasksHtml}</div>

    <div class="dash-section-title">Copia de seguridad</div>
    <div class="backup-panel">
      <div class="bp-text">
        Exporta <b>todos</b> los módulos (Principal, Módulos y Fibra Óptica) a un único archivo JSON,
        o importa un archivo para restaurar o cargar datos de golpe en todo el sitio.
      </div>
      <div class="backup-actions">
        <button class="btn btn-ghost" id="import-all-btn">⬆️ Importar todo (JSON)</button>
        <button class="btn btn-primary" id="export-all-btn">⬇️ Exportar todo (JSON)</button>
      </div>
    </div>
  `;
  c.querySelectorAll('.dash-card[data-goto]').forEach(card=>{
    card.addEventListener('click', ()=> navigateTo(card.dataset.goto));
  });
  c.querySelectorAll('[data-goto-edit]').forEach(row=>{
    row.addEventListener('click', async ()=>{
      const [modulo, id] = row.dataset.gotoEdit.split('::');
      await navigateTo(modulo);
      openForm(modulo, id);
    });
  });
  const agendaNuevaBtn = document.getElementById('agenda-nueva-btn');
  if(agendaNuevaBtn) agendaNuevaBtn.addEventListener('click', async ()=>{
    await navigateTo('agenda');
    openForm('agenda', null);
  });
  const resumenFibraCard = c.querySelector('[data-fibra-resumen-card]');
  if(resumenFibraCard) resumenFibraCard.addEventListener('click', async ()=>{
    const { sinClasificar } = await _contarResumenFibraGlobal();
    const opciones = [
      {value:'fibra', label:'🧵 Latiguillos'},
      {value:'pigtails', label:'🪢 Pigtails, Conectores, Atenuadores'},
      {value:'cablesred', label:'🖧 Cable de Red'},
    ];
    if(sinClasificar > 0) opciones.unshift({value:'sinclasificar', label:`⚠️ Ver todo pendiente (${sinClasificar})`});
    const elegido = await askChoice('🧵 Fibra Óptica', '¿Adónde quieres ir?', opciones);
    if(!elegido) return;
    if(elegido === 'sinclasificar') mostrarSinClasificarTodo();
    else navigateTo(elegido);
  });
  c.querySelectorAll('[data-goto-inv]').forEach(row=>{
    row.addEventListener('click', async ()=>{
      const modulo = (esInventarioKey(row.dataset.gotoInvModulo) ? row.dataset.gotoInvModulo : 'inventario');
      await navigateTo(modulo);
      openForm(modulo, row.dataset.gotoInv);
    });
  });
  c.querySelectorAll('[data-goto-ciclovida]').forEach(row=>{
    row.addEventListener('click', async ()=>{
      await navigateTo('ciclovida');
      openForm('ciclovida', row.dataset.gotoCiclovida);
    });
  });
  c.querySelectorAll('[data-goto-movimiento]').forEach(row=>{
    row.addEventListener('click', async ()=>{
      const modulo = row.dataset.gotoMovimientoModulo;
      await navigateTo(modulo);
      openForm(modulo, row.dataset.gotoMovimiento);
    });
  });
  c.querySelectorAll('[data-goto-dedup]').forEach(row=>{
    row.addEventListener('click', async ()=>{
      const modulo = row.dataset.gotoDedup;
      await navigateTo(modulo);
      const btn = document.getElementById('inv-dedup-btn');
      if(btn) btn.click();
    });
  });
  c.querySelectorAll('[data-goto-vehiculo]').forEach(row=>{
    row.addEventListener('click', async ()=>{
      await navigateTo('vehiculos');
      openForm('vehiculos', row.dataset.gotoVehiculo);
    });
  });
  c.querySelectorAll('[data-open-stock-modal]').forEach(el=>{
    el.addEventListener('click', openStockAlertModal);
  });
  c.querySelectorAll('.dash-section-title [data-goto], .task-more[data-goto]').forEach(el=>{
    el.addEventListener('click', ()=> navigateTo(el.dataset.goto));
  });
  document.getElementById('export-all-btn').addEventListener('click', exportAllJSON);
  document.getElementById('import-all-btn').addEventListener('click', ()=> triggerImport('all', null));
}

/* Ventana con el listado COMPLETO de productos sin stock / con stock bajo
   (a diferencia del panel del dashboard, que solo muestra unos pocos para
   no ocupar toda la pantalla). Cada fila abre directamente su ficha. */
function openStockAlertModal(){
  const box = document.getElementById('modal-box-2');
  function origenTag(it){
    if(it._inv==='inventario_ext') return `<span class="cat-tag" style="background:#D9770633;color:#B45309;margin-left:6px;">EXT·CLIENTE</span>`;
    if(it._inv==='inventario_ext_base') return `<span class="cat-tag" style="background:#0F766E33;color:#0F766E;margin-left:6px;">EXT·BASE</span>`;
    return it._inv==='inventario_isp' ? `<span class="cat-tag" style="background:#0891B233;color:#0E7490;margin-left:6px;">ISP</span>` : (it._inv==='inventario_anxanet' ? `<span class="cat-tag" style="background:#E11D4833;color:#BE123C;margin-left:6px;">ANXANET</span>` : '');
  }
  function rows(arr, dotColor){
    if(!arr.length) return '';
    return arr.map(it=>`
      <div class="task-row" style="cursor:pointer;" data-stockmodal-item="${esc(it.id)}" data-stockmodal-modulo="${it._inv}">
        <span class="task-dot" style="background:${dotColor}"></span>
        <span class="task-desc">${esc(it.nombre||it.codigo||'—')} ${it.categoria?`<span class="cat-tag" style="${catTagStyle(it.categoria)}margin-left:6px;">${esc(it.categoria)}</span>`:''}${origenTag(it)}</span>
        <span class="task-date mono">${Number(it.stock)||0} ud.</span>
      </div>`).join('');
  }
  let body = '';
  if(_dashSinStock.length) body += `<div style="font-size:11.5px;font-weight:800;color:#E11D48;margin-bottom:4px;">⛔ SIN STOCK (${_dashSinStock.length})</div>` + rows(_dashSinStock,'#E11D48');
  if(_dashStockBajo.length) body += `<div style="font-size:11.5px;font-weight:800;color:#D97706;margin:${_dashSinStock.length?'16px':'0'} 0 4px;">⚠ STOCK BAJO (${_dashStockBajo.length})</div>` + rows(_dashStockBajo,'#D97706');
  if(!body) body = '<div class="empty-note">Todo el inventario tiene stock suficiente. ✅</div>';

  box.innerHTML = `
    <button class="modal-x-close" id="stockmodal-close">✕</button>
    <h2>📦 Stock bajo / sin stock</h2>
    <div class="modal-actions" style="justify-content:flex-start;margin:-8px 0 16px;">
      <button class="btn btn-ghost btn-sm" id="stockmodal-xlsx">📗 Excel</button>
      <button class="btn btn-ghost btn-sm" id="stockmodal-pdf">📄 PDF</button>
      <button class="btn btn-primary btn-sm" id="stockmodal-reorder">🛒 Lista de reposición</button>
    </div>
    <div class="tasks-panel" style="max-height:50vh;overflow-y:auto;box-shadow:none;border:none;padding:0;">${body}</div>
  `;
  document.getElementById('modal-overlay-2').classList.add('active');
  box.scrollTop = 0;
  document.getElementById('stockmodal-close').addEventListener('click', ()=> closeModal('modal-overlay-2'));
  document.getElementById('stockmodal-xlsx').addEventListener('click', exportStockAlertExcel);
  document.getElementById('stockmodal-pdf').addEventListener('click', exportStockAlertPDF);
  document.getElementById('stockmodal-reorder').addEventListener('click', openReorderModal);
  box.querySelectorAll('[data-stockmodal-item]').forEach(row=>{
    row.addEventListener('click', async ()=>{
      closeModal('modal-overlay-2');
      const modulo = (esInventarioKey(row.dataset.stockmodalModulo) ? row.dataset.stockmodalModulo : 'inventario');
      await navigateTo(modulo);
      openForm(modulo, row.dataset.stockmodalItem);
    });
  });
}

/* ============================================================
   GENERIC MODULE RENDER (table + CRUD)
   ============================================================ */
let moduleSearch = {};
let inventarioCategoryFilter = {inventario:'', inventario_isp:'', inventario_anxanet:'', inventario_ext:'', inventario_ext_base:''};
let ciclovidaVista = 'lista'; // 'lista' | 'documento'
let fibraVista = localStorage.getItem('ui_fibraVista') || 'lista'; // 'lista' | 'matriz'
