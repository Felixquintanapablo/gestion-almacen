/* 13-papelera.js — Ajuste automático de stock + Papelera de elementos borrados
   (parte de la suite; se carga en orden junto al resto de js/*.js) */
/* ============================================================
   AJUSTE AUTOMÁTICO DE STOCK (Transportista suma, Almacén resta)
   ============================================================ */
/* Calcula si guardar este registro dejaría el stock del producto por
   debajo de cero, ANTES de tocar nada. Usa exactamente el mismo cálculo de
   efectos que applyStockDelta, para que la comprobación y el ajuste real
   nunca puedan discrepar entre sí. Devuelve un mensaje de error, o null si
   todo va bien. */
/* Cuando se edita un registro, decide si su efecto anterior debe revertirse
   (comportamiento normal) o dejarse aplicado tal cual. Caso especial: si el
   registro ERA una Salida/Prestado (ya restó del inventario) y se está
   convirtiendo en un Devuelto, esa resta original NO se deshace — se queda
   aplicada para siempre, y la devolución se calcula aparte, sumando sobre
   el stock actual. En cualquier otro caso (edición normal dentro del mismo
   tipo, o no había registro anterior) se comporta como siempre. */
function effectiveOldRecForStock(oldRec, newData){
  if(!oldRec) return null;
  const oldTipo = oldRec.tipo || 'Salida';
  const newTipo = (newData && newData.tipo) || 'Salida';
  if(oldTipo !== 'Devuelto' && newTipo === 'Devuelto'){
    return null; // no revertir la salida/préstamo original
  }
  return oldRec;
}

async function checkStockAvailability(m, oldRec, newRec){
  if(!m.stockEffect) return null;
  const se = m.stockEffect;
  const pid = newRec[se.field];
  if(!pid) return null; // sin producto enlazado, no hay stock que comprobar

  function computeEffects(rec){
    if(!rec || rec.reverted) return [];
    if(se.compute) return se.compute(rec) || [];
    const qty = Number(rec[se.qtyField]) || 0;
    return qty ? [{qty: qty * (se.sign||1)}] : [];
  }
  function netOf(rec){
    return computeEffects(rec).reduce((s,e)=> s + (Number(e.qty)||0), 0);
  }

  const invList = await getList(_inventarioKeyFromTipo(newRec.inventarioTipo));
  const idx = invList.findIndex(x=>x.id===pid);
  if(idx===-1) return null; // producto no encontrado, applyStockDelta ya lo ignorará igual

  const currentStock = Number(invList[idx].stock) || 0;
  // Si se está editando, primero se "deshace" el efecto que ya tenía este
  // registro, igual que hace applyStockDelta con oldRec.
  const oldNet = (oldRec && oldRec[se.field]===pid) ? netOf(oldRec) : 0;
  const newNet = netOf(newRec);
  const projectedStock = currentStock - oldNet + newNet;

  if(projectedStock < 0){
    const faltan = Math.abs(projectedStock);
    const disponibleAntes = currentStock - oldNet;
    return `No hay stock suficiente de "${invList[idx].nombre}": disponible ${disponibleAntes}, faltarían ${faltan} unidad${faltan===1?'':'es'}.`;
  }
  return null;
}

/* ============================================================
   PAPELERA — los elementos borrados no desaparecen del todo, se
   guardan aquí para poder deshacerlos o recuperarlos más tarde.
   ============================================================ */
async function getTrash(){ return await getList('trash'); }
async function trashItem(moduleKey, item){
  if(!item) return null;
  const trash = await getTrash();
  const trashId = uid();
  trash.unshift({ trashId, module: moduleKey, item, deletedAt: Date.now() });
  await saveList('trash', trash);
  return trashId;
}
async function restoreFromTrash(trashId){
  const trash = await getTrash();
  const idx = trash.findIndex(t=>t.trashId===trashId);
  if(idx===-1) return null;
  const entry = trash[idx];
  trash.splice(idx,1);
  await saveList('trash', trash);
  const list = await getList(entry.module);
  list.push(entry.item);
  await saveList(entry.module, list);
  const m = MODULES[entry.module];
  if(m && m.stockEffect) await applyStockDelta(m, null, entry.item);
  let stockWarning = null;
  if(entry.module === 'albaranes'){
    const items = _albaranItemsParsed(entry.item);
    // A diferencia de crear/editar un albarán (que bloquea si dejaría stock
    // negativo), restaurar uno desde la Papelera SIEMPRE tiene que
    // completarse — si no, el registro se perdería sin remedio. Pero si
    // desde que se borró ha cambiado el stock de por medio (otras salidas,
    // otros albaranes...) y restaurarlo lo deja en negativo, al menos se
    // avisa en vez de quedar en silencio.
    stockWarning = await checkAlbaranStockAvailability([], items);
    await applyAlbaranStockDelta([], items);
    await syncAlmacenSalidaFromAlbaran(entry.item, items);
  }
  return { ...entry, stockWarning };
}
async function purgeTrashEntry(trashId){
  const trash = await getTrash();
  await saveList('trash', trash.filter(t=>t.trashId!==trashId));
}
async function purgeAllTrash(){
  await saveList('trash', []);
}
/* Nombre legible de un elemento en la papelera, según el módulo al que
   pertenecía (cada módulo usa campos distintos como "título"). */
