/* 11-recepcion.js — Módulo de Recepción (productos recién llegados)
   (parte de la suite; se carga en orden junto al resto de js/*.js) */
/* ============================================================
   RECEPCIÓN — zona aparte para productos que acaban de llegar o
   están a punto de salir, antes de asignarles su estantería
   definitiva. Se guarda como una Ubicación especial ("Recepción"),
   recordando la ubicación anterior para poder devolverlos a su sitio.
   ============================================================ */
function esUbicacionRecepcion(ubicacion){
  const u = String(ubicacion||'').trim().toLowerCase();
  return u === 'recepción' || u === 'recepcion';
}
async function toggleRecepcion(id, key){
  key = key || 'inventario';
  const list = await getList(key);
  const item = list.find(x=>x.id===id);
  if(!item) return;
  if(esUbicacionRecepcion(item.ubicacion)){
    item.ubicacion = item._ubicacionAnterior || '';
    delete item._ubicacionAnterior;
    toast('📤 Producto sacado de Recepción');
  } else {
    item._ubicacionAnterior = item.ubicacion || '';
    item.ubicacion = 'Recepción';
    toast('📥 Producto movido a Recepción');
  }
  await saveList(key, list);
  if(currentPage===key) refreshModuleTable(key);
  if(currentPage==='dashboard') renderDashboard();
}

/* Abre el formulario de "Nuevo" precargado con los datos de otro registro,
   para dar de alta algo muy parecido sin rellenar todo desde cero. */
/* Como askYesNo, pero con varios botones a elegir en vez de solo Sí/No.
   Devuelve el "value" del botón elegido, o null si se cancela. */
function askChoice(title, message, options){
  return new Promise(resolve=>{
    let resolved = false;
    function finish(val){ if(resolved) return; resolved = true; resolve(val); }
    const box = document.getElementById('modal-box-2');
    box.innerHTML = `
      <h2>${title}</h2>
      <p style="color:var(--text-dim);font-size:13.5px;">${message}</p>
      <div class="modal-actions" style="flex-wrap:wrap;">
        ${options.map(o=>`<button class="btn btn-primary" data-choice="${esc(o.value)}">${o.label}</button>`).join('')}
        <button class="btn btn-ghost" id="ask-choice-cancel">Cancelar</button>
      </div>
    `;
    document.getElementById('modal-overlay-2').classList.add('active');
    box.scrollTop = 0;
    pendingOverlay2Cancel = ()=> finish(null);
    box.querySelectorAll('[data-choice]').forEach(btn=>{
      btn.addEventListener('click', ()=>{ finish(btn.getAttribute('data-choice')); closeModal('modal-overlay-2'); });
    });
    document.getElementById('ask-choice-cancel').addEventListener('click', ()=>{ finish(null); closeModal('modal-overlay-2'); });
  });
}
/* Al pulsar el enlace de un producto encontrado en Ciclo de Vida (columna
   "Ubicación y stock"), en vez de ir directo a editarlo, se pregunta qué
   se quiere hacer: ver/editar el producto en Inventario, o registrar
   directamente una salida de almacén de ese mismo producto. */
/* Cuando se abre el formulario de Inventario/Almacén "encima" de Ciclo de
   Vida (sin navegar fuera de esa página), esto detecta el momento en que
   se cierra ese formulario (al guardar o al cancelar) y refresca la tabla
   de Ciclo de Vida — por si el stock cambió y hay que actualizar los
   colores verde/rojo o la columna de ubicación. */
function _refrescarCiclovidaAlCerrarModal(){
  const overlay = document.getElementById('modal-overlay');
  if(!overlay) return;
  const observer = new MutationObserver(()=>{
    if(!overlay.classList.contains('active')){
      observer.disconnect();
      if(currentPage === 'ciclovida' && ciclovidaVista === 'lista') refreshModuleTable('ciclovida');
    }
  });
  observer.observe(overlay, { attributes: true, attributeFilter: ['class'] });
}
/* Muestra el producto (o productos parecidos) que coincidan con la
   búsqueda, en una ventana encima — sin salir de la página en la que se
   esté (p.ej. Ciclo de Vida). Cada resultado tiene su propio botón para
   editarlo, que a su vez se abre encima de esto sin cerrar nada. */