function trashItemLabel(entry){
  const it = entry.item || {};
  return it.nombre || it.descripcion || it.codigo || it.producto || it.matricula || '(sin nombre)';
}
async function renderHistorialPage(){
  const c = document.getElementById('content');
  await _volcarHistorial(); // por si hay cambios muy recientes sin guardar todavía
  const listaCompleta = (await getList('historial')).slice().reverse(); // más reciente primero
  const usuarios = [...new Set(listaCompleta.map(h=> h.usuario).filter(Boolean))].sort();
  const modulosPresentes = [...new Set(listaCompleta.map(h=> h.modulo).filter(Boolean))];
  function aplicarFiltros(){
    const fMod = document.getElementById('historial-filtro-modulo')?.value || '';
    const fUser = document.getElementById('historial-filtro-usuario')?.value || '';
    return listaCompleta.filter(h=> (!fMod || h.modulo===fMod) && (!fUser || h.usuario===fUser));
  }
  function filaHtml(lista){
    if(!lista.length) return listaCompleta.length ? '<div class="empty-note">No hay entradas con este filtro.</div>' : '<div class="empty-note">Todavía no hay historial — aparecerá aquí en cuanto se guarde algo.</div>';
    return `
      <div class="table-wrap">
        <table>
          <thead><tr><th>Fecha</th><th>Usuario</th><th>Módulo</th><th>Registros tras guardar</th></tr></thead>
          <tbody>
            ${lista.map(h=>{
              const fecha = new Date(h.fecha);
              const fechaStr = isNaN(fecha) ? h.fecha : fecha.toLocaleString('es-ES', {day:'2-digit',month:'2-digit',year:'numeric',hour:'2-digit',minute:'2-digit'});
              const m = MODULES[h.modulo];
              return `<tr>
                <td class="mono">${esc(fechaStr)}</td>
                <td>${esc(h.usuario)}</td>
                <td>${m ? esc(m.icon)+' '+esc(m.label) : esc(h.modulo)}</td>
                <td>${h.registros}</td>
              </tr>`;
            }).join('')}
          </tbody>
        </table>
      </div>`;
  }
  c.innerHTML = `
    <div class="mod-toolbar">
      <div class="count-pill" id="historial-count">${listaCompleta.length} entrada${listaCompleta.length===1?'':'s'}</div>
      <select id="historial-filtro-modulo" style="padding:8px 12px;border-radius:8px;border:1px solid var(--border);background:var(--card-bg-2);color:var(--text);font-size:12.5px;">
        <option value="">Todos los módulos</option>
        ${modulosPresentes.map(mk=> `<option value="${esc(mk)}">${MODULES[mk] ? esc(MODULES[mk].icon)+' '+esc(MODULES[mk].label) : esc(mk)}</option>`).join('')}
      </select>
      <select id="historial-filtro-usuario" style="padding:8px 12px;border-radius:8px;border:1px solid var(--border);background:var(--card-bg-2);color:var(--text);font-size:12.5px;">
        <option value="">Todos los usuarios</option>
        ${usuarios.map(u=> `<option value="${esc(u)}">${esc(u)}</option>`).join('')}
      </select>
    </div>
    <div id="mod-table-area">${filaHtml(listaCompleta)}</div>
  `;
  function refrescar(){
    const filtrada = aplicarFiltros();
    document.getElementById('mod-table-area').innerHTML = filaHtml(filtrada);
    document.getElementById('historial-count').textContent = `${filtrada.length} entrada${filtrada.length===1?'':'s'}` + (filtrada.length !== listaCompleta.length ? ` de ${listaCompleta.length}` : '');
  }
  document.getElementById('historial-filtro-modulo').addEventListener('change', refrescar);
  document.getElementById('historial-filtro-usuario').addEventListener('change', refrescar);
}
async function renderGuiaPage(){
  const c = document.getElementById('content');
  c.innerHTML = `
    <div id="guia-wrap">
      <div id="guia-doc">
        <p style="color:var(--text-dim);font-size:13.5px;margin:-6px 0 18px;">Con todo lo que tiene la app, aquí tienes un resumen de qué hace cada cosa. Usa <b>Ctrl+K</b> en cualquier momento para buscar en todo.</p>
        <button class="btn btn-primary" id="guia-export-all-btn" style="margin-bottom:24px;">📊 Exportar toda la app a Excel (un informe con todos los módulos)</button>

        <h1>📦 Inventario ADTI e Inventario ISP</h1>
        <p>Dos catálogos completamente separados (uno para cada línea de negocio), con las mismas funciones cada uno:</p>
        <ul>
          <li>Columna <b>"Inv."</b>: muestra un distintivo de a qué inventario pertenece cada fila (ADTI o ISP) — útil como referencia visual rápida, sobre todo si en algún momento comparas listas o exportaciones de los dos a la vez.</li>
          <li><b>Wingest</b>: texto libre para anotar una referencia externa o equivalencia.</li>
          <li><b>Modelo</b>: campo dedicado a la referencia exacta del producto (p.ej. "CCR1072-1G-8S+"). Se puede rellenar a mano, o con <b>🔎 Extraer Modelo</b> (dentro del menú <b>🛠️ Herramientas</b>), que busca automáticamente texto tipo "Modelo: X" o "Mod. X" (o lo que hay antes de un "|") dentro de Productos, Wingest o Notas, y lo copia aquí.</li>
          <li><b>Categoría</b> con filtro rápido arriba de la tabla. Se rellena sola al escribir el Nombre de un producto nuevo (solo si esa palabra ya se repite en más de 5 productos de todo el inventario — ajustable en <b>⚙️ Umbral de categoría</b>, dentro de 🛠️ Herramientas, para no crear categorías de un solo artículo) — o de golpe para lo que ya tenías cargado con <b>🏷️ Autocompletar categoría</b>, que además limpia categorías sueltas que ya no se usan casi.</li>
          <li>Botón <b>📥 Recepción</b> para ver solo lo que aún no tiene estantería asignada.</li>
          <li><b>🧹 Eliminar duplicados</b> y <b>🔀 Duplicados ADTI↔ISP</b> (dentro de 🛠️ Herramientas): el primero busca duplicados dentro del mismo inventario, el segundo entre ADTI e ISP a la vez (no se fusionan solos, se listan para revisarlos a mano). Cuando el mismo producto está en los dos pero solo a uno le falta el <b>Wingest</b>, aparece un botón <b>🔄 Copiar Wingest</b> para rellenarlo directamente del otro, sin volver a escribirlo.</li>
          <li><b>📋→ISP / 📋→ADTI</b> en cada fila: copia ese producto entero (nombre, Wingest, modelo, categoría, ubicación, todo) como uno nuevo en el otro inventario — el original no se toca, solo se añade la copia. Útil cuando el mismo artículo hace falta darlo de alta en los dos catálogos.</li>
          <li><b>🧊</b> en cada fila: localiza ese producto directamente en el Almacén 3D (lo busca, lo selecciona y pulsa "Localizar en 3D" por ti). Si el producto está en Recepción con stock 0, avisa de que ya no está físicamente en el almacén en vez de intentar localizarlo. Si la Ubicación no coincide con ninguna zona real del mapa 3D, también avisa en vez de fallar en silencio.</li>
          <li><b>🏷️</b> en cada fila: imprime una etiqueta con un código QR que, al escanearlo con el móvil, abre esa misma ficha directamente — pensada para pegar en la balda física. Solo funciona si el archivo está accesible por red (subido a un servidor o carpeta compartida por HTTP); si lo tienes abierto como archivo local en el ordenador, la propia app te avisa de que el QR no funcionará hasta que lo subas a algún sitio accesible desde el móvil.</li>
          <li><b>🖨️ PDF</b> (con foto en miniatura de cada producto) y <b>📗 Excel</b> (mismas columnas, sin foto — la librería gratuita no permite incrustar imágenes reales en Excel).</li>
          <li>El buscador de arriba encuentra por palabras sueltas, tolera espacios/guiones puestos de forma distinta, y mira todos los campos a la vez (no hace falta que el texto esté seguido en un único campo).</li>
          <li><b>🕐 Restaurar copia de seguridad</b>: si algo se borra o se guarda mal, esto recupera la versión de justo antes del último guardado.</li>
          <li>Si la pantalla no es lo bastante ancha para ver todas las columnas de golpe, la tabla saca su propia barra de scroll horizontal — la columna Acciones se queda siempre visible a la derecha aunque se desplace el resto.</li>
        </ul>

        <h1>🖨️ Imprimir directamente (Ctrl+P)</h1>
        <p>En cualquier tabla (Inventario, Vehículos, Almacén...), al imprimir directamente desde el navegador (Ctrl+P) la app se pone sola en claro y limpia — oculta el panel lateral, los botones y los avisos — sin tener que exportar nada a parte.</p>

        <h1>🧵 Fibra Óptica: Latiguillos · Pigtails/Conectores/Atenuadores · Cable de Red</h1>
        <p>Estos tres apartados no tienen su propia lista para rellenar a mano — se leen en directo de Inventario ADTI + ISP, interpretando el nombre (y también la Categoría) de cada producto:</p>
        <ul>
          <li><b>🧵 Latiguillos</b>: se identifican por la palabra "Latiguillo" en el nombre. Se interpreta el tipo de fibra (Monomodo/Multimodo/OM3/OM4, admite abreviaturas "SM"/"MM"), el par de conectores (p.ej. "SC/APC-LC/UPC"), la longitud (admite "m", "metros" o "mt") y si es Simplex o Duplex (si no lo dice, se asume Duplex). Si todo eso se reconoce pero falta el tipo de fibra, cae en la categoría <b>"Sin especificar"</b> en vez de descartarse.</li>
          <li><b>🪢 Pigtails, Conectores, Atenuadores</b>: por las palabras "Pigtail", "Conector", "Adaptador" o "Atenuador" — salvo que también diga "Latiguillo", en cuyo caso manda esa y va solo a Latiguillos, para no duplicar el mismo producto en las dos tablas.</li>
          <li><b>🖧 Cable de Red</b>: por "Cable de red", "RJ45", "UTP" o "Patch cord", con la categoría Cat5/Cat5e/Cat6/Cat6A/Cat7/Cat8 (admite guion, espacio o nada entre "Cat" y el número).</li>
          <li>Cada uno tiene dos pestañas: <b>📋 Lista</b> (con buscador, y exportación a <b>📗 Excel</b>) y <b>🔲 Tabla</b> (matriz por conector/categoría × longitud, clara y compacta, con <b>📄 PDF</b> que se ajusta solo a una página). La app recuerda cuál dejaste abierta la última vez.</li>
          <li>En la Tabla, cada celda muestra la ubicación; si hay stock 0 se marca en rojo con ⚠️ ("agotado"), y al pasar el ratón por encima sale la cantidad exacta de cada una.</li>
          <li>Si algo no se puede clasificar del todo (falta el conector, la longitud, o similar), sale un aviso con un botón <b>🔧 arreglar</b> por cada producto, que abre su ficha en Inventario directamente. Hay una vista conjunta con los tres a la vez desde el botón <b>⚠️ Ver todo pendiente</b> (en cualquiera de las tres tablas, en el aviso de inicio, o en la tarjeta del Inicio).</li>
        </ul>

        <h1>📦 Almacén Salida / Almacén Entradas</h1>
        <ul>
          <li>Cada línea puede enlazarse a un producto real de Inventario (elige primero si es <b>ADTI o ISP</b>, luego busca el producto) — así el stock se actualiza solo al guardar.</li>
          <li><b>🔗 Vincular productos</b>: intenta enlazar en bloque todas las líneas que no tengan producto elegido, buscando por nombre en los dos inventarios.</li>
          <li>Si guardas una línea con cantidad pero sin producto elegido, la app avisa de que el stock no se ha movido.</li>
          <li><b>🧊</b> en cada fila: localiza en el Almacén 3D el producto de Inventario enlazado a esa línea. Si aún no está enlazado (típico en una entrada recién creada), avisa de que hay que enlazarlo primero.</li>
        </ul>

        <h1>☁️ Datos compartidos (carpeta o servidor)</h1>
        <p><b>Datos compartidos</b>, en el menú lateral (sección "Sistema"). Dos formas de compartir los datos entre varios ordenadores:</p>
        <ul>
          <li><b>📁 Carpeta compartida</b>: para cuando solo tienes una carpeta de red (tipo unidad Z:), sin servidor web. Solo funciona en <b>Chrome o Edge</b>. Hay que conectarla en cada ordenador por separado, eligiendo siempre la misma carpeta.</li>
          <li><b>☁️ Servidor web (PHP)</b>: si tienes un hosting de verdad con el archivo <code>api.php</code> subido.</li>
          <li>Al conectar por primera vez, se copia automáticamente lo que ya tuvieras guardado en ese navegador, para no perder nada.</li>
          <li><b>Actualizar la app</b>: como los datos no viven dentro del .html, puedes sustituir el archivo por una versión nueva sin perder nada — solo hay que dejarlo en el mismo sitio y con el mismo nombre.</li>
          <li>Si el navegador pide "reconectar", es normal (medida de seguridad del propio navegador) — solo hay que pulsar el botón, no se pierde nada.</li>
        </ul>

        <h1>🔌 Ciclo de Vida Hardware</h1>
        <ul>
          <li>Compara automáticamente el <b>Modelo</b> de cada equipo contra Inventario ADTI e ISP: <span style="color:#059669;">🟢 verde</span> si ya tienes ese modelo en stock, <span style="color:#E11D48;">🔴 rojo</span> si no se ha encontrado. Mira leyenda arriba de la tabla.</li>
          <li>La columna <b>"Ubicación y stock"</b> es un enlace — al pulsarlo, aparece un menú con varias opciones: <b>Ver</b> en Inventario (solo lo filtra en la lista), <b>Editar</b> (abre el formulario), <b>Dar salida</b> a ese producto (crea un Almacén Salida ya con el producto elegido), <b>🧊 Localizar en Almacén 3D</b>, o <b>Buscar en el documento original</b> (salta a la pestaña del documento con ese modelo ya resaltado).</li>
          <li>Filtros rápidos por <b>Horizonte</b> y <b>Estado de renovación</b>, y exportación a Excel/PDF (completo o por horizonte).</li>
          <li>Pestaña <b>📄 Documento original</b>: el plan completo tal como se subió, con su propio buscador interno (resalta y salta entre coincidencias, con ▲/▼).</li>
          <li>En Inicio hay un aviso de "urgentes pendientes" que se actualiza solo con el paso del tiempo (no hace falta tocar nada cuando cambie el año).</li>
        </ul>

        <h1>🧊 Localizador Producto Almacén 3D</h1>
        <p>Vista 3D del almacén. Busca un producto y pulsa <b>"🎯 Localizar en 3D"</b> para que la cámara vaya directa a su ubicación (el panel se minimiza solo para no tapar la vista; se puede volver a abrir con ▸). Los productos en "Recepción" se señalan en la zona exterior, junto a la puerta. Desde Inventario, Almacén, Ciclo de Vida y las tablas de Fibra Óptica hay botones <b>🧊</b> que llevan aquí ya con el producto localizado, sin tener que buscarlo a mano.</p>

        <h1>🏠 Inicio</h1>
        <ul>
          <li>Al entrar (si hay algo pendiente) sale un aviso conjunto con lo más importante de toda la app: stock bajo/agotado, Ciclo de Vida urgente, movimientos sin enlazar, posibles duplicados (dentro de cada inventario y entre ADTI↔ISP), ITV/seguro por vencer, y lo que falte por clasificar en Fibra Óptica.</li>
          <li>La tarjeta <b>🧵 Fibra Óptica</b> resume Latiguillos + Pigtails + Cable de Red de un vistazo, y al pulsarla deja elegir a cuál de los tres ir (o ver lo pendiente, si hay algo).</li>
        </ul>

        <h1>🔍 Buscador global (Ctrl+K)</h1>
        <p>Desde cualquier pantalla, <b>Ctrl+K</b> (o el botón de arriba a la derecha) busca a la vez en todos los módulos — Clientes, Inventario, Tareas, Albaranes, Ciclo de Vida... — incluido el texto del documento original de Ciclo de Vida.</p>

        <h1>◀ Panel lateral</h1>
        <p>El botón junto al logo pliega el panel a solo iconos, útil en pantallas más pequeñas o para tener más sitio para las tablas anchas. Recuerda tu preferencia entre sesiones.</p>

        <h1>🕓 Historial de cambios</h1>
        <p>Lista de cada guardado con fecha, usuario, módulo y cuántos registros quedaron tras guardar. Se puede filtrar por <b>módulo</b> y por <b>usuario</b> con los desplegables de arriba, para no tener que repasar todo cuando la lista crezca mucho.</p>

        <h1>💾 Copias de seguridad</h1>
        <ul>
          <li>Cada vez que se guarda algo, se hace antes una copia de cómo estaba justo antes (en el propio navegador, carpeta o servidor, según el modo que uses).</li>
          <li>Botón <b>🕐</b> en cada módulo para restaurarla si hace falta deshacer un borrado o un guardado equivocado.</li>
          <li><b>⬇️ Exportar a JSON</b> en cada módulo, para guardarte una copia aparte cuando quieras.</li>
        </ul>

        <h1>🛟 Si algo no va bien</h1>
        <ul>
          <li>Si un guardado tarda demasiado o falla, la app avisa con un mensaje claro en vez de quedarse colgada — normalmente es la conexión a la carpeta/servidor compartido.</li>
          <li>Si ves datos "en verde" que no deberían, o al revés, prueba el botón <b>🔄 Actualizar</b> de Ciclo de Vida, o revisa que el campo Categoría/Modelo esté bien puesto en Inventario.</li>
          <li>Para cualquier otro problema, dímelo con un ejemplo concreto (qué escribiste, qué esperabas ver, qué viste en realidad) — así se corrige mucho más rápido.</li>
        </ul>
      </div>
    </div>
  `;
  document.getElementById('guia-export-all-btn').addEventListener('click', exportarTodaLaAppExcel);
}
async function renderTrashPage(){
  const c = document.getElementById('content');
  c.innerHTML = '<div class="empty-note">Cargando…</div>';
  const trash = (await getTrash()).sort((a,b)=> b.deletedAt - a.deletedAt);

  const rows = trash.map(entry=>{
    const m = MODULES[entry.module];
    const fecha = new Date(entry.deletedAt).toLocaleString('es-ES', {day:'2-digit',month:'2-digit',year:'numeric',hour:'2-digit',minute:'2-digit'});
    return `<div class="task-row">
      <span class="cat-tag" style="background:${(m?.color||'#57534E')}22;color:${m?.color||'#57534E'};flex-shrink:0;">${m? m.icon+' '+m.label : entry.module}</span>
      <span class="task-desc">${esc(trashItemLabel(entry))}</span>
      <span class="task-date" style="margin-right:10px;">${fecha}</span>
      <button class="icon-btn" data-trash-restore="${entry.trashId}" title="Restaurar">↩️</button>
      <button class="icon-btn danger" data-trash-purge="${entry.trashId}" title="Eliminar definitivamente">🗑️</button>
    </div>`;
  }).join('');

  c.innerHTML = `
    <div class="mod-toolbar">
      <div style="flex:1;font-size:13px;color:var(--text-dim);">
        Los elementos eliminados se quedan aquí hasta que los restaures o los borres definitivamente. No caducan solos.
      </div>
      <div class="count-pill">${trash.length} ${trash.length===1?'elemento':'elementos'}</div>
      ${trash.length ? `<button class="btn btn-danger" id="trash-empty-btn">🗑️ Vaciar papelera</button>` : ''}
    </div>
    <div class="table-wrap" style="padding:${trash.length?'6px 20px':'0'};">
      ${trash.length ? rows : `<div class="empty-state"><div class="es-icon">🗑️</div><div class="es-title">La papelera está vacía</div><div>Lo que borres en cualquier módulo aparecerá aquí.</div></div>`}
    </div>
  `;

  c.querySelectorAll('[data-trash-restore]').forEach(b=>{
    b.addEventListener('click', async ()=>{
      const entry = await restoreFromTrash(b.dataset.trashRestore);
      if(entry){
        const m = MODULES[entry.module];
        if(entry.stockWarning) toast(`✓ ${m? m.singular : 'Elemento'} restaurado — ⚠️ ${entry.stockWarning}`, '⚠️', 7000);
        else toast(`${m? m.singular : 'Elemento'} restaurado`);
        renderTrashPage();
      }
    });
  });
  c.querySelectorAll('[data-trash-purge]').forEach(b=>{
    b.addEventListener('click', async ()=>{
      await purgeTrashEntry(b.dataset.trashPurge);
      toast('Eliminado definitivamente');
      renderTrashPage();
    });
  });
  const emptyBtn = document.getElementById('trash-empty-btn');
  if(emptyBtn) emptyBtn.addEventListener('click', async ()=>{
    const ok = await askYesNo('🗑️ Vaciar papelera', `Se eliminarán definitivamente los ${trash.length} elementos de la papelera. Esta acción no se puede deshacer.`, 'Vaciar', 'Cancelar');
    if(ok){ await purgeAllTrash(); toast('Papelera vaciada'); renderTrashPage(); }
  });
}