async function mostrarProductoEnVentana(modulo, terminoBuscar){
  const list = await getList(modulo);
  const q = String(terminoBuscar||'').trim().toLowerCase();
  const m = MODULES[modulo];
  const resultados = q
    ? list.filter(item => m.search.some(f=> String(item[f]||'').toLowerCase().includes(q)))
    : [];
  const box = document.getElementById('modal-box-2');
  box.dataset.vista = 'verprod';
  box.innerHTML = `
    <button class="modal-x-close" id="verprod-close">✕</button>
    <h2>👁️ ${esc(m.label)}</h2>
    <p style="color:var(--text-dim);font-size:13px;margin:-6px 0 14px;">
      ${resultados.length} resultado${resultados.length===1?'':'s'} para "${esc(terminoBuscar||'')}".
    </p>
    <div class="tasks-panel" style="max-height:50vh;overflow-y:auto;box-shadow:none;border:1px solid var(--border);padding:4px;">
      ${resultados.length ? resultados.map(p=>{
        const stock = Number(p.stock)||0;
        const badge = stock<=0 ? '<span class="badge badge-red">0 ud.</span>' : (stock<5 ? `<span class="badge badge-amber">${stock} ud.</span>` : `<span class="badge badge-green">${stock} ud.</span>`);
        return `<div class="task-row" style="cursor:pointer;" data-verprod-editar="${esc(p.id)}">
          <span class="task-desc">${esc(p.nombre||'—')} <span style="color:var(--text-faint);font-size:11.5px;">— ${esc(p.ubicacion||'sin ubicación')}</span></span>
          <span class="task-date mono">${badge}</span>
        </div>`;
      }).join('') : '<div class="empty-note">No se ha encontrado nada.</div>'}
    </div>
  `;
  document.getElementById('modal-overlay-2').classList.add('active');
  box.scrollTop = 0;
  document.getElementById('verprod-close').addEventListener('click', ()=> closeModal('modal-overlay-2'));
  box.querySelectorAll('[data-verprod-editar]').forEach(row=>{
    row.addEventListener('click', ()=>{
      openForm(modulo, row.dataset.verprodEditar, { skipRender: true });
      _refrescarCiclovidaAlCerrarModal();
    });
  });
}
/* Ventana con una etiqueta imprimible: código QR (que al escanearlo abre
   esta misma ficha directamente, sin buscarla a mano) + nombre + código,
   pensada para pegar en la balda física. Funciona igual desde un archivo
   local (file://) que desde un servidor — el enlace lleva la ruta actual
   más "?abrir=modulo:id", que la app reconoce sola al cargar. */
/* Copia un producto de Inventario ADTI a ISP (o al revés) como un registro
   NUEVO en el otro inventario, con todos sus campos — nombre, Dolibar,
   modelo, categoría, ubicación, etc. — para no tener que volver a
   escribirlo a mano cuando el mismo artículo hace falta en los dos sitios.
   Se pide confirmación antes, mostrando a dónde va y qué campos lleva. El
   producto original no se toca ni se borra, se queda igual en su
   inventario de siempre — esto solo AÑADE uno nuevo en el otro. */