/* Toast con un botón de acción (usado para "Deshacer" tras borrar algo). */
function toastWithUndo(msg, onUndo, icon){
  const t = document.getElementById('toast');
  // Igual que en toast(): el mensaje puede llevar dentro un nombre de
  // producto/usuario en texto libre, así que se escapa antes de insertarlo.
  t.innerHTML = `<span>${icon||'✓'} ${esc(msg)}</span><button class="toast-undo-btn" id="toast-undo-btn">Deshacer</button>`;
  t.classList.add('show');
  clearTimeout(window._toastTimer);
  window._toastTimer = setTimeout(()=>t.classList.remove('show'), 6000);
  document.getElementById('toast-undo-btn').addEventListener('click', ()=>{
    t.classList.remove('show');
    clearTimeout(window._toastTimer);
    if(onUndo) onUndo();
  });
}

async function applyStockDelta(m, oldRec, newRec){
  if(!m.stockEffect) return null;
  const se = m.stockEffect;
  // El movimiento puede afectar a Inventario ADTI o ISP (según el selector
  // "Inventario" del registro) — y si se edita cambiando de uno a otro,
  // "antes" y "después" pueden ser inventarios distintos. Se cargan los que
  // hagan falta bajo demanda.
  const invLists = {};
  async function getInvList(rec){
    const invKey = _inventarioKeyFromTipo(rec && rec.inventarioTipo);
    if(!invLists[invKey]) invLists[invKey] = await getList(invKey);
    return { invKey, list: invLists[invKey] };
  }
  const mensajesPorInventario = {}; // invKey -> {touchedName, touchedDelta, touchedIdx, beforeStock}

  function computeEffects(rec){
    if(se.compute) return se.compute(rec) || [];
    const qty = Number(rec[se.qtyField]) || 0;
    return qty ? [{qty: qty * (se.sign||1)}] : [];
  }

  async function adjust(rec, factor){
    if(!rec) return;
    if(rec.reverted) return; // un movimiento revertido no tiene efecto actual sobre el stock
    const pid = rec[se.field];
    if(!pid) return;
    const effects = computeEffects(rec);
    if(!effects.length) return;
    const { invKey, list: invList } = await getInvList(rec);
    const idx = invList.findIndex(x=>x.id===pid);
    if(idx===-1) return;
    if(!mensajesPorInventario[invKey]){
      mensajesPorInventario[invKey] = { touchedIdx: idx, beforeStock: Number(invList[idx].stock)||0, touchedName: null, touchedDelta: 0 };
    }
    const netQty = effects.reduce((sum,e)=> sum + (Number(e.qty)||0), 0);
    const delta = factor * netQty;
    invList[idx].stock = (Number(invList[idx].stock) || 0) + delta;
    mensajesPorInventario[invKey].touchedName = invList[idx].nombre;
    mensajesPorInventario[invKey].touchedDelta += delta;
    mensajesPorInventario[invKey].touchedIdx = idx;
  }
  await adjust(oldRec, -1); // revierte el efecto anterior (si se está editando)
  await adjust(newRec, 1);  // aplica el efecto nuevo

  const invKeysTocados = Object.keys(mensajesPorInventario);
  if(!invKeysTocados.length) return null;
  const partes = [];
  for(const invKey of invKeysTocados){
    await saveList(invKey, invLists[invKey]);
    const info = mensajesPorInventario[invKey];
    const afterStock = Number(invLists[invKey][info.touchedIdx].stock) || 0;
    const signTxt = info.touchedDelta > 0 ? `+${info.touchedDelta}` : `${info.touchedDelta}`;
    const etiquetaInv = MODULES[invKey] ? MODULES[invKey].label : 'Inventario ADTI';
    partes.push(`${etiquetaInv}: ${info.beforeStock} → ${afterStock} en "${info.touchedName}" (${signTxt})`);
  }
  return partes.join(' · ');
}