async function copiarProductoAOtroInventario(id, moduloOrigen, moduloDestinoElegido){
  const _nom = k=> (MODULES[k] && MODULES[k].label || k).replace(/^Inventario /,'');
  let moduloDestino = moduloDestinoElegido;
  if(!moduloDestino){
    const otros = INVENTARIO_KEYS.filter(k=> k !== moduloOrigen);
    if(otros.length === 1) moduloDestino = otros[0];
    else {
      moduloDestino = await askChoice('¿A qué inventario lo copias?', 'Elige el inventario de destino.',
        otros.map(k=> ({value:k, label: MODULES[k].icon+' '+MODULES[k].label})));
      if(!moduloDestino) return;
    }
  }
  const nombreOrigen = _nom(moduloOrigen);
  const nombreDestino = _nom(moduloDestino);
  const listaOrigen = await getList(moduloOrigen);
  const item = listaOrigen.find(x=> x.id === id);
  if(!item){ toast('No se ha encontrado ese producto.', '⚠️'); return; }
  const dolibarTxt = item.equivalencia ? `, Wingest "${item.equivalencia}"` : ' (sin Wingest puesto)';
  const ok = await askYesNo(
    '📋 Copiar a Inventario ' + nombreDestino,
    `Se creará un producto nuevo en Inventario ${nombreDestino} con los mismos datos que "${esc(item.nombre||'—')}"${esc(dolibarTxt)} — el original en ${nombreOrigen} no se toca. ¿Copiar?`,
    'Sí, copiar', 'Cancelar'
  );
  if(!ok) return;
  const listaDestino = await getList(moduloDestino);
  const copia = { ...item, id: 'inv_' + Date.now() + '_' + Math.random().toString(36).slice(2,7) };
  listaDestino.push(copia);
  const guardadoOk = await saveList(moduloDestino, listaDestino);
  if(guardadoOk){
    toast(`✓ Copiado a Inventario ${nombreDestino}`);
  }
}
async function mostrarEtiquetaQR(modulo, id){
  const list = await getList(modulo);
  const item = list.find(x=> x.id === id);
  if(!item){ toast('No se ha encontrado ese registro.', '⚠️'); return; }
  const m = MODULES[modulo];
  const nombre = item.nombre || item.referencia || item.matricula || item.codigo || '(sin nombre)';
  const codigo = item.codigo || '';

  // Si el archivo se ha abierto directamente desde el ordenador (file://),
  // el QR generado apuntaría a esa misma ruta local — que no existe en el
  // móvil, así que al escanearlo no pasa nada. Para que el QR funcione de
  // verdad, el archivo tiene que estar accesible por red (subido al mismo
  // sitio que el servidor de datos, o abierto desde una carpeta compartida
  // por HTTP), no solo abierto localmente con doble clic. Esta comprobación
  // va ANTES de exigir la librería de QR — así el aviso se ve igual aunque
  // esa librería no llegara a cargar (no hace falta para mostrar el aviso).
  const esArchivoLocal = location.protocol === 'file:';
  if(!esArchivoLocal && typeof QRCode === 'undefined'){ toast('No se pudo cargar el generador de QR (revisa tu conexión a internet)', '⚠️'); return; }
  const url = esArchivoLocal ? '' : (location.origin + location.pathname + '?abrir=' + encodeURIComponent(modulo) + ':' + encodeURIComponent(id));


}
/* Busca el producto (por id, en el módulo de Inventario indicado — ADTI o
   ISP), y abre el Localizador Almacén 3D con ese producto ya preparado
   para buscarse en cuanto cargue el visor: se rellena su buscador interno
   con el código (o el nombre, si no hay código) y, si hace falta, con el
   término adicional que se pase (terminoBuscar). El propio visor 3D es
   quien, a partir del campo "ubicación" del producto, decide dónde
   colocar la marca (incluye ya soporte para ubicaciones "ALMACEN EXT ##"). */
async function localizarProductoEn3D(productoId, modulo, terminoBuscar){
  let prod = null;
  try{
    const lista = await getList(modulo);
    prod = lista.find(x=> x.id === productoId);
  }catch(e){ /* se trata igual que "no encontrado" abajo */ }
  if(!prod){
    toast('⚠️ No se puede buscar en el Almacén 3D: no se encuentra este producto en Inventario.', '⚠️', 8000);
    return;
  }
  if(!prod.ubicacion || !prod.ubicacion.trim()){
    toast('⚠️ Este producto no tiene ninguna ubicación guardada, así que el Almacén 3D no puede localizarlo — añade una ubicación en su ficha (p.ej. "ALMACEN EXT 12").', '⚠️', 8000);
  }
  _almacen3dBusquedaPendiente = {
    codigo: prod.codigo || '',
    texto: prod.codigo || terminoBuscar || prod.nombre || ''
  };
  await navigateTo('almacen3d');
}
/* Igual que localizarProductoEn3D, pero para una línea de Almacén Entradas
   o Salida — aquí el "producto" no es la propia fila, sino lo que apunte su
   campo "Producto de Inventario" (productoId + inventarioTipo). Si esa
   línea todavía no está enlazada a ningún producto de Inventario (habitual
   en una entrada de un producto nuevo que aún no se ha dado de alta), no
   hay nada que buscar en 3D — se avisa en vez de abrir el visor vacío. */