/* Revertir o reaplicar manualmente el movimiento de stock de un registro,
   por si se cometió un error al introducirlo. El registro NO se borra,
   solo queda marcado como "Revertido" / "Aplicado". */
async function confirmToggleRevert(key, id, wantsRevert){
  const m = MODULES[key];
  const rec = (await getList(key)).find(x=>x.id===id);
  if(!rec) return;
  const invKey = _inventarioKeyFromTipo(rec.inventarioTipo);
  const invList = await getList(invKey);
  const prod = rec[m.stockEffect.field] ? invList.find(x=>x.id===rec[m.stockEffect.field]) : null;
  const effects = m.stockEffect.compute ? (m.stockEffect.compute(rec)||[]) : [];
  const netQty = m.stockEffect.compute
    ? effects.reduce((s,e)=> s + (Number(e.qty)||0), 0)
    : (Number(rec[m.stockEffect.qtyField])||0) * (m.stockEffect.sign||1);
  const qtyTxt = netQty > 0 ? `+${netQty}` : `${netQty}`;
  const prodName = prod ? prod.nombre : '(sin producto asignado)';
  // Vista previa del stock: cuál hay ahora y en cuál quedará tras la acción.
  const currentStock = prod ? (Number(prod.stock)||0) : null;
  const resultingStock = prod ? currentStock + (wantsRevert ? -netQty : netQty) : null;
  const previewTxt = prod ? `<br>Stock actual: <b style="color:var(--text)">${currentStock}</b> → quedará en <b style="color:var(--text)">${resultingStock}</b>.` : '';
  const box = document.getElementById('modal-box');
  box.innerHTML = wantsRevert ? `
    <h2>↩️ Revertir movimiento</h2>
    <p style="color:var(--text-dim);font-size:13.5px;">
      Esto anulará el ajuste que este registro hizo en Inventario
      (<b style="color:var(--text)">${prodName}</b>, ${qtyTxt}).
      El registro se mantiene, pero quedará marcado como <b style="color:var(--text)">Revertido</b>.${previewTxt}
    </p>
    <div class="modal-actions">
      <button class="btn btn-ghost" id="rev-cancel">Cancelar</button>
      <button class="btn btn-danger" id="rev-confirm">Revertir</button>
    </div>
  ` : `
    <h2>↺ Reaplicar movimiento</h2>
    <p style="color:var(--text-dim);font-size:13.5px;">
      Esto volverá a aplicar el ajuste de este registro en Inventario
      (<b style="color:var(--text)">${prodName}</b>, ${qtyTxt}).${previewTxt}
    </p>
    <div class="modal-actions">
      <button class="btn btn-ghost" id="rev-cancel">Cancelar</button>
      <button class="btn btn-primary" id="rev-confirm">Reaplicar</button>
    </div>
  `;
  document.getElementById('modal-overlay').classList.add('active');
  document.getElementById('rev-cancel').addEventListener('click', ()=> closeModal());
  document.getElementById('rev-confirm').addEventListener('click', async ()=>{
    await toggleStockRevert(key, id, wantsRevert);
    closeModal();
  });
}