async function localizarMovimientoEn3D(movimientoId, moduloMovimiento){
  let mov = null;
  try{
    const lista = await getList(moduloMovimiento);
    mov = lista.find(x=> x.id === movimientoId);
  }catch(e){ /* si falla la lectura, se trata igual que "sin enlazar" abajo */ }
  if(!mov || !mov.productoId){
    toast('⚠️ No se puede buscar en el Almacén 3D: esta línea todavía no está enlazada a ningún producto de Inventario — añádelo al Inventario primero (o elígelo en el campo "Producto de Inventario").', '⚠️', 8000);
    return;
  }
  const invKey = _inventarioKeyFromTipo(mov.inventarioTipo);
  const terminoBuscar = mov.nombre || mov.contenido || null;
  await localizarProductoEn3D(mov.productoId, invKey, terminoBuscar);
}
async function abrirAccionesProductoDesdeCiclovida(productoId, modulo, terminoDocumento, terminoBuscar){
  const opciones = [
    {value:'ver', label:'👁️ Ver en Inventario'},
    {value:'editar', label:'✏️ Editar en Inventario'},
    {value:'salida', label:'📤 Dar salida a este producto'},
    {value:'3d', label:'🧊 Localizador Producto Almacén 3D'},
  ];
  if(terminoDocumento) opciones.push({value:'doc', label:'📄 Buscar en el documento original'});
  const elegido = await askChoice(
    '¿Qué quieres hacer con este producto?',
    'Puedes ver el producto en la lista de Inventario, editarlo directamente, registrar una salida de almacén, localizarlo en el almacén 3D, o buscar este modelo en el documento original del plan.',
    opciones
  );
  if(!elegido) return;
  if(elegido === 'ver'){
    mostrarProductoEnVentana(modulo, terminoBuscar);
  } else if(elegido === 'editar'){
    // No hace falta salir de Ciclo de Vida para esto — el formulario se
    // abre como ventana encima, y al cerrarlo se sigue viendo la lista de
    // Ciclo de Vida de siempre (actualizada, por si algo cambió). Con
    // skipRender:true se evita que al guardar cambie la página visible al
    // módulo de Inventario/Almacén.
    openForm(modulo, productoId, { skipRender: true });
    _refrescarCiclovidaAlCerrarModal();
  } else if(elegido === 'salida'){
    openForm('almacen', null, {
      prefill: {
        productoId: productoId,
        inventarioTipo: _tipoFromInventarioKey(modulo)
      },
      skipRender: true,
    });
    _refrescarCiclovidaAlCerrarModal();
  } else if(elegido === '3d'){
    await localizarProductoEn3D(productoId, modulo, terminoBuscar);
  } else if(elegido === 'doc'){
    ciclovidaVista = 'documento';
    await navigateTo('ciclovida');
    setTimeout(()=>{
      const input = document.getElementById('ciclovida-doc-search');
      if(!input) return;
      input.value = terminoDocumento;
      input.dispatchEvent(new Event('input', {bubbles:true}));
    }, 150);
  }
}
/* Menú "⋯" compartido por todas las filas de todas las tablas — construye
   sobre la marcha las opciones que apliquen a este módulo en concreto
   (Duplicar siempre; Localizar en 3D y Etiqueta QR según el módulo; Copiar
   al otro inventario solo en Inventario ADTI/ISP), lo posiciona junto al
   botón que se ha pulsado, y lo muestra. Un solo menú reutilizado para
   todas las filas, en vez de uno por fila — así no se llena el documento
   de cientos de menús ocultos en tablas grandes. */