async function toggleStockRevert(key, id, wantsRevert){
  const m = MODULES[key];
  const list = await getList(key);
  const idx = list.findIndex(x=>x.id===id);
  if(idx===-1) return;
  const before = {...list[idx]};           // estado actual (antes del cambio)
  const after  = {...list[idx], reverted: wantsRevert};
  const stockMsg = await applyStockDelta(m, before, after);
  list[idx] = after;
  const savedOk = await saveList(key, list);
  if(!savedOk) return;
  toast(stockMsg || (wantsRevert ? 'Movimiento revertido' : 'Movimiento reaplicado'), wantsRevert ? '↩️' : '↺');
  renderModulePage(key);
}

function confirmDelete(key, id){
  if(readOnlyMode){ toast('👁️ Modo solo lectura activado — no se puede borrar nada.', '⚠️', 5000); return; }
  const m = MODULES[key];
  const box = document.getElementById('modal-box');
  box.innerHTML = `
    <h2>🗑️ Eliminar ${m.singular.toLowerCase()}</h2>
    <p style="color:var(--text-dim);font-size:13.5px;">¿Seguro que quieres eliminar este registro? Se moverá a la Papelera, donde podrás recuperarlo más tarde.${m.stockEffect ? ' El ajuste de stock que hizo en Inventario también se revertirá.' : ''}${key==='albaranes' ? ' El stock de los productos entregados en este albarán se devolverá a Inventario.' : ''}</p>
    <div class="modal-actions">
      <button class="btn btn-ghost" id="del-cancel">Cancelar</button>
      <button class="btn btn-danger" id="del-confirm">Eliminar</button>
    </div>
  `;
  document.getElementById('modal-overlay').classList.add('active');
  box.scrollTop = 0; // empezar siempre arriba (tras hacerse visible), sin heredar el scroll de la ventana anterior
  document.getElementById('del-cancel').addEventListener('click', ()=> closeModal());
  document.getElementById('del-confirm').addEventListener('click', async ()=>{
    const oldRec = (await getList(key)).find(x=>x.id===id) || null;
    let list = (await getList(key)).filter(x=>x.id!==id);
    const savedOk = await saveList(key, list);
    if(!savedOk) return;
    const stockMsg = await applyStockDelta(m, oldRec, null);
    const albaranStockMsg = key==='albaranes' ? await applyAlbaranStockDelta(oldRec ? _albaranItemsParsed(oldRec) : [], []) : null;
    if(key==='albaranes' && oldRec) await removeLinkedAlmacenSalida(oldRec.id);
    const trashId = await trashItem(key, oldRec);
    closeModal();
    toastWithUndo(stockMsg || albaranStockMsg || `${m.singular} eliminado`, async ()=>{
      if(trashId){
        const restored = await restoreFromTrash(trashId);
        if(restored && restored.stockWarning) toast(`✓ ${m.singular} restaurado — ⚠️ ${restored.stockWarning}`, '⚠️', 7000);
        else toast(`${m.singular} restaurado`);
        if(currentPage===key) renderModulePage(key);
      }
    });
    // En vez de reconstruir la tabla entera (lento con muchos registros y
    // varios botones por fila), se quita solo la fila borrada del DOM
    // directamente — mucho más rápido de notar. Si por lo que sea no se
    // encuentra la fila (p.ej. se cambió de módulo mientras se confirmaba),
    // se recarga la página entera como red de seguridad.
    if(currentPage === key){
      const btn = document.querySelector(`[data-del="${id}"]`);
      const fila = btn ? btn.closest('tr') : null;
      if(fila){
        fila.remove();
        const pill = document.getElementById('mod-count-pill');
        if(pill){
          const n = parseInt(pill.textContent, 10);
          if(Number.isFinite(n)) pill.textContent = pill.textContent.replace(/\d+/, String(Math.max(0, n-1)));
        }
      } else {
        renderModulePage(key);
      }
    }
  });
}