function toggleRowActionsMenu(btn){
  const menu = document.getElementById('row-actions-menu');
  const key = btn.dataset.rowMenuKey;
  const id = btn.dataset.rowMenuId;
  const marca = key + '::' + id;
  if(menu.classList.contains('open') && menu.dataset.forBtn === marca){
    menu.classList.remove('open');
    return;
  }
  const opciones = [{ label:'📄 Duplicar', accion: ()=> duplicateRecord(key, id) }];
  if(esInventarioKey(key)){
    opciones.push({ label:'🧊 Localizar en Almacén 3D', accion: ()=> localizarProductoEn3D(id, key) });
  } else if(key === 'almacen' || key === 'transportista'){
    opciones.push({ label:'🧊 Localizar en Almacén 3D', accion: ()=> localizarMovimientoEn3D(id, key) });
  }
  
  if(esInventarioKey(key)){
    opciones.push({ label:'📋 Copiar a otro inventario…', accion: ()=> copiarProductoAOtroInventario(id, key) });
  }
  if(esInventarioKey(key)){
    // Sacar/Meter en Recepción vivía como botón propio en cada fila; se
    // usa mucho menos que Editar/Eliminar, así que se ha unido aquí con el
    // resto de acciones secundarias para dejar más sitio a las columnas.
    // La etiqueta cambia según si el producto ya está en Recepción o no,
    // igual que hacía el botón/icono suelto (estado leído del propio botón
    // "⋯" para no tener que volver a consultar la lista aquí).
    const enRecepcion = btn.dataset.rowMenuRecep === 'true';
    opciones.push({
      label: enRecepcion ? '📤 Sacar de Recepción' : '📥 Mover a Recepción',
      accion: ()=> toggleRecepcion(id, key)
    });
  }
  menu.innerHTML = opciones.map((o,i)=> `<button data-row-menu-opt="${i}">${o.label}</button>`).join('');
  menu.dataset.forBtn = marca;
  menu.querySelectorAll('[data-row-menu-opt]').forEach(b=>{
    b.addEventListener('click', ()=>{
      menu.classList.remove('open');
      opciones[parseInt(b.dataset.rowMenuOpt, 10)].accion();
    });
  });
  const rect = btn.getBoundingClientRect();
  menu.style.top = (rect.bottom + 4) + 'px';
  menu.style.right = (window.innerWidth - rect.right) + 'px';
  menu.style.left = 'auto';
  menu.classList.add('open');
}
document.addEventListener('click', (e)=>{
  const menu = document.getElementById('row-actions-menu');
  if(!menu.classList.contains('open')) return;
  if(menu.contains(e.target) || e.target.closest('[data-row-menu-key]')) return;
  menu.classList.remove('open');
});
async function duplicateRecord(key, id){
  const list = await getList(key);
  const item = list.find(x=>x.id===id);
  if(!item) return;

  // Si es un producto de Inventario (ADTI o ISP), se pregunta antes a qué
  // inventario va la copia — puede ser el mismo, o el otro (así sirve
  // también para "mover" un producto de uno a otro sin escribirlo todo a mano).
  let targetKey = key;
  if(esInventarioKey(key)){
    const opciones = INVENTARIO_KEYS.map(k=> ({ value:k, label: MODULES[k].icon + ' ' + MODULES[k].label }));
    const elegido = await askChoice(
      '¿Dónde quieres duplicarlo?',
      `Vas a duplicar "${esc(item.nombre||'')}". Elige a qué inventario va la copia.`,
      opciones
    );
    if(!elegido) return; // canceló
    targetKey = elegido;
  }

  const m = MODULES[targetKey];
  const targetList = targetKey === key ? list : await getList(targetKey);
  const prefill = {...item};
  delete prefill.id;
  if(prefill.nombre) prefill.nombre = prefill.nombre + ' (copia)';
  if(esInventarioKey(targetKey)) prefill.codigo = generateNextProductCode(targetList);
  else if(prefill.codigo !== undefined) prefill.codigo = '';
  // Si es un movimiento de Almacén Salida/Entradas sin producto enlazado
  // (p.ej. viene de una importación antigua donde no se encontró
  // coincidencia), se intenta enlazar ahora usando el texto que ya tiene
  // guardado (contenido, código/referencia o nombre).
  if((key === 'almacen' || key === 'transportista') && !prefill.productoId){
    const candidatos = key === 'almacen' ? [prefill.contenido, prefill.ubicacion] : [prefill.nombre];
    busquedaDupLoop:
    for(const invKey of INVENTARIO_KEYS){
      const invList = await getList(invKey);
      const invLookup = {};
      invList.forEach(p=>{ if(p.nombre) invLookup[_normNombreProducto(p.nombre)] = {id:p.id, codigo:p.codigo||''}; });
      for(const c of candidatos){
        const prod = _buscarProductoPorNombre(c, invLookup);
        if(prod){
          prefill.productoId = prod.id;
          prefill.inventarioTipo = _tipoFromInventarioKey(invKey);
          if(key==='almacen' && !prefill.ubicacion) prefill.ubicacion = prod.codigo;
          break busquedaDupLoop;
        }
      }
    }
  }
  const headerNote = targetKey === key
    ? `Copiado de "${item.nombre || item.descripcion || item.codigo || 'este registro'}" — revisa los datos antes de guardar.`
    : `Copiado de "${item.nombre || item.descripcion || item.codigo || 'este registro'}" (desde ${MODULES[key].label}) — revisa los datos antes de guardar.`;
  openForm(targetKey, null, { prefill, headerNote });
}