/* Cuando un formulario se abre en la ventana secundaria (modal-overlay-2)
   a la espera de una decisión del usuario (p.ej. "crear producto sí/no"),
   registramos aquí el aviso de cancelación para que también se dispare si
   la cierra haciendo clic fuera o con Escape, y no se quede la promesa
   esperando para siempre. */
let pendingOverlay2Cancel = null;

function closeModal(overlayId){
  document.getElementById(overlayId || 'modal-overlay').classList.remove('active');
  if(overlayId === 'modal-overlay-2'){
    const box2 = document.getElementById('modal-box-2');
    if(box2) box2.classList.remove('modal-xl');
  }
  if(overlayId === 'modal-overlay-2' && pendingOverlay2Cancel){
    const cb = pendingOverlay2Cancel;
    pendingOverlay2Cancel = null;
    cb();
  }
}
// Cierra el formulario solo si el clic EMPIEZA y TERMINA en el fondo
// (fuera de la ventana) — así arrastrar el ratón para seleccionar/copiar
// texto dentro de un campo, aunque el arrastre termine fuera del recuadro,
// ya no cierra el formulario por error.
let _overlayMouseDownEnFondo = false;
let _overlay2MouseDownEnFondo = false;
document.getElementById('modal-overlay').addEventListener('mousedown', e=>{
  _overlayMouseDownEnFondo = (e.target.id === 'modal-overlay');
});
document.getElementById('modal-overlay').addEventListener('click', e=>{
  if(e.target.id==='modal-overlay' && _overlayMouseDownEnFondo) closeModal('modal-overlay');
});
document.getElementById('modal-overlay-2').addEventListener('mousedown', e=>{
  _overlay2MouseDownEnFondo = (e.target.id === 'modal-overlay-2');
});
document.getElementById('modal-overlay-2').addEventListener('click', e=>{
  if(e.target.id==='modal-overlay-2' && _overlay2MouseDownEnFondo) closeModal('modal-overlay-2');
});
document.addEventListener('keydown', e=>{
  if(e.key==='Escape'){
    if(document.getElementById('modal-overlay-2').classList.contains('active')) closeModal('modal-overlay-2');
    else closeModal('modal-overlay');
  }
});

