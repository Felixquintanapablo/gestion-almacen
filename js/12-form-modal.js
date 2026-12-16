/* 12-form-modal.js — Modal de formulario genérico usado por todos los módulos CRUD
   (parte de la suite; se carga en orden junto al resto de js/*.js) */
/* ============================================================
   FORM MODAL
   ============================================================ */
async function openForm(key, id, opts){
  opts = opts || {};
  const overlayId = opts.overlayId || 'modal-overlay';
  const boxId = opts.boxId || 'modal-box';
  const prefill = opts.prefill || null;
  const m = MODULES[key];
  const list = await getList(key);
  const item = id ? list.find(x=>x.id===id) : null;

  // Precarga las listas de referencia (p.ej. Inventario para elegir producto).
  // Los campos "lineitems" (p.ej. Productos entregados) también dependen de
  // Inventario aunque no sean de tipo "ref", así que se precarga igual.
  const refKeys = [...new Set([
    ...m.fields.filter(f=>f.type==='ref').map(f=>f.ref),
    ...(m.fields.some(f=>f.type==='lineitems') ? ['inventario'] : []),
    // Almacén Salida/Entradas pueden enlazar con Inventario ADTI o ISP según
    // el selector "Inventario" del propio formulario — se precargan los dos.
    ...((key === 'almacen' || key === 'transportista' || key === 'ciclovida' || key === 'manuales') ? ['inventario_isp','inventario_anxanet'] : [])
  ])];
  const refListCache = {};
  await Promise.all(refKeys.map(async rk=>{ refListCache[rk] = await getList(rk); }));

  // Si es un movimiento de Almacén Salida/Entradas ya existente pero sin
  // producto enlazado (p.ej. de una importación antigua), se intenta
  // enlazarlo ahora mismo al abrirlo para editar, usando el texto que ya
  // tiene guardado. Solo sugiere el enlace; hay que pulsar Guardar para
  // que se aplique de verdad. Se prueba primero en ADTI y, si no hay
  // coincidencia, en ISP.
  if(item && !item.productoId && (key === 'almacen' || key === 'transportista')){
    const invLookupPorTipo = {};
    INVENTARIO_KEYS.forEach(k=>{
      const lookup = {};
      (refListCache[k]||[]).forEach(p=>{ if(p.nombre) lookup[_normNombreProducto(p.nombre)] = {id:p.id, codigo:p.codigo||''}; });
      invLookupPorTipo[k] = lookup;
    });
    const candidatos = key === 'almacen' ? [item.contenido, item.ubicacion] : [item.nombre];
    busquedaLoop:
    for(const tipoKey of INVENTARIO_KEYS){
      for(const c of candidatos){
        const prod = _buscarProductoPorNombre(c, invLookupPorTipo[tipoKey]);
        if(prod){
          item.productoId = prod.id;
          item.inventarioTipo = _tipoFromInventarioKey(tipoKey);
          break busquedaLoop;
        }
      }
    }
  }
  const fieldsHtml = m.fields.map(f=>{
    let val = item ? item[f.key] : (f.default !== undefined ? (typeof f.default==='function' ? f.default() : f.default) : '');
    if(!item && prefill && prefill[f.key] !== undefined) val = prefill[f.key];
    // La dirección del remitente suele ser siempre la misma (la tuya propia):
    // en un albarán nuevo se recuerda la última que usaste, sin tener que
    // volver a escribirla cada vez (pero se puede cambiar sin problema).
    if(key === 'albaranes' && f.key === 'direccionRemitente' && !item && !val){
      val = localStorage.getItem('suite_albaran_remitente_default') || '';
    }
    const wrap = f.full ? 'full' : '';
    if(f.key === 'codigo' && esInventarioConCodigo(key)){
      // Igual que al crear un producto nuevo (o al duplicar uno), aquí
      // también se puede generar un código de un clic — útil para
      // productos antiguos que se quedaron sin código (p.ej. importados
      // de otro sistema) y que ahora se están editando.
      return `<div class="form-field ${wrap}"><label>${f.label}</label>
        <div style="display:flex;gap:6px;">
          <input type="text" data-field="${f.key}" value="${esc(val)}" style="flex:1;">
          <button type="button" class="btn btn-ghost" data-gen-codigo="1" title="Generar el siguiente código disponible" style="white-space:nowrap;">🎲 Generar</button>
        </div>
      </div>`;
    }
    if(f.type==='textarea'){
      return `<div class="form-field ${wrap}"><label>${f.label}</label><textarea data-field="${f.key}">${esc(val)}</textarea></div>`;
    }
    if(f.type==='select'){
      const opts = f.options.map(o=>`<option value="${esc(o)}" ${val===o?'selected':''}>${esc(o)}</option>`).join('');
      return `<div class="form-field ${wrap}"><label>${f.label}</label><select data-field="${f.key}">${opts}</select></div>`;
    }
    if(f.type==='ref'){
      // Si el campo es "productoId" (referencia a Inventario), hay que
      // mirar en el inventario correcto (ADTI o ISP) desde el principio —
      // el que tenga puesto el propio registro, o el que venga precargado
      // al crear uno nuevo — si no, el nombre del producto saldría vacío
      // en el buscador cuando el producto es de ISP.
      let refKeyEfectivo = f.ref;
      if(f.ref === 'inventario'){
        const tipoActual = item ? item.inventarioTipo : (prefill && prefill.inventarioTipo);
        refKeyEfectivo = _inventarioKeyFromTipo(tipoActual);
      }
      const refList = refListCache[refKeyEfectivo] || [];
      const current = val ? refList.find(r=>r.id===val) : null;
      const currentLabel = current ? current[f.refLabel] : '';
      const stockHintTxt = (f.ref==='inventario' && current) ? buildProductInfoText(current) : '';
      return `<div class="form-field ${wrap}">
        <label>${f.label}</label>
        <div class="combo-field" data-reffield="${f.key}">
          <input type="text" class="combo-input" data-comboinput="${f.key}" autocomplete="off"
                 placeholder="Escribe para buscar por nombre…" value="${esc(currentLabel)}">
          <input type="hidden" data-field="${f.key}" value="${esc(val)}">
          <div class="combo-list" data-combolist="${f.key}"></div>
        </div>
        ${f.ref==='inventario' ? `<div class="combo-stockhint" data-stockhint="${f.key}">${stockHintTxt}</div>` : ''}
        <div class="combo-newhint" data-combohint="${f.key}" style="display:none;"></div>
      </div>`;
    }
    if(f.type==='checkbox'){
      return `<div class="form-field ${wrap}"><label>&nbsp;</label>
        <div class="checkbox-row" style="margin-top:0;"><input type="checkbox" data-field="${f.key}" ${val?'checked':''}><span style="font-size:13.5px;">${f.label}</span></div>
      </div>`;
    }
    if(f.type==='image'){
      return `<div class="form-field full">
        <label>${f.label}</label>
        <div class="image-field" data-imgfield="${f.key}">
          <div class="image-preview" id="preview-${f.key}">${val ? `<img src="${esc(val)}">` : '<span class="img-ph-icon">🖼️</span>'}</div>
          <div class="image-controls">
            <button type="button" class="btn btn-ghost btn-sm" data-imgupload="${f.key}">📁 Subir imagen</button>
            <button type="button" class="btn btn-ghost btn-sm" data-imgsearch="${f.key}">🔎 Buscar imagen</button>
            <input type="text" class="img-url-input" data-imgurl="${f.key}" placeholder="…o pega aquí la URL de una imagen">
            <button type="button" class="icon-btn danger" data-imgclear="${f.key}" title="Quitar imagen">🗑️</button>
          </div>
          <input type="file" accept="image/*" data-imgfile="${f.key}" style="display:none">
        </div>
        <input type="hidden" data-field="${f.key}" value="${esc(val)}">
      </div>`;
    }
    if(f.type==='signature'){
      let sigData = {imagen:'', nombre:''};
      try{ if(val) sigData = {...sigData, ...JSON.parse(val)}; }catch(e){}
      const raw = JSON.stringify(sigData);
      return `<div class="form-field ${wrap}" data-sigwrap="${f.key}">
        <label>${f.label}</label>
        <div class="sig-field">
          <canvas class="sig-canvas" id="sigcanvas-${f.key}" width="380" height="130"></canvas>
          <div class="sig-actions">
            <button type="button" class="btn btn-ghost btn-sm" data-sigclear="${f.key}">🗑️ Borrar firma</button>
          </div>
          <input type="text" class="sig-name-input" id="signame-${f.key}" placeholder="Nombre de quien firma" value="${esc(sigData.nombre)}">
        </div>
        <input type="hidden" data-field="${f.key}" id="sighidden-${f.key}" value='${esc(raw)}'>
      </div>`;
    }
    if(f.type==='lineitems'){
      const raw = val || '[]';
      return `<div class="form-field full" data-lineitems-wrap="${f.key}">
        <label>${f.label}</label>
        <div class="lineitems-box">
          <div class="lineitems-box-hint">🔍 Busca el producto por nombre o código — se lee directamente de tu Inventario</div>
          <div class="lineitems-rows" id="lineitems-rows-${f.key}"></div>
          <div class="lineitems-add-row">
            <div class="combo-field" style="flex:1;">
              <input type="text" class="combo-input" id="lineitem-search-${f.key}" placeholder="Escribe para buscar en Inventario…" autocomplete="off">
            </div>
            <input type="number" min="1" step="1" value="1" id="lineitem-qty-${f.key}" class="lineitem-qty-input" title="Cantidad">
            <button type="button" class="btn btn-primary btn-sm" id="lineitem-addbtn-${f.key}" disabled>+ Añadir</button>
          </div>
          <div class="lineitem-noprice-row" id="lineitem-noprice-${f.key}" style="display:none;">
            <span>💶 Este producto no tiene precio en Inventario:</span>
            <input type="number" min="0" step="0.01" placeholder="Precio ud. €" id="lineitem-price-${f.key}" class="lineitem-qty-input" style="width:100px;">
            <label class="lineitem-noprice-check"><input type="checkbox" id="lineitem-saveprice-${f.key}" checked> guardarlo también en Inventario</label>
          </div>
          <div class="combo-list lineitem-combolist" id="lineitem-combolist-${f.key}"></div>
        </div>
        <input type="hidden" data-field="${f.key}" id="lineitems-hidden-${f.key}" value='${esc(raw)}'>
      </div>`;
    }
    return `<div class="form-field ${wrap}"><label>${f.label}</label><input type="${f.type}" step="${f.step||''}" ${f.type==='number' && f.min!==undefined ? `min="${f.min}"` : ''} data-field="${f.key}" value="${esc(val)}" ${f.readOnly ? 'readonly style="opacity:.65;cursor:not-allowed;"' : ''} ${f.datalist ? `list="datalist-${key}-${f.key}"` : ''}>${
      f.datalist ? `<datalist id="datalist-${key}-${f.key}">${[...new Set(list.map(r=>String(r[f.key]||'').trim()).filter(Boolean))].sort((a,b)=>a.localeCompare(b,'es')).map(v=>`<option value="${esc(v)}">`).join('')}</datalist>` : ''
    }</div>`;
  }).join('');

  const box = document.getElementById(boxId);
  const headerNote = opts.headerNote ? `<p style="color:var(--text-dim);font-size:12.5px;margin:-10px 0 16px;">${opts.headerNote}</p>` : '';
  box.innerHTML = `
    <h2>${m.icon} ${item? 'Editar '+m.singular : 'Nuevo '+m.singular}</h2>
    ${headerNote}
    <div class="form-grid">${fieldsHtml}</div>
    <div class="modal-actions">
      <button class="btn btn-ghost" id="form-cancel-${boxId}">Cancelar</button>
      <button class="btn btn-primary" id="form-save-${boxId}">Guardar</button>
    </div>
  `;
  document.getElementById(overlayId).classList.add('active');
  box.scrollTop = 0; // empezar siempre arriba (tras hacerse visible), sin heredar el scroll de la ventana anterior
  document.getElementById(`form-cancel-${boxId}`).addEventListener('click', ()=>{
    closeModal(overlayId);
    if(opts.onCancelled) opts.onCancelled();
  });
  document.getElementById(`form-save-${boxId}`).addEventListener('click', async function(){
    const btn = this;
    if(btn.disabled) return; // evita guardar dos veces si se pulsa varias veces seguidas
    const textoOriginal = btn.textContent;
    btn.disabled = true;
    btn.textContent = 'Guardando…';
    try{
      await saveForm(key, id, opts);
    } finally {
      // Si se guardó bien, el modal se cierra y este botón deja de existir.
      // Si se quedó abierto (error de validación o de guardado), se reactiva
      // para poder corregir y volver a intentarlo.
      if(document.body.contains(btn)){
        btn.disabled = false;
        btn.textContent = textoOriginal;
      }
    }
  });
  wireImageFields(box, m, refListCache);
  wireRefFields(box, m, refListCache, key, id);
  wireConditionalRequired(box, m);
  wireConditionalVisibility(box, m);
  await wireLineItemsFields(box, m);
  wireSignatureFields(box, m);
  if(esInventarioKey(key)) wireAutoCategoriaDesdeNombre(box, key);
  const genCodigoBtn = box.querySelector('[data-gen-codigo]');
  if(genCodigoBtn){
    genCodigoBtn.addEventListener('click', async ()=>{
      const codigoInput = box.querySelector('[data-field="codigo"]');
      if(!codigoInput) return;
      // En inventarios: formato propio del inventario y sin chocar con ningún otro.
      codigoInput.value = esInventarioConCodigo(key) ? (await _planCodigos(key)).siguiente() : generateNextProductCode(list);
    });
  }
}
/* Rellena sola la Categoría con la primera palabra del Nombre, solo si la
   Categoría está todavía vacía (nunca pisa una que el usuario ya haya
   puesto a mano) — se dispara al salir del campo Nombre (blur), para no
   ir cambiándola en cada letra que se escribe mientras se rellena.
   Igual que el botón de autocompletar masivo, solo rellena si esa palabra
   ya aparece en el Nombre de MÁS DE 10 productos existentes — si no, se
   deja vacía, para no crear una categoría nueva de una sola fila cada vez
   que se da de alta un producto con una palabra poco habitual. */
function wireAutoCategoriaDesdeNombre(box, key){
  const nombreEl = box.querySelector('[data-field="nombre"]');
  const categoriaEl = box.querySelector('[data-field="categoria"]');
  if(!nombreEl || !categoriaEl) return;
  nombreEl.addEventListener('blur', async ()=>{
    if(categoriaEl.value.trim()) return; // ya hay categoría puesta, no se toca
    const primeraPalabra = String(nombreEl.value||'').trim().split(/[\s\/]+/)[0] || '';
    if(!primeraPalabra) return;
    const clave = primeraPalabra.toLowerCase();
    const escapada = clave.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    const re = new RegExp('(^|[^a-záéíóúñ0-9])' + escapada + '($|[^a-záéíóúñ0-9])', 'i');
    const list = await getList(key);
    const repeticiones = list.filter(it=> re.test(String(it.nombre||''))).length;
    if(repeticiones < _umbralAutocat()) return; // palabra poco habitual: mejor no crear una categoría de un solo artículo
    if(categoriaEl.value.trim()) return; // por si se escribió algo mientras se comprobaba
    categoriaEl.value = primeraPalabra.charAt(0).toUpperCase() + primeraPalabra.slice(1).toLowerCase();
  });
}

/* Marca visualmente con "*" los campos que se vuelven obligatorios según el
   valor de otro campo (p.ej. Notas se vuelve obligatorio si el Estado de
   recepción es "Pendiente" o "Parcial" en Almacén Entradas). */
function wireConditionalRequired(box, m){
  m.fields.filter(f=>f.requiredIf).forEach(f=>{
    const sourceEl = box.querySelector(`[data-field="${f.requiredIf.field}"]`);
    const targetEl = box.querySelector(`[data-field="${f.key}"]`);
    if(!sourceEl || !targetEl) return;
    const wrapper = targetEl.closest('.form-field');
    const label = wrapper ? wrapper.querySelector('label') : null;
    const baseLabel = f.label.replace(' *','');
    function update(){
      const active = f.requiredIf.values.includes(sourceEl.value);
      if(label) label.textContent = active ? baseLabel + ' *' : baseLabel;
      if(targetEl) targetEl.style.borderColor = active ? '#F59E0B' : '';
    }
    sourceEl.addEventListener('change', update);
    update();
  });
}

/* Lee el valor actual de un campo del formulario en pantalla (por su key). */
function getFieldValue(box, key){
  const el = box.querySelector(`[data-field="${key}"]`);
  if(!el) return undefined;
  if(el.type === 'checkbox') return el.checked;
  return el.value;
}

/* Muestra/oculta campos según el valor de otros campos del mismo formulario
   (p.ej. en Almacén Salida: "¿Devolución completa o parcial?" solo aparece
   si el Tipo es "Devuelto"; las cantidades de reparto solo si es "Parcial").
   Cada campo declara `visible: (get) => boolean` usando `get('otroCampo')`. */
function wireConditionalVisibility(box, m){
  const conditional = m.fields.filter(f=>
    typeof f.visible === 'function' || typeof f.computeFrom === 'function' || typeof f.dynamicLabel === 'function'
  );
  if(!conditional.length) return;
  function evaluate(){
    const get = (key)=> getFieldValue(box, key);
    conditional.forEach(f=>{
      const el = box.querySelector(`[data-field="${f.key}"]`);
      if(!el) return;
      const wrapper = el.closest('.form-field');
      const show = typeof f.visible === 'function' ? !!f.visible(get) : true;
      if(wrapper) wrapper.style.display = show ? '' : 'none';
      if(wrapper){
        const label = wrapper.querySelector('label');
        if(label){
          const baseLabel = typeof f.dynamicLabel === 'function' ? f.dynamicLabel(get) : f.label.replace(' *','');
          const isRequired = typeof f.required === 'function' ? f.required(get) : f.required;
          label.textContent = isRequired ? baseLabel + ' *' : baseLabel;
        }
      }
      // Campos calculados automáticamente (p.ej. "Cantidad que devuelve" =
      // Cantidad total − Cantidad que se queda). No se pisan si el usuario
      // los está editando él mismo en ese momento.
      if(typeof f.computeFrom === 'function' && document.activeElement !== el){
        const computed = f.computeFrom(get);
        if(computed !== undefined && String(el.value) !== String(computed)){
          el.value = computed;
        }
      }
    });
  }
  box.addEventListener('change', evaluate);
  box.addEventListener('input', evaluate);
  evaluate();
}

/* Conecta los campos tipo "lineitems" (p.ej. "Productos entregados" en
   Albaranes): buscador de producto por nombre/código contra Inventario,
   cantidad, botón "+ Añadir" que suma una línea, y lista de líneas ya
   añadidas con opción de quitar cada una. Todo se guarda como JSON en el
   input oculto del campo. */
/* Conecta los campos tipo "signature" (p.ej. Firma de quien entrega / de
   quien recibe en Albaranes): un lienzo donde se dibuja con el ratón o el
   dedo, un botón para borrar y un campo con el nombre de quien firma. Todo
   se guarda como JSON {imagen, nombre} en el input oculto del campo. */
function wireSignatureFields(box, m){
  const fields = m.fields.filter(f=>f.type==='signature');
  if(!fields.length) return;
  fields.forEach(f=>{
    const canvas = box.querySelector(`#sigcanvas-${f.key}`);
    const hidden = box.querySelector(`#sighidden-${f.key}`);
    const nameInput = box.querySelector(`#signame-${f.key}`);
    const clearBtn = box.querySelector(`[data-sigclear="${f.key}"]`);
    if(!canvas || !hidden) return;
    const ctx = canvas.getContext('2d');
    ctx.strokeStyle = '#1a1a1a';
    ctx.lineWidth = 2.2;
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';

    let data = {imagen:'', nombre:''};
    try{ data = {...data, ...JSON.parse(hidden.value||'{}')}; }catch(e){}

    function clearCanvas(){
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(0,0,canvas.width,canvas.height);
    }
    clearCanvas();
    if(data.imagen){
      const img = new Image();
      img.onload = ()=> ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
      img.src = data.imagen;
    }

    function saveState(){
      data.imagen = canvas.toDataURL('image/png');
      hidden.value = JSON.stringify(data);
      hidden.dispatchEvent(new Event('change', {bubbles:true}));
    }
    function isBlank(){
      // Comprueba si el lienzo sigue completamente en blanco (para no
      // guardar una "firma" vacía si nadie ha dibujado nada).
      const blank = document.createElement('canvas');
      blank.width = canvas.width; blank.height = canvas.height;
      const bctx = blank.getContext('2d');
      bctx.fillStyle = '#ffffff'; bctx.fillRect(0,0,blank.width,blank.height);
      return canvas.toDataURL() === blank.toDataURL();
    }

    let drawing = false;
    function pos(e){
      const rect = canvas.getBoundingClientRect();
      const cx = (e.touches ? e.touches[0].clientX : e.clientX) - rect.left;
      const cy = (e.touches ? e.touches[0].clientY : e.clientY) - rect.top;
      return { x: cx * (canvas.width/rect.width), y: cy * (canvas.height/rect.height) };
    }
    function start(e){
      e.preventDefault();
      drawing = true;
      const p = pos(e);
      ctx.beginPath();
      ctx.moveTo(p.x, p.y);
    }
    function move(e){
      if(!drawing) return;
      e.preventDefault();
      const p = pos(e);
      ctx.lineTo(p.x, p.y);
      ctx.stroke();
    }
    function end(e){
      // El modal se reconstruye por completo (box.innerHTML) cada vez que se
      // abre un formulario, así que este canvas puede quedar destruido pero
      // este listener seguiría vivo en window para siempre (uno nuevo por
      // cada vez que se abre un formulario con firma). En cuanto detecta que
      // su canvas ya no está en la página, se autoelimina de window.
      if(!document.body.contains(canvas)){ window.removeEventListener('mouseup', end); return; }
      if(!drawing) return;
      drawing = false;
      if(!isBlank()) saveState();
    }
    canvas.addEventListener('mousedown', start);
    canvas.addEventListener('mousemove', move);
    window.addEventListener('mouseup', end);
    canvas.addEventListener('touchstart', start, {passive:false});
    canvas.addEventListener('touchmove', move, {passive:false});
    canvas.addEventListener('touchend', end);

    if(clearBtn) clearBtn.addEventListener('click', ()=>{
      clearCanvas();
      data.imagen = '';
      hidden.value = JSON.stringify(data);
      hidden.dispatchEvent(new Event('change', {bubbles:true}));
    });
    if(nameInput) nameInput.addEventListener('input', ()=>{
      data.nombre = nameInput.value;
      hidden.value = JSON.stringify(data);
    });
  });
}

async function wireLineItemsFields(box, m){
  const fields = m.fields.filter(f=>f.type==='lineitems');
  if(!fields.length) return;
  const invList = await getList('inventario');

  fields.forEach(f=>{
    const hidden = box.querySelector(`#lineitems-hidden-${f.key}`);
    const rowsEl = box.querySelector(`#lineitems-rows-${f.key}`);
    const searchInput = box.querySelector(`#lineitem-search-${f.key}`);
    const comboList = box.querySelector(`#lineitem-combolist-${f.key}`);
    const qtyInput = box.querySelector(`#lineitem-qty-${f.key}`);
    const addBtn = box.querySelector(`#lineitem-addbtn-${f.key}`);
    const noPriceRow = box.querySelector(`#lineitem-noprice-${f.key}`);
    const priceInput = box.querySelector(`#lineitem-price-${f.key}`);
    const savePriceCheck = box.querySelector(`#lineitem-saveprice-${f.key}`);
    if(!hidden || !rowsEl || !searchInput) return;

    let items = [];
    try{ items = JSON.parse(hidden.value || '[]'); }catch(e){ items = []; }
    let selectedProduct = null;

    // Si el propio módulo tiene el interruptor "Albarán sin precios", se
    // respeta: no se pide precio al añadir productos ni se muestra importe.
    function sinPrecioActivo(){
      const el = box.querySelector('[data-field="sinPrecio"]');
      return el ? !!el.checked : false;
    }

    function renderRows(){
      hidden.value = JSON.stringify(items);
      hidden.dispatchEvent(new Event('change', {bubbles:true})); // recalcula el Total (con IVA) del formulario
      // Si el campo de foto no tiene una propia, se muestra la del primer
      // producto añadido — igual que en Almacén Entradas/Salida.
      if(imageFieldFallbackRefresh['imagen']) imageFieldFallbackRefresh['imagen']();
      const sinPrecio = sinPrecioActivo();
      if(!items.length){
        rowsEl.innerHTML = '<div class="empty-note" style="padding:4px 0;">Todavía no se ha añadido ningún producto.</div>';
        return;
      }
      const totalUd = items.reduce((s,it)=> s + (Number(it.cantidad)||0), 0);
      rowsEl.innerHTML = items.map((it,idx)=>{
        const subtotal = (Number(it.precio)||0) * (Number(it.cantidad)||0);
        const importeCell = sinPrecio ? '' : (it.precio ? '€ '+subtotal.toFixed(2) : '⚠ sin precio');
        return `<div class="lineitem-row">
          <span class="li-nombre">${esc(it.nombre||'—')}${it.codigo?` <span style="color:var(--text-faint);font-size:11px;">${esc(it.codigo)}</span>`:''}</span>
          <span class="li-qty mono">${it.cantidad} ud.</span>
          <span class="li-subtotal mono">${importeCell}</span>
          <button type="button" class="icon-btn danger" data-li-remove="${idx}" title="Quitar">🗑️</button>
        </div>`;
      }).join('') + `<div class="lineitem-row lineitem-total"><span class="li-nombre">Subtotal productos</span><span class="li-qty mono">${totalUd} ud.</span><span class="li-subtotal mono">${(!sinPrecio && items.some(it=>it.precio))?'€ '+items.reduce((s,it)=>s+(Number(it.precio)||0)*(Number(it.cantidad)||0),0).toFixed(2):''}</span><span></span></div>`;
      rowsEl.querySelectorAll('[data-li-remove]').forEach(btn=>{
        btn.addEventListener('click', ()=>{
          items.splice(Number(btn.dataset.liRemove), 1);
          renderRows();
        });
      });
    }
    renderRows();
    const sinPrecioCheckbox = box.querySelector('[data-field="sinPrecio"]');
    if(sinPrecioCheckbox) sinPrecioCheckbox.addEventListener('change', renderRows);

    function updateNoPriceRow(){
      if(!noPriceRow) return;
      // En modo "sin precios" nunca se pide precio al añadir.
      const missing = !sinPrecioActivo() && selectedProduct && !(Number(selectedProduct.precio)>0);
      noPriceRow.style.display = missing ? 'flex' : 'none';
      if(missing && priceInput){ priceInput.value=''; }
    }

    function renderCombo(query){
      const q = query.trim().toLowerCase();
      if(!q){ comboList.classList.remove('open'); return; }
      const matches = invList.filter(p=> (p.nombre||'').toLowerCase().includes(q) || (p.codigo||'').toLowerCase().includes(q)).slice(0,8);
      const sinPrecio = sinPrecioActivo();
      comboList.innerHTML = matches.length
        ? matches.map(p=>`<div class="combo-item" data-pid="${p.id}"><span>${esc(p.nombre)}</span><span class="ci-sub">${sinPrecio ? '' : (p.precio? '€ '+Number(p.precio).toFixed(2)+' · ' : '⚠ sin precio · ')}${esc(p.codigo||'')} · stock ${Number(p.stock)||0}${p.estadoProducto && p.estadoProducto!=='Nuevo' ? ' · '+esc(p.estadoProducto) : ''}${p.equivalencia ? ' · = '+esc(p.equivalencia) : ''}</span></div>`).join('')
        : '<div class="combo-empty">Sin resultados en Inventario</div>';
      comboList.classList.add('open');
      comboList.querySelectorAll('[data-pid]').forEach(el=>{
        el.addEventListener('click', ()=>{
          const p = invList.find(x=>x.id===el.dataset.pid);
          if(!p) return;
          selectedProduct = p;
          searchInput.value = p.nombre;
          comboList.classList.remove('open');
          if(addBtn) addBtn.disabled = false;
          updateNoPriceRow();
          if(noPriceRow && noPriceRow.style.display==='flex' && priceInput){ priceInput.focus(); }
          else { qtyInput.focus(); qtyInput.select(); }
        });
      });
    }
    searchInput.addEventListener('input', ()=>{
      selectedProduct = null;
      if(addBtn) addBtn.disabled = true;
      updateNoPriceRow();
      renderCombo(searchInput.value);
    });
    searchInput.addEventListener('focus', ()=>{ if(searchInput.value) renderCombo(searchInput.value); });
    searchInput.addEventListener('keydown', e=>{ if(e.key==='Escape') comboList.classList.remove('open'); });
    // Igual que con las firmas: este modal se reconstruye entero cada vez
    // que se abre, así que este listener en document se autoelimina en
    // cuanto detecta que su propio combo ya no está en la página (si no,
    // se iría acumulando uno nuevo cada vez que se abre un formulario con
    // líneas de producto).
    document.addEventListener('click', function onDocClick(e){
      if(!document.body.contains(comboList)){ document.removeEventListener('click', onDocClick); return; }
      if(comboList && !comboList.contains(e.target) && e.target!==searchInput) comboList.classList.remove('open');
    });
    async function addCurrentLine(){
      if(!selectedProduct) return;
      const qty = Number(qtyInput.value)||1;
      let precio = sinPrecioActivo() ? 0 : (Number(selectedProduct.precio)||0);
      // Si el producto no tenía precio en Inventario (y no estamos en modo
      // "sin precios"), se usa el que se ha indicado aquí mismo (y, si se
      // marca la casilla, también se guarda en Inventario para la próxima vez).
      if(!sinPrecioActivo() && noPriceRow && noPriceRow.style.display==='flex'){
        precio = Number(priceInput.value)||0;
        if(precio > 0 && savePriceCheck && savePriceCheck.checked){
          selectedProduct.precio = precio;
          const invReal = await getList('inventario');
          const idx = invReal.findIndex(x=>x.id===selectedProduct.id);
          if(idx!==-1){ invReal[idx].precio = precio; await saveList('inventario', invReal); }
        }
      }
      const existing = items.find(it=>it.productoId===selectedProduct.id);
      if(existing) existing.cantidad = (Number(existing.cantidad)||0) + qty;
      else items.push({ productoId: selectedProduct.id, nombre: selectedProduct.nombre, codigo: selectedProduct.codigo||'', precio, cantidad: qty });
      searchInput.value=''; qtyInput.value='1'; selectedProduct=null;
      if(addBtn) addBtn.disabled = true;
      updateNoPriceRow();
      renderRows();
      searchInput.focus();
    }
    if(addBtn) addBtn.addEventListener('click', addCurrentLine);
    qtyInput.addEventListener('keydown', e=>{ if(e.key==='Enter'){ e.preventDefault(); addCurrentLine(); } });
  });
}

/* Conecta los buscadores con autocompletado de los campos tipo "ref"
   (por ejemplo: elegir el Producto en Transportista/Almacén, o el Cliente
   en Albaranes/Servicio Técnico) escribiendo el nombre. */
function wireRefFields(box, m, refListCache, moduleKey, currentRecordId){
  m.fields.filter(f=>f.type==='ref').forEach(f=>{
    const fkey = f.key;
    const wrap = box.querySelector(`[data-reffield="${fkey}"]`);
    if(!wrap) return;
    const input = box.querySelector(`[data-comboinput="${fkey}"]`);
    const hidden = box.querySelector(`.form-field input[type="hidden"][data-field="${fkey}"]`);
    const listEl = box.querySelector(`[data-combolist="${fkey}"]`);
    const hintEl = box.querySelector(`[data-combohint="${fkey}"]`);
    const refModule = MODULES[f.ref];
    let refList = (refListCache && refListCache[f.ref]) || [];
    let hiIndex = -1;

    // Si el formulario tiene un selector "Inventario" (ADTI/ISP) —como en
    // Almacén Salida/Entradas—, el buscador de producto usa la lista que
    // corresponda según lo elegido ahí, en vez de ir siempre a ADTI.
    const tipoSelect = (f.ref === 'inventario') ? box.querySelector('[data-field="inventarioTipo"]') : null;
    if(tipoSelect){
      refList = (refListCache && refListCache[_inventarioKeyFromTipo(tipoSelect.value)]) || [];
      tipoSelect.addEventListener('change', ()=>{
        refList = (refListCache && refListCache[_inventarioKeyFromTipo(tipoSelect.value)]) || [];
        // Al cambiar de inventario, el producto que hubiera elegido antes
        // ya no tiene sentido (pertenece al otro inventario), así que se
        // limpia para evitar líos.
        hidden.value = '';
        input.value = '';
        closeList();
        updateHint();
      });
    }

    function itemSubtext(r){
      if(f.ref === 'inventario'){
        const parts = [`Stock: ${Number(r.stock)||0}`];
        if(r.codigo) parts.push(r.codigo);
        if(r.ubicacion) parts.push(r.ubicacion);
        if(r.estadoProducto && r.estadoProducto!=='Nuevo') parts.push(r.estadoProducto);
        if(r.equivalencia) parts.push('= '+r.equivalencia);
        return parts.join(' · ');
      }
      return '';
    }
    /* Busca coincidencias en todos los campos relevantes del módulo
       referenciado (no solo el nombre): p.ej. en Inventario también por
       código, categoría, proveedor, ubicación, stock o precio.
       La comparación es por PALABRAS, ignorando acentos, mayúsculas y
       puntuación: así "cable AISENS HDMI" encuentra "Cable AISENS V1.4
       HDMI, negro" aunque el texto escrito no sea idéntico ni esté en el
       mismo orden — antes, si no coincidía carácter a carácter, la app
       decía "no existe" aunque el producto sí estuviera en Inventario, y
       eso acababa creando duplicados. */
    const searchableFields = [...new Set([
      f.refLabel,
      ...((refModule.search && refModule.search.length) ? refModule.search : []),
      'stock', 'precio', 'ubicacion'
    ])];
    function matchesQuery(r, q){
      const qWords = _normPalabras(q).split(' ').filter(Boolean);
      if(!qWords.length) return false;
      const texto = _normPalabras(searchableFields.map(fk => r[fk] ?? '').join(' '));
      return qWords.every(w => texto.includes(w));
    }
    /* Si el texto escrito coincide con algo (por nombre, código, ubicación,
       categoría...), NO se ofrece "crear nuevo" — se comporta igual que si
       hubieras escrito directamente el nombre de un producto existente. */
    function hasAnyMatch(text){
      const q = (text||'').trim().toLowerCase();
      if(!q) return true;
      return refList.some(r=> matchesQuery(r, q));
    }

    /* Cuando se elige un producto de Inventario, carga sus datos en los
       campos del formulario actual si están vacíos: descripción, imagen,
       y muestra el stock actual disponible como referencia. */
    function autofillFromProduct(prod){
      if(!prod) return;
      // Al elegir un Cliente en Albaranes/Servicio Técnico, se rellena la
      // "Dirección de entrega" con la dirección física que ya tenga
      // guardada ese cliente (calle, población...). El nombre, teléfono y
      // email del cliente NO se repiten aquí porque ya se muestran aparte
      // en los datos del cliente de la vista previa/PDF.
      if(f.ref === 'clientes'){
        const addrEl = box.querySelector('[data-field="direccionEntrega"]');
        if(addrEl && !addrEl.value.trim()){
          const lineas = [];
          if(prod.calle) lineas.push(prod.calle);
          const cpPoblacion = [prod.cp, prod.poblacion].filter(Boolean).join(' ');
          if(cpPoblacion) lineas.push(cpPoblacion);
          if(prod.provincia) lineas.push(prod.provincia);
          if(prod.pais) lineas.push(prod.pais);
          if(lineas.length) addrEl.value = lineas.join('\n');
        }
        return;
      }
      if(moduleKey === 'manuales'){
        const modeloEl = box.querySelector('[data-field="modelo"]');
        if(modeloEl && !modeloEl.value.trim()) modeloEl.value = prod.modelo || prod.nombre || '';
        const marcaEl = box.querySelector('[data-field="marca"]');
        if(marcaEl && !marcaEl.value.trim() && prod.proveedor) marcaEl.value = prod.proveedor;
        return;
      }
      if(f.ref !== 'inventario') return;
      // Rellena campos de texto vacíos cuyo propósito coincide con el producto
      // (descripción/nombre de lo que se mueve, código de producto y ubicación habitual).
      ['contenido','nombre'].forEach(key=>{
        const el = box.querySelector(`[data-field="${key}"]`);
        if(el && el.tagName==='INPUT' && el.type==='text' && !el.value.trim()){
          el.value = prod.nombre || '';
        }
      });
      // "ubicacion" en Almacén Salida es en realidad el Código de producto (el de Inventario).
      const codigoProdEl = box.querySelector('[data-field="ubicacion"]');
      if(codigoProdEl && codigoProdEl.tagName==='INPUT' && codigoProdEl.type==='text' && !codigoProdEl.value.trim() && prod.codigo){
        codigoProdEl.value = prod.codigo;
      }
      // "estante" en Almacén Salida es la Ubicación física habitual del producto.
      const estanteEl = box.querySelector('[data-field="estante"]');
      if(estanteEl && estanteEl.tagName==='INPUT' && estanteEl.type==='text' && !estanteEl.value.trim() && prod.ubicacion){
        estanteEl.value = prod.ubicacion;
      }
      // La foto: si este registro no tiene una propia, se muestra la del
      // producto como respaldo (sin guardarla como si fuera propia — ver
      // imageFieldFallbackRefresh). Así sigue reflejando la foto actual del
      // producto aunque cambie más adelante.
      if(imageFieldFallbackRefresh['imagen']) imageFieldFallbackRefresh['imagen']();
      const stockHintEl = box.querySelector(`[data-stockhint="${fkey}"]`);
      if(stockHintEl) stockHintEl.innerHTML = buildProductInfoText(prod);
      // En Almacén Salida: si el tipo ya está en "Devuelto", rellena
      // "Cantidad total a gestionar" con lo que sigue pendiente de devolver
      // de este producto (lo que salió por Salida/Prestado, menos lo ya
      // devuelto antes), para no tener que ir a mirarlo aparte.
      if(moduleKey === 'almacen') fillPendingReturnQty(box, prod.id, currentRecordId);
    }

    // En Almacén Salida: si cambias el Tipo de movimiento a "Devuelto"
    // DESPUÉS de haber elegido ya el producto, rellena igualmente lo
    // pendiente de devolver.
    if(moduleKey === 'almacen'){
      const tipoEl = box.querySelector('[data-field="tipo"]');
      if(tipoEl){
        tipoEl.addEventListener('change', ()=>{
          if(tipoEl.value !== 'Devuelto') return;
          const hiddenRef = box.querySelector(`.form-field input[type="hidden"][data-field="${fkey}"]`);
          const pid = hiddenRef ? hiddenRef.value : '';
          if(pid) fillPendingReturnQty(box, pid, currentRecordId);
        });
      }
    }

    /* Crea un registro nuevo en el módulo referenciado (p.ej. un producto
       nuevo en Inventario) cuando el texto escrito no existe todavía.
       Abre el formulario COMPLETO de ese módulo (igual que "Nuevo Artículo")
       en una ventana apilada, para poder rellenar código, precio, imagen, etc.
       Al guardar, el registro nuevo queda seleccionado automáticamente aquí. */
    function createAndSelect(name){
      const clean = name.trim();
      if(!clean) return;
      closeList();
      const prefill = { [f.refLabel]: clean };
      if(f.ref === 'inventario'){
        prefill.codigo = generateNextProductCode(refList);
      }
      openForm(f.ref, null, {
        overlayId: 'modal-overlay-2',
        boxId: 'modal-box-2',
        prefill,
        skipRender: true,
        headerNote: `Se creará en ${esc(refModule.label)} y quedará seleccionado automáticamente al guardar.`,
        onSaved: (newRec)=>{
          refList.push(newRec);
          hidden.value = newRec.id;
          input.value = newRec[f.refLabel] || clean;
          updateHint();
          autofillFromProduct(newRec);
        }
      });
    }

    /* Aviso permanente (no desaparece al hacer clic en otro campo) que avisa
       cuando el texto escrito no coincide con ningún registro existente. */
    function updateHint(){
      const text = input.value.trim();
      if(f.noCrearDesdeAqui){
        // Este campo es opcional y no tiene sentido dar de alta un producto
        // nuevo desde aquí (no es un formulario de movimiento de stock) —
        // así que, a diferencia de otros campos "ref" de la app, aquí NUNCA
        // se muestra ningún aviso de "no existe" ni botón de crear. Si lo
        // escrito no coincide con nada, sencillamente no se guarda ningún
        // enlace (el campo se queda vacío) y punto — sin interrumpir, para
        // que se pueda usar Modelo/Marca a mano sin ningún obstáculo.
        hintEl.style.display = 'none';
        hintEl.innerHTML = '';
        return;
      }
      if(!text || hidden.value || hasAnyMatch(text)){
        hintEl.style.display = 'none';
        hintEl.innerHTML = '';
        return;
      }
      hintEl.style.display = 'flex';
      hintEl.innerHTML = `
        <span>🆕 "<b>${esc(text)}</b>" no existe en ${esc(refModule.label)}.</span>
        <button type="button" data-hintcreate="1">➕ Crear ${esc(refModule.singular.toLowerCase())}</button>
      `;
      hintEl.querySelector('[data-hintcreate]').addEventListener('click', ()=> createAndSelect(text));
    }

    function renderList(filterText){
      const q = (filterText||'').trim().toLowerCase();
      const matches = q ? refList.filter(r=> matchesQuery(r, q)) : refList;
      const anyMatch = hasAnyMatch(filterText);
      hiIndex = -1;
      let html = `<div class="combo-clear" data-comboclear="1">— Sin asignar —</div>`;
      if(q && !anyMatch && !f.noCrearDesdeAqui){
        html += `<div class="combo-create" data-combocreate="1">➕ Crear ${esc(refModule.singular.toLowerCase())} nuevo: "${esc(filterText.trim())}"</div>`;
      }
      if(!matches.length){
        html += `<div class="combo-empty">Sin resultados para "${esc(filterText)}".${(q && !f.noCrearDesdeAqui) ? ' Usa la opción de arriba para crearlo.' : ''}</div>`;
      } else {
        html += matches.slice(0,60).map(r=>{
          const sub = itemSubtext(r);
          return `<div class="combo-item" data-comboid="${r.id}" data-combolabel="${esc(r[f.refLabel])}">
            <span>${esc(r[f.refLabel] || '(sin nombre)')}</span>
            ${sub ? `<span class="ci-sub">${esc(sub)}</span>` : ''}
          </div>`;
        }).join('');
      }
      listEl.innerHTML = html;
      listEl.classList.add('open');
      listEl.querySelector('[data-comboclear]').addEventListener('click', ()=>{
        hidden.value = ''; input.value = ''; closeList(); updateHint(); input.focus();
      });
      const createEl = listEl.querySelector('[data-combocreate]');
      if(createEl){
        createEl.addEventListener('mousedown', ev=>{ ev.preventDefault(); createAndSelect(filterText); });
      }
      listEl.querySelectorAll('[data-comboid]').forEach(el=>{
        el.addEventListener('mousedown', ev=>{
          ev.preventDefault();
          hidden.value = el.dataset.comboid;
          input.value = el.dataset.combolabel;
          closeList();
          updateHint();
          const prod = refList.find(r=>r.id===el.dataset.comboid);
          autofillFromProduct(prod);
        });
      });
    }
    function closeList(){ listEl.classList.remove('open'); }

    input.addEventListener('focus', ()=> renderList(input.value));
    input.addEventListener('input', ()=>{ hidden.value=''; renderList(input.value); updateHint(); });
    input.addEventListener('blur', ()=>{
      setTimeout(()=>{
        closeList();
        // Si al salir del campo el texto no está enlazado a ningún registro
        // pero solo hay UNA coincidencia posible (por cualquier campo:
        // ubicación, código, categoría...), la seleccionamos sola — así no
        // hace falta hacer clic manualmente si ya está claro cuál es.
        if(!hidden.value && input.value.trim()){
          const q = input.value.trim().toLowerCase();
          const onlyMatch = refList.filter(r=> matchesQuery(r, q));
          if(onlyMatch.length === 1){
            const r = onlyMatch[0];
            hidden.value = r.id;
            input.value = r[f.refLabel] || input.value;
            autofillFromProduct(r);
          }
        }
        // Si sigue sin coincidir con nada, el texto se queda ahí y el aviso
        // permanente ofrece crearlo, aunque el usuario haya hecho clic en
        // otro campo del formulario.
        updateHint();
      }, 150);
    });
    input.addEventListener('keydown', e=>{
      const items = Array.from(listEl.querySelectorAll('[data-comboid]'));
      const createEl = listEl.querySelector('[data-combocreate]');
      if(e.key==='Escape'){ closeList(); return; }
      if(e.key==='ArrowDown' || e.key==='ArrowUp'){
        e.preventDefault();
        if(!items.length) return;
        hiIndex = e.key==='ArrowDown' ? Math.min(hiIndex+1, items.length-1) : Math.max(hiIndex-1, 0);
        items.forEach((el,i)=> el.classList.toggle('hi', i===hiIndex));
        items[hiIndex].scrollIntoView({block:'nearest'});
      } else if(e.key==='Enter'){
        e.preventDefault();
        if(hiIndex>=0 && items[hiIndex]){
          hidden.value = items[hiIndex].dataset.comboid;
          input.value = items[hiIndex].dataset.combolabel;
          closeList();
          updateHint();
        } else if(createEl){
          createAndSelect(input.value);
        }
      }
    });
  });
}

/* Convierte una URL de imagen externa (elegida en el buscador) en un dataURL
   comprimido para guardarla igual que una subida manual, si el servidor lo permite (CORS). */
function urlToDataURL(url, maxWidth, quality){
  return new Promise((resolve)=>{
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = ()=>{
      try{
        let w = img.width, h = img.height;
        if(w > maxWidth){ h = Math.round(h * maxWidth / w); w = maxWidth; }
        const canvas = document.createElement('canvas');
        canvas.width = w; canvas.height = h;
        canvas.getContext('2d').drawImage(img, 0, 0, w, h);
        resolve(canvas.toDataURL('image/jpeg', quality));
      } catch(e){
        resolve(url); // el servidor no permitió leer los píxeles: guardamos el enlace tal cual
      }
    };
    img.onerror = ()=> resolve(url);
    img.src = url;
  });
}

/* Registro de "setters" activos por campo de imagen, para que la ventana
   emergente de búsqueda sepa a qué campo del formulario devolver la foto elegida. */
const imageFieldSetters = {};

window.addEventListener('message', function(ev){
  const d = ev.data;
  if(!d || d.type !== 'suite-image-pick') return;
  const setter = imageFieldSetters[d.field];
  if(!setter) return;
  toast('Cargando imagen seleccionada…', '⏳');
  urlToDataURL(d.url, 480, 0.75).then(finalUrl=>{
    setter(finalUrl);
    if(finalUrl.indexOf('data:image') === 0){
      toast('Imagen añadida (se incrustará también en el PDF)');
    } else {
      // El sitio de origen no permitió leer la imagen (sin CORS): se ve en
      // la app, pero NO se puede incrustar dentro de un PDF, solo un enlace
      // funciona igual pegando la imagen copiada en vez de su URL.
      toast('Imagen añadida, pero esta web no deja incrustarla en el PDF. Usa "📋 Pegar la imagen copiada" para que sí salga en el PDF.', '⚠️', 6500);
    }
  });
});

/* Abre una ventana emergente con un buscador de imágenes (Wikimedia Commons,
   sin necesidad de clave de API ni backend) donde el usuario elige una foto
   con un clic y esta se guarda automáticamente en el campo correspondiente. */
function openImageSearchWindow(fkey, initialQuery){
  // Se abre SIN indicar tamaño/posición a propósito: así el navegador la
  // trata como una pestaña normal (junto a la de Gestión Almacén) en vez de
  // como una ventana flotante aparte.
  const win = window.open('', 'suite_img_picker_'+fkey);
  if(!win){
    toast('El navegador bloqueó la ventana emergente. Permite las ventanas emergentes para este sitio.', '⚠️');
    return;
  }
  const safeField = JSON.stringify(fkey);
  const safeQuery = JSON.stringify(initialQuery || '');
  win.document.open();
  win.document.write(`<!DOCTYPE html><html lang="es"><head><meta charset="UTF-8"><title>Buscar imagen</title>
<meta name="viewport" content="width=device-width,initial-scale=1">
<style>
  :root{--bg:#F6F8FF;--card:#FFFFFF;--card2:#F8FAFC;--border:#E2E8F0;--accent:#4F46E5;--accent2:#6366F1;--text:#0F172A;--dim:#64748B;--soft:#EEF2FF;}
  *{box-sizing:border-box;}
  body{margin:0;font-family:Inter,system-ui,-apple-system,"Segoe UI",sans-serif;background:var(--bg);color:var(--text);font-size:14px;-webkit-font-smoothing:antialiased;}
  .topline{height:3px;background:linear-gradient(90deg,#4F46E5,#06B6D4,#10B981,#F59E0B,#EC4899);}
  .head{display:flex;align-items:center;gap:10px;padding:14px 24px;background:#fff;border-bottom:1px solid var(--border);}
  .head h1{margin:0;font-size:17px;font-weight:700;letter-spacing:-.01em;color:#312E81;flex:1;}
  .head h1 small{font-weight:500;color:var(--dim);font-size:12.5px;margin-left:8px;}
  .wrap{max-width:1180px;margin:0 auto;padding:20px 24px 8px;}
  .panel{background:var(--card);border:1px solid var(--border);border-radius:14px;box-shadow:0 1px 2px rgba(15,23,42,.05);padding:14px;margin-bottom:14px;}
  .bar{display:flex;gap:8px;}
  .bar input{flex:1;height:42px;padding:0 14px;border-radius:10px;border:1px solid var(--border);background:#fff;color:var(--text);font-size:14.5px;outline:none;transition:border-color .15s,box-shadow .15s;}
  .bar input:focus{border-color:var(--accent2);box-shadow:0 0 0 3px rgba(99,102,241,.18);}
  button{font-family:inherit;}
  .bar button,.btn{height:42px;padding:0 18px;border-radius:10px;border:none;background:linear-gradient(135deg,#6366F1,#4F46E5 55%,#4338CA);color:#fff;font-weight:600;font-size:13.5px;cursor:pointer;box-shadow:0 1px 2px rgba(79,70,229,.3),0 4px 10px -4px rgba(79,70,229,.45);transition:filter .15s,transform .1s;white-space:nowrap;}
  .bar button:hover{filter:brightness(1.08);}
  .bar button:active{transform:translateY(1px);}
  .bar .gbtn{background:#fff;color:var(--accent);border:1.5px solid #A5B4FC;box-shadow:none;}
  .bar .gbtn:hover{background:var(--soft);border-color:var(--accent2);filter:none;}
  .bar .sec{background:#fff;color:var(--dim);border:1px solid var(--border);box-shadow:none;}
  .bar .sec:hover{color:var(--text);background:var(--card2);filter:none;}
  .pasos{margin-top:10px;padding:9px 12px;border-radius:10px;background:var(--soft);color:#3730A3;font-size:12.5px;line-height:1.5;}
  kbd{background:#fff;border:1px solid #C7D2FE;border-bottom-width:2px;border-radius:5px;padding:0 5px;font-size:11.5px;font-family:inherit;}
  .clipprev{display:flex;align-items:center;gap:14px;margin-top:10px;padding:10px 12px;border-radius:12px;border:2px solid #10B981;background:#ECFDF5;}
  .clipprev img{width:64px;height:64px;object-fit:cover;border-radius:8px;border:1px solid var(--border);background:#fff;}
  .clipprev > div{flex:1;font-size:13.5px;}
  .clipprev .btn{height:36px;padding:0 14px;border-radius:10px;border:none;color:#fff;font-weight:600;cursor:pointer;background:linear-gradient(135deg,#10B981,#059669);box-shadow:none;}
  body.arrastrando::after{content:"Suelta la imagen aquí";position:fixed;inset:12px;border:3px dashed var(--accent2);border-radius:18px;background:rgba(238,242,255,.92);display:flex;align-items:center;justify-content:center;font-size:22px;font-weight:700;color:var(--accent);z-index:50;}
  .closebtn{background:#fff !important;color:var(--dim) !important;border:1px solid var(--border) !important;box-shadow:none !important;flex-shrink:0;height:36px !important;padding:0 14px !important;font-size:13px !important;}
  .closebtn:hover{color:#B91C1C !important;border-color:#FCA5A5 !important;background:#FEF2F2 !important;}
  .tools{display:grid;grid-template-columns:1fr 1.2fr;gap:14px;margin-bottom:14px;}
  @media(max-width:820px){.tools{grid-template-columns:1fr;}}
  .tools .panel{margin:0;}
  .ttl{font-size:11px;font-weight:700;letter-spacing:.06em;text-transform:uppercase;color:var(--accent);margin:0 0 4px;}
  .sub{font-size:12.5px;color:var(--dim);margin:0 0 10px;line-height:1.45;}
  .extbar{display:flex;gap:8px;flex-wrap:wrap;}
  .extbtn{display:inline-flex;align-items:center;gap:6px;padding:9px 14px;border-radius:10px;border:1px solid var(--border);background:#fff;color:var(--text);font-size:13px;font-weight:600;cursor:pointer;transition:all .15s;}
  .extbtn:hover{border-color:var(--accent2);background:var(--soft);color:var(--accent);}
  .pastebtn{display:flex;align-items:center;justify-content:center;gap:8px;width:100%;padding:14px;border-radius:12px;border:2px dashed #A5B4FC;background:var(--soft);color:var(--accent);font-size:14px;font-weight:700;cursor:pointer;transition:all .15s;}
  .pastebtn:hover{background:#E0E7FF;border-color:var(--accent2);}
  .pastehint{font-size:12px;color:var(--dim);text-align:center;margin-top:8px;line-height:1.4;}
  .howto{display:none;}
  .status{padding:6px 2px 12px;color:var(--dim);font-size:13px;display:flex;align-items:center;gap:8px;}
  .status.loading::before{content:"";width:14px;height:14px;border:2px solid #C7D2FE;border-top-color:var(--accent);border-radius:50%;animation:giro .7s linear infinite;flex-shrink:0;}
  @keyframes giro{to{transform:rotate(360deg);}}
  .grid{display:grid;grid-template-columns:repeat(auto-fill,minmax(170px,1fr));gap:12px;padding:0 0 18px;}
  .tile{position:relative;cursor:pointer;border-radius:12px;overflow:hidden;border:1px solid var(--border);background:#fff;aspect-ratio:1;box-shadow:0 1px 2px rgba(15,23,42,.05);transition:border-color .15s,transform .15s,box-shadow .15s;}
  .tile:hover{border-color:var(--accent2);transform:translateY(-3px);box-shadow:0 10px 22px -10px rgba(79,70,229,.45);}
  .tile img{width:100%;height:100%;object-fit:cover;display:block;background:var(--card2);}
  .tile::after{content:"✓ Elegir";position:absolute;left:8px;bottom:8px;padding:4px 10px;border-radius:999px;background:var(--accent);color:#fff;font-size:11.5px;font-weight:600;opacity:0;transform:translateY(4px);transition:all .15s;}
  .tile:hover::after{opacity:1;transform:none;}
  .tile.skel{cursor:default;border-color:var(--border);background:linear-gradient(100deg,#EEF2FF 30%,#F8FAFF 50%,#EEF2FF 70%);background-size:200% 100%;animation:brillo 1.2s linear infinite;}
  .tile.skel:hover{transform:none;box-shadow:none;border-color:var(--border);} .tile.skel::after{display:none;}
  @keyframes brillo{to{background-position:-200% 0;}}
  .credit{padding:14px 24px 22px;color:var(--dim);font-size:11.5px;text-align:center;border-top:1px solid var(--border);background:#fff;}
  ::-webkit-scrollbar{width:10px;} ::-webkit-scrollbar-thumb{background:#C7D2FE;border-radius:20px;border:2px solid var(--bg);} ::-webkit-scrollbar-thumb:hover{background:#A5B4FC;}
</style></head>
<body>
  <div class="topline"></div>
  <div class="head">
    <h1>🖼️ Buscar imagen<small>Elige una foto para el producto</small></h1>
    <button type="button" id="closeWin" class="closebtn" title="Cerrar sin elegir ninguna imagen">✕ Cerrar</button>
  </div>
  <div class="wrap">
    <div class="panel">
      <div class="bar">
        <input id="q" type="text" placeholder="Nombre o modelo del producto…" autofocus>
        <button id="go">🔍 Buscar imágenes libres</button>
      </div>
    </div>
    <div class="tools">
      <div class="panel">
        <p class="ttl">Fotos de productos comerciales</p>
        <p class="sub">Google y Bing no se pueden mostrar aquí dentro: se abren en otra pestaña.</p>
        <div class="extbar">
          <button type="button" class="extbtn" id="lnkGoogle">🔎 Google Imágenes ↗</button>
          <button type="button" class="extbtn" id="lnkBing">🔎 Bing Imágenes ↗</button>
        </div>
      </div>
      <div class="panel">
        <p class="ttl">Traer la foto de vuelta</p>
        <button class="pastebtn" id="pasteBtn">📋 Pegar la imagen copiada</button>
        <div class="pastehint" id="pasteHint">Clic derecho sobre la foto → "Copiar imagen" → vuelve aquí: se detecta sola (o pulsa Ctrl+V, o arrastra la foto a esta ventana).</div>
        <div id="clipPrev" class="clipprev" style="display:none">
          <img id="clipImg" alt=""><div><b>Imagen copiada detectada</b><div class="sub" style="margin:2px 0 0">¿Es la que quieres?</div></div>
          <button class="btn" id="clipUse">✓ Usar</button>
        </div>
      </div>
    </div>
    <div class="status" id="status">Escribe algo y pulsa "Buscar imágenes libres" (Wikimedia · Openverse · DuckDuckGo), o usa Google/Bing.</div>
    <div class="grid" id="grid"></div>
  </div>
  <div class="credit">Búsqueda en cascada: Wikimedia Commons → Openverse → DuckDuckGo · Haz clic en una foto para seleccionarla y volver</div>
  <script>
    var FIELD = ${safeField};
    var qEl = document.getElementById('q');
    var statusEl = document.getElementById('status');
    var gridEl = document.getElementById('grid');
    qEl.value = ${safeQuery};

    function pickImageAndClose(url){
      try{ if(String(url).indexOf('data:') === 0) localStorage.setItem('suite_img_ultima_usada', url.length + ':' + url.slice(-120)); }catch(e){}
      if(window.opener && !window.opener.closed){
        window.opener.postMessage({ type:'suite-image-pick', field: FIELD, url: url }, '*');
      }
      window.close();
    }

    // Botón "Pegar imagen copiada": lee directamente los bytes de la imagen
    // que se haya copiado (clic derecho → Copiar imagen, en Google/Bing/donde
    // sea) y la selecciona al instante, sin tener que escribir ninguna URL.
    var pasteBtn = document.getElementById('pasteBtn');
    var pasteHint = document.getElementById('pasteHint');
    pasteBtn.addEventListener('click', function(){
      if(!navigator.clipboard || !navigator.clipboard.read){
        pasteHint.textContent = 'Este navegador no permite leer el portapapeles así. Copia la "dirección de la imagen" en su lugar y pégala arriba en el buscador.';
        return;
      }
      pasteHint.textContent = 'Leyendo el portapapeles…';
      navigator.clipboard.read().then(function(items){
        for(var i=0;i<items.length;i++){
          var item = items[i];
          var imgType = item.types.find(function(t){ return t.indexOf('image/') === 0; });
          if(imgType){
            item.getType(imgType).then(function(blob){
              var reader = new FileReader();
              reader.onload = function(){ pickImageAndClose(reader.result); };
              reader.readAsDataURL(blob);
            });
            return;
          }
        }
        pasteHint.textContent = 'No hay ninguna imagen copiada en el portapapeles. Copia la foto (clic derecho → Copiar imagen) y vuelve a intentarlo.';
      }).catch(function(){
        pasteHint.textContent = 'No se pudo leer el portapapeles (el navegador puede estar pidiendo permiso arriba, o hace falta https). Prueba a pegar la URL de la imagen en el buscador de arriba en su lugar.';
      });
    });

    // ---- Traer la foto de Google/Bing sin escribir nada ----
    function leerArchivoImagen(file){
      if(!file || String(file.type).indexOf('image/') !== 0) return false;
      var rd = new FileReader();
      rd.onload = function(){ pickImageAndClose(rd.result); };
      rd.readAsDataURL(file);
      return true;
    }
    // Ctrl+V en cualquier punto de la ventana (no pide ningún permiso)
    document.addEventListener('paste', function(e){
      var items = (e.clipboardData && e.clipboardData.items) || [];
      for(var i=0;i<items.length;i++){
        if(items[i].kind === 'file' && leerArchivoImagen(items[i].getAsFile())){ e.preventDefault(); return; }
      }
      var txt = e.clipboardData && e.clipboardData.getData('text');
      if(txt && looksLikeImageUrl(txt) && document.activeElement !== qEl){ e.preventDefault(); pickImageAndClose(txt.trim()); }
    });
    // Arrastrar una foto (o su enlace) desde otra pestaña/ventana
    ['dragenter','dragover'].forEach(function(t){ document.addEventListener(t, function(e){ e.preventDefault(); document.body.classList.add('arrastrando'); }); });
    ['dragleave','drop'].forEach(function(t){ document.addEventListener(t, function(e){ if(t==='drop' || e.target === document.documentElement || !e.relatedTarget) document.body.classList.remove('arrastrando'); }); });
    document.addEventListener('drop', function(e){
      e.preventDefault(); document.body.classList.remove('arrastrando');
      var dt = e.dataTransfer; if(!dt) return;
      if(dt.files && dt.files.length && leerArchivoImagen(dt.files[0])) return;
      var url = dt.getData('text/uri-list') || dt.getData('text/plain');
      if(url && looksLikeImageUrl(url.split('\\n')[0])) pickImageAndClose(url.split('\\n')[0].trim());
    });
    // Al volver a esta ventana (después de copiar la foto en Google/Bing) se
    // mira el portapapeles y, si hay una imagen, se ofrece usarla con un clic.
    var clipPrev = document.getElementById('clipPrev'), clipImg = document.getElementById('clipImg'), clipUse = document.getElementById('clipUse');
    var clipDataUrl = '', clipUltimo = '', clipEstado = '', clipLineaBase = false;
    function huella(d){ return d.length + ':' + d.slice(-120); }
    function esUltimaUsada(d){ try{ return localStorage.getItem('suite_img_ultima_usada') === huella(d); }catch(e){ return false; } }
    function avisoClip(t, tipo){
      var h = document.getElementById('pasteHint');
      if(tipo === 'error') h.style.color = '#B45309'; else h.style.color = '';
      h.textContent = t;
    }
    function detectarPortapapeles(){
      if(!navigator.clipboard || !navigator.clipboard.read){ return; }
      if(!document.hasFocus()) return;   // el navegador solo deja leer con la ventana en primer plano
      navigator.clipboard.read().then(function(items){
        clipEstado = 'ok';
        var hayImagen = items.some(function(it){ return it.types.some(function(x){ return x.indexOf('image/') === 0; }); });
        if(!hayImagen) clipLineaBase = true;   // portapapeles sin imagen al abrir: todo lo que llegue después es nuevo
        for(var i=0;i<items.length;i++){
          var t = items[i].types.find(function(x){ return x.indexOf('image/') === 0; });
          if(t){
            items[i].getType(t).then(function(blob){
              var rd = new FileReader();
              rd.onload = function(){
                if(rd.result === clipUltimo) return;
                clipUltimo = rd.result;
                // La imagen que YA estaba copiada al abrir la ventana (o la que se
                // usó la última vez) no se ofrece: la ventana empieza limpia y solo
                // avisa de las imágenes que se copien DESPUÉS.
                if(!clipLineaBase){ clipLineaBase = true; return; }
                if(esUltimaUsada(rd.result)) return;
                clipDataUrl = rd.result;
                clipImg.src = clipDataUrl; clipPrev.style.display = 'flex';
              };
              rd.readAsDataURL(blob);
            });
            return;
          }
        }
      }).catch(function(err){
        // Sin permiso (o el navegador lo está preguntando): se avisa de forma visible.
        if(clipEstado !== 'error'){
          clipEstado = 'error';
          avisoClip('⚠️ El navegador no deja leer el portapapeles solo. Pulsa "Pegar la imagen copiada", o Ctrl+V, o dale a "Permitir" cuando aparezca el aviso arriba del todo.', 'error');
        }
      });
    }
    clipUse.addEventListener('click', function(){ if(clipDataUrl) pickImageAndClose(clipDataUrl); });
    // Se mira al volver a la ventana (varios eventos, según navegador) y, mientras
    // está a la vista, cada 1,5 s: así sale sola sin tener que tocar nada.
    window.addEventListener('focus', function(){ setTimeout(detectarPortapapeles, 150); });
    document.addEventListener('visibilitychange', function(){ if(!document.hidden) setTimeout(detectarPortapapeles, 200); });
    document.addEventListener('mousemove', (function(){ var t=0; return function(){ var n=Date.now(); if(n-t>1500){ t=n; detectarPortapapeles(); } }; })());   // el movimiento del ratón cuenta como gesto y permite el permiso
    setInterval(detectarPortapapeles, 1500);
    document.addEventListener('click', function(){ detectarPortapapeles(); });
    setTimeout(detectarPortapapeles, 600);

    function updateExtLinks(){
      var term = encodeURIComponent(qEl.value.trim());
      window._googleImgUrl = 'https://www.google.com/search?tbm=isch&q=' + term;
      window._bingImgUrl = 'https://www.bing.com/images/search?q=' + term;
    }
    qEl.addEventListener('input', updateExtLinks);
    updateExtLinks();
    document.getElementById('closeWin').addEventListener('click', function(){ window.close(); });
    // Se abre con window.open() en vez de un enlace normal target="_blank":
    // esta ventana de búsqueda es un popup pequeño sin pestañas propias, y en
    // algunos navegadores un enlace normal navega DENTRO de ella en vez de
    // abrir una ventana aparte, cerrando de hecho la búsqueda. Así se
    // garantiza que se abre una ventana nueva y esta se queda abierta.
    document.getElementById('lnkGoogle').addEventListener('click', function(){
      window.open(window._googleImgUrl, '_blank');
    });
    document.getElementById('lnkBing').addEventListener('click', function(){
      window.open(window._bingImgUrl, '_blank');
    });

    // Si lo que se pega/escribe ya es una URL de imagen (viene de Google/Bing
    // copiada), se usa directamente en vez de buscarla.
    function looksLikeImageUrl(text){
      return /^https?:\\/\\//i.test(text.trim());
    }
    function renderGrid(results){
      gridEl.innerHTML = '';
      results.forEach(function(item){
        var tile = document.createElement('div');
        tile.className = 'tile';
        var img = document.createElement('img');
        img.src = item.thumb; img.loading = 'lazy';
        if(item.title) img.title = item.title;
        tile.appendChild(img);
        tile.addEventListener('click', function(){ pickImageAndClose(item.full); });
        gridEl.appendChild(tile);
      });
    }

    // Tres fuentes en cascada, igual que en la app de escritorio: Wikimedia
    // Commons → Openverse → DuckDuckGo. Se usa la primera que dé resultados.
    function srcWikimedia(term){
      var url = 'https://commons.wikimedia.org/w/api.php?action=query&generator=search&gsrnamespace=6&gsrsearch='
        + encodeURIComponent(term) + '&gsrlimit=30&prop=imageinfo&iiprop=url|mime&iiurlwidth=320&format=json&origin=*';
      return fetch(url).then(function(r){ return r.json(); }).then(function(data){
        var pages = (data.query && data.query.pages) ? data.query.pages : {};
        return Object.keys(pages).map(function(k){ return pages[k]; })
          .filter(function(p){ return p.imageinfo && p.imageinfo[0] && p.imageinfo[0].thumburl; })
          .filter(function(p){ var mime = p.imageinfo[0].mime || ''; return mime.indexOf('image/') === 0 && mime.indexOf('svg') === -1; })
          .map(function(p){ return { thumb: p.imageinfo[0].thumburl, full: p.imageinfo[0].url, title: (p.title||'').replace('File:','') }; });
      });
    }
    function srcOpenverse(term){
      var url = 'https://api.openverse.org/v1/images/?q=' + encodeURIComponent(term) + '&page_size=24';
      return fetch(url, {headers:{'Accept':'application/json'}}).then(function(r){ return r.json(); }).then(function(data){
        return (data.results||[]).map(function(item){
          return { thumb: item.thumbnail || item.url, full: item.url || item.thumbnail, title: item.title || '' };
        }).filter(function(it){ return it.thumb; });
      });
    }
    function srcDuckDuckGo(term){
      var searchUrl = 'https://duckduckgo.com/?q=' + encodeURIComponent(term) + '&iax=images&ia=images';
      return fetch(searchUrl, {headers:{'Accept-Language':'es-ES,es;q=0.9'}}).then(function(r){ return r.text(); }).then(function(html){
        var m = html.match(/vqd=['"]([^'"]+)['"]/) || html.match(/"vqd"\\s*:\\s*"([^"]+)"/);
        var vqd = m ? m[1] : '3-1';
        var api = 'https://duckduckgo.com/i.js?l=es-es&o=json&q=' + encodeURIComponent(term) + '&vqd=' + encodeURIComponent(vqd) + '&f=,,,,,&p=1&s=0';
        return fetch(api, {headers:{'Accept':'application/json, */*'}}).then(function(r){ return r.json(); }).then(function(data){
          return (data.results||[]).slice(0,24).map(function(item){
            return { thumb: item.thumbnail || item.image, full: item.image || item.thumbnail, title: item.title || '' };
          }).filter(function(it){ return it.thumb; });
        });
      });
    }
    // Búsqueda DIRECTA: las tres fuentes se lanzan a la vez y los resultados
    // salen en cuanto llega la primera (sin esperar a que falle la anterior).
    // Mientras se escribe se busca sola (con una pequeña pausa), y una
    // búsqueda nueva descarta los resultados tardíos de la anterior.
    var searchToken = 0, lastTerm = '';
    function placeholders(n){
      gridEl.innerHTML = '';
      for(var k=0;k<n;k++){ var d=document.createElement('div'); d.className='tile skel'; gridEl.appendChild(d); }
    }
    function search(term){
      term = (term||'').trim();
      if(!term) return;
      if(looksLikeImageUrl(term)){
        pickImageAndClose(term);
        return;
      }
      lastTerm = term;
      var mine = ++searchToken;
      placeholders(12);
      statusEl.className = 'status loading';
      statusEl.textContent = 'Buscando "' + term + '"…';
      var fuentes = [
        { fn: srcDuckDuckGo, nombre: 'DuckDuckGo' },
        { fn: srcOpenverse, nombre: 'Openverse' },
        { fn: srcWikimedia, nombre: 'Wikimedia' }
      ];
      var vistos = {}, todos = [], pendientes = fuentes.length, usadas = [];
      function fin(){
        if(mine !== searchToken) return;
        if(!todos.length){
          gridEl.innerHTML = '';
          statusEl.className = 'status';
          statusEl.textContent = 'Sin resultados para "' + term + '". Prueba con otras palabras o con los enlaces de Google/Bing.';
        } else {
          statusEl.className = 'status';
          statusEl.textContent = todos.length + ' resultados para "' + term + '" (' + usadas.join(' · ') + ') — clic para seleccionar';
        }
      }
      fuentes.forEach(function(f){
        f.fn(term).then(function(results){
          if(mine !== searchToken) return;
          var nuevos = (results||[]).filter(function(it){ var k = it.full || it.thumb; if(!k || vistos[k]) return false; vistos[k] = 1; return true; });
          if(nuevos.length){
            if(!todos.length) gridEl.innerHTML = '';   // quita los huecos de carga con el primer resultado
            usadas.push(f.nombre);
            todos = todos.concat(nuevos);
            appendTiles(nuevos);
            statusEl.className = pendientes > 1 ? 'status loading' : 'status';
            statusEl.textContent = todos.length + ' resultados para "' + term + '"… buscando más';
          }
        }).catch(function(){ /* esa fuente falla: se sigue con las demás */ })
          .then(function(){ pendientes--; if(pendientes <= 0) fin(); });
      });
    }
    function appendTiles(results){
      results.forEach(function(item){
        var tile = document.createElement('div');
        tile.className = 'tile';
        var img = document.createElement('img');
        img.src = item.thumb; img.loading = 'lazy';
        img.onerror = function(){ tile.remove(); };   // miniatura rota: se oculta
        if(item.title) img.title = item.title;
        tile.appendChild(img);
        tile.addEventListener('click', function(){ pickImageAndClose(item.full); });
        gridEl.appendChild(tile);
      });
    }
    document.getElementById('go').addEventListener('click', function(){ search(qEl.value); });
    qEl.addEventListener('keydown', function(e){ if(e.key === 'Enter'){ clearTimeout(window._qT); search(qEl.value); } });
    qEl.addEventListener('input', function(){
      clearTimeout(window._qT);
      var v = qEl.value.trim();
      if(v.length < 3 || looksLikeImageUrl(v)) return;   // las URL se usan con Enter/botón
      window._qT = setTimeout(function(){ if(v !== lastTerm) search(v); }, 600);
    });
    if(qEl.value.trim()) search(qEl.value.trim()); // carga la galería sola, según el producto, nada más abrir la ventana
  <\/script>
</body></html>`);
  win.document.close();
}

/* Registro de "actualizadores de imagen de respaldo" por campo: cuando el
   registro no tiene foto propia, muestran la del producto de Inventario
   vinculado (sin guardarla como si fuera la foto propia — es solo una
   vista, que sigue al producto si luego cambia). */
const imageFieldFallbackRefresh = {};

/* Busca la imagen del producto de Inventario actualmente enlazado en el
   formulario (a través de cualquier campo tipo "ref" hacia inventario, o
   del primer producto añadido en un campo tipo "lineitems" — p.ej. el
   primer artículo de "Productos entregados" en Albaranes). */
function computeFallbackProductImage(box, m, refListCache){
  const refField = m.fields.find(f=> f.type==='ref' && f.ref==='inventario');
  if(refField){
    const hiddenRef = box.querySelector(`.form-field input[type="hidden"][data-field="${refField.key}"]`);
    const pid = hiddenRef ? hiddenRef.value : '';
    if(pid){
      // Si el formulario tiene un selector "Inventario" (ADTI/ISP) — como
      // en Almacén Entradas/Salida —, hay que mirar en la lista que
      // corresponda según lo elegido ahí, no siempre en ADTI. Si no elegido
      // ese producto seguía en ISP, esto antes buscaba en la lista
      // equivocada y nunca encontraba la foto.
      const tipoSelect = box.querySelector('[data-field="inventarioTipo"]');
      const refKey = tipoSelect ? _inventarioKeyFromTipo(tipoSelect.value) : refField.ref;
      const list = (refListCache && refListCache[refKey]) || [];
      const prod = list.find(r=>r.id===pid);
      if(prod) return prod.imagen || '';
    }
  }
  const liField = m.fields.find(f=> f.type==='lineitems');
  if(liField){
    const hiddenLi = box.querySelector(`#lineitems-hidden-${liField.key}`);
    if(hiddenLi){
      try{
        const items = JSON.parse(hiddenLi.value || '[]');
        if(items.length){
          const list = (refListCache && refListCache.inventario) || [];
          const prod = list.find(r=>r.id===items[0].productoId);
          if(prod && prod.imagen) return prod.imagen;
        }
      }catch(e){}
    }
  }
  return '';
}

function wireImageFields(box, m, refListCache){
  m.fields.filter(f=>f.type==='image').forEach(f=>{
    const fkey = f.key;
    const wrap = box.querySelector(`[data-imgfield="${fkey}"]`);
    if(!wrap) return;
    const previewEl = box.querySelector(`#preview-${fkey}`);
    const hiddenInput = box.querySelector(`.form-field input[type="hidden"][data-field="${fkey}"]`);
    const fileInput = box.querySelector(`[data-imgfile="${fkey}"]`);
    const uploadBtn = box.querySelector(`[data-imgupload="${fkey}"]`);
    const searchBtn = box.querySelector(`[data-imgsearch="${fkey}"]`);
    const urlInput = box.querySelector(`[data-imgurl="${fkey}"]`);
    const clearBtn = box.querySelector(`[data-imgclear="${fkey}"]`);

    function renderPreview(url){
      previewEl.innerHTML = url ? `<img src="${url}">` : '<span class="img-ph-icon">🖼️</span>';
    }
    function setImage(url){
      hiddenInput.value = url || '';
      renderPreview(url);
    }
    imageFieldSetters[fkey] = setImage;

    /* Si este campo no tiene foto propia guardada, muestra la del producto
       de Inventario vinculado (si tiene una). No se guarda como propia:
       en cuanto el producto cambie de foto, aquí se verá la nueva. */
    function showFallbackIfEmpty(){
      if(hiddenInput.value) return; // ya hay foto propia, no se toca
      const fallback = computeFallbackProductImage(box, m, refListCache);
      renderPreview(fallback);
    }
    imageFieldFallbackRefresh[fkey] = showFallbackIfEmpty;
    showFallbackIfEmpty();

    function handleFile(file){
      if(!file || !file.type.startsWith('image/')) return;
      resizeImageFile(file, 480, 0.75).then(setImage).catch(()=> toast('No se pudo procesar la imagen', '⚠️'));
    }
    uploadBtn.addEventListener('click', ()=> fileInput.click());
    fileInput.addEventListener('change', e=> handleFile(e.target.files[0]));
    searchBtn.addEventListener('click', ()=>{
      // Prioridad para el término de búsqueda: primero el nombre real del
      // producto (campo "Productos" o "Contenido/descripción"), y solo si
      // no hay nada de eso, el primer campo de texto del formulario. Así no
      // se busca por el "Código producto" ni otros campos que no describen
      // qué es la foto.
      let q = '';
      // Si el módulo tiene productos entregados (Albaranes), la foto casi
      // siempre es de eso — se prueba primero, antes que cliente o notas.
      const liField = m.fields.find(f=> f.type==='lineitems');
      if(liField){
        const hiddenLi = box.querySelector(`#lineitems-hidden-${liField.key}`);
        if(hiddenLi){
          try{
            const liItems = JSON.parse(hiddenLi.value || '[]');
            if(liItems.length && liItems[0].nombre) q = liItems[0].nombre;
          }catch(e){}
        }
        // Si el módulo funciona con productos entregados pero todavía no se
        // ha añadido ninguno, no tiene sentido buscar "Albarán" ni el
        // cliente — mejor pedir que se añada el producto primero.
        if(!q){
          toast('Añade primero un producto en "Productos entregados" para poder buscar su foto', '⚠️');
          return;
        }
      }
      const nameField = m.fields.find(f=> f.key==='nombre' && f.type==='text');
      const nameEl = nameField ? box.querySelector(`[data-field="nombre"]`) : null;
      if(!q && nameEl && nameEl.value.trim()) q = nameEl.value.trim();
      // Si el formulario tiene Marca y Modelo (como en Vehículos), se
      // buscan juntos con prioridad — antes esto caía en el primer campo
      // de texto del formulario (p.ej. la Matrícula), que no sirve para
      // encontrar una foto del vehículo.
      if(!q){
        const marcaField = m.fields.find(f=> f.key==='marca');
        const modeloField = m.fields.find(f=> f.key==='modelo');
        if(marcaField || modeloField){
          const marcaEl = marcaField ? box.querySelector(`[data-field="marca"]`) : null;
          const modeloEl = modeloField ? box.querySelector(`[data-field="modelo"]`) : null;
          const partes = [marcaEl && marcaEl.value.trim(), modeloEl && modeloEl.value.trim()].filter(Boolean);
          if(partes.length) q = partes.join(' ');
        }
      }
      if(!q){
        const contenidoEl = box.querySelector('[data-field="contenido"]');
        if(contenidoEl && contenidoEl.value.trim()) q = contenidoEl.value.trim();
      }
      if(!q){
        const refField = m.fields.find(f=> f.type==='ref');
        if(refField){
          const comboEl = box.querySelector(`[data-comboinput="${refField.key}"]`);
          if(comboEl && comboEl.value.trim()) q = comboEl.value.trim();
        }
      }
      if(!q){
        const firstText = m.fields.find(f=> f.type==='text');
        const el = firstText ? box.querySelector(`[data-field="${firstText.key}"]`) : null;
        if(el && el.value.trim()) q = el.value.trim();
      }
      if(!q) q = m.singular;
      openImageSearchWindow(fkey, q);
    });
    urlInput.addEventListener('keydown', e=>{ if(e.key==='Enter'){ e.preventDefault(); if(urlInput.value.trim()) setImage(urlInput.value.trim()); } });
    urlInput.addEventListener('blur', ()=>{ if(urlInput.value.trim()) setImage(urlInput.value.trim()); });
    clearBtn.addEventListener('click', ()=>{ setImage(''); urlInput.value=''; showFallbackIfEmpty(); });
    wrap.addEventListener('dragover', e=>{ e.preventDefault(); wrap.classList.add('drag'); });
    wrap.addEventListener('dragleave', ()=> wrap.classList.remove('drag'));
    wrap.addEventListener('drop', e=>{
      e.preventDefault(); wrap.classList.remove('drag');
      const file = e.dataTransfer.files && e.dataTransfer.files[0];
      if(file) { handleFile(file); return; }
      const url = e.dataTransfer.getData('text/uri-list') || e.dataTransfer.getData('text/plain');
      if(url) setImage(url.trim());
    });
  });
}

async function saveForm(key, id, opts){
  opts = opts || {};
  if(readOnlyMode){ toast('👁️ Modo solo lectura activado — no se puede guardar. Desactívalo desde "Modo solo lectura" en el menú, en Sistema.', '⚠️', 6000); return; }
  const overlayId = opts.overlayId || 'modal-overlay';
  const boxId = opts.boxId || 'modal-box';
  const m = MODULES[key];
  const box = document.getElementById(boxId);
  const data = {};
  let missingRequired = null;
  let validationError = null;
  m.fields.forEach(f=>{
    const el = box.querySelector(`[data-field="${f.key}"]`);
    let val;
    if(f.type==='checkbox') val = el.checked;
    else if(f.type==='number') val = el.value===''? '' : Number(el.value);
    else val = el.value.trim ? el.value.trim() : el.value;
    const get = (k)=> getFieldValue(box, k);
    const isVisible = typeof f.visible === 'function' ? f.visible(get) : true;
    const isRequired = typeof f.required === 'function' ? f.required(get) : f.required;
    const isEmpty = (val===''||val===undefined||val===null) || (f.requireNonZero && Number(val)===0);
    if(isVisible && isRequired && isEmpty){
      missingRequired = typeof f.dynamicLabel === 'function' ? f.dynamicLabel(get) : f.label.replace(' *','');
    }
    // Ningún campo de cantidad puede quedar por debajo de su mínimo (p.ej.
    // "Cantidad que se queda el cliente" nunca puede ser negativa).
    if(!missingRequired && !validationError && isVisible && f.type==='number' && f.min!==undefined && val!=='' && Number(val) < f.min){
      const lbl = typeof f.dynamicLabel === 'function' ? f.dynamicLabel(get) : f.label.replace(' *','');
      validationError = `"${lbl}" no puede ser menor que ${f.min}.`;
    }
    if(f.requiredIf && !missingRequired){
      const srcEl = box.querySelector(`[data-field="${f.requiredIf.field}"]`);
      const srcVal = srcEl ? srcEl.value : '';
      if(f.requiredIf.values.includes(srcVal) && (val===''||val===undefined||val===null)){
        missingRequired = `${f.label} (obligatorio porque el estado es "${srcVal}")`;
      }
    }
    data[f.key] = val;
  });
  if(missingRequired){
    toast(`El campo "${missingRequired.replace(' *','')}" es obligatorio`, '⚠️');
    return;
  }
  if(validationError){
    toast(validationError, '⚠️');
    return;
  }
  const saveBtn = document.getElementById(`form-save-${boxId}`);
  if(saveBtn){ saveBtn.disabled = true; saveBtn.textContent = 'Guardando…'; }

  // Si el módulo ajusta stock (Almacén Entradas/Salida) pero no se eligió
  // ningún producto en el buscador "Productos", intentamos enlazarlo solos
  // buscando en Inventario un artículo cuyo nombre coincida exactamente con
  // lo escrito en "Producto". Así, si ya existe, el stock se actualiza igual
  // aunque no se haya usado el buscador.
  let autoLinkedName = null;
  let autoCreated = false;
  let skipStockDelta = false;
  let createdStock = null;
  if(m.stockEffect && !data[m.stockEffect.field] && key !== 'inventario'){
    const candidateName = String(data.nombre || '').trim();
    // Almacén Entradas/Salida pueden apuntar a Inventario ADTI o ISP según
    // el propio selector "Inventario" del formulario — antes esto se
    // ignoraba aquí y se buscaba/creaba SIEMPRE en ADTI, así que si se
    // elegía ISP y el producto no existía, se acababa creando (o
    // enlazando) en el inventario equivocado. Ahora se respeta ese
    // selector en los dos casos.
    const invKeyDestino = _inventarioKeyFromTipo(data.inventarioTipo);
    const nombreInvDestino = data.inventarioTipo === 'ISP' ? 'ISP' : (data.inventarioTipo === 'ANXANET' ? 'ANXANET' : 'ADTI');
    if(candidateName){
      const invList = await getList(invKeyDestino);
      const match = invList.find(x=> _normPalabras(x.nombre) === _normPalabras(candidateName));
      if(match){
        data[m.stockEffect.field] = match.id;
        autoLinkedName = match.nombre;
      } else {
        // No existe en Inventario: preguntamos si se quiere crear ahora mismo.
        if(saveBtn){ saveBtn.disabled = false; saveBtn.textContent = 'Guardar'; }
        const wantsCreate = await askYesNo(
          '🆕 Producto no encontrado',
          `"${esc(candidateName)}" no existe todavía en Inventario ${nombreInvDestino}. ¿Quieres crearlo ahora para poder actualizar su stock?`,
          'Sí, crear producto',
          'No, guardar sin enlazar'
        );
        if(wantsCreate){
          // Pasamos a la ventana de creación lo que ya se ha escrito aquí
          // (nombre, cantidad como stock inicial, foto) para no repetirlo.
          const qty = m.stockEffect.qtyField ? Number(data[m.stockEffect.qtyField])||0 : 0;
          const prefill = {
            nombre: candidateName,
            codigo: generateNextProductCode(invList),
            stock: m.stockEffect.sign > 0 ? qty : 0,
          };
          if(data.imagen) prefill.imagen = data.imagen;
          const newProd = await createInNestedForm(
            invKeyDestino,
            prefill,
            `Se creará en Inventario ${nombreInvDestino} y quedará enlazado a este registro automáticamente.`
          );
          if(newProd){
            data[m.stockEffect.field] = newProd.id;
            autoLinkedName = newProd.nombre;
            autoCreated = true;
            createdStock = newProd.stock;
            // El stock inicial que se acaba de guardar ya incluye esta
            // cantidad (si el signo es +), así que no la volvemos a sumar
            // para no duplicarla.
            if(m.stockEffect.sign > 0) skipStockDelta = true;
          }
        }
        if(saveBtn){ saveBtn.disabled = true; saveBtn.textContent = 'Guardando…'; }
      }
    }
  }

  let list = await getList(key);
  const oldRec = id ? list.find(x=>x.id===id) : null;
  if(m.stockEffect) data.reverted = oldRec ? !!oldRec.reverted : false;

  // Albaranes: los productos entregados también ajustan el stock de
  // Inventario, aunque el módulo no use el sistema de "stockEffect" de un
  // solo producto (aquí puede haber varios productos distintos por línea).
  let albaranOldItems = [], albaranNewItems = [];
  if(key === 'albaranes'){
    albaranOldItems = oldRec ? _albaranItemsParsed(oldRec) : [];
    albaranNewItems = _albaranItemsParsed(data);
    const albaranStockError = await checkAlbaranStockAvailability(albaranOldItems, albaranNewItems);
    if(albaranStockError){
      toast(albaranStockError, '⚠️');
      if(saveBtn){ saveBtn.disabled = false; saveBtn.textContent = 'Guardar'; }
      return;
    }
  }

  // Si este registro ERA una Salida/Prestado (ya descontó del inventario) y
  // se está convirtiendo en un Devuelto, esa salida original NO se debe
  // deshacer: se queda aplicada para siempre, y la devolución se suma
  // aparte sobre el stock actual. Para el resto de ediciones normales
  // (corregir cantidades dentro del mismo tipo) sí se revierte y reaplica
  // como siempre.
  const effectiveOldRec = effectiveOldRecForStock(oldRec, data);

  // Comprobar que hay stock suficiente ANTES de guardar nada: si esta
  // acción dejaría el producto en negativo, se bloquea con un aviso claro
  // en vez de dejarlo pasar y descuadrar el inventario.
  if(m.stockEffect && !skipStockDelta){
    const stockError = await checkStockAvailability(m, effectiveOldRec, data);
    if(stockError){
      toast(stockError, '⚠️');
      if(saveBtn){ saveBtn.disabled = false; saveBtn.textContent = 'Guardar'; }
      return;
    }
  }

  // Si esta línea de Almacén Salida venía generada automáticamente desde un
  // Albarán y se edita aquí directamente, se "independiza": deja de
  // sincronizarse con el albarán de origen (así no se pisan entre sí).
  if(key === 'almacen' && id && oldRec && oldRec.origenAlbaranId){
    data.origenAlbaranId = '';
    data.origenAlbaranProductoId = '';
  }

  // Si es un producto NUEVO en Inventario, comprobar que no exista ya uno
  // con el mismo nombre, para no crear duplicados por error.
  if((esInventarioKey(key)) && !id && data.nombre){
    const nombreNuevo = _normNombreProducto(data.nombre);
    const yaExiste = list.find(x => _normNombreProducto(x.nombre) === nombreNuevo);
    if(yaExiste){
      toast(`⚠️ Ya existe un producto llamado "${yaExiste.nombre}"${yaExiste.codigo ? ' (código '+yaExiste.codigo+')' : ''} — edítalo en vez de crear otro repetido.`, '⚠️', 7000);
      if(saveBtn){ saveBtn.disabled = false; saveBtn.textContent = 'Guardar'; }
      return;
    }
  }

  if(id){
    list = list.map(x=> x.id===id ? {...x, ...data} : x);
  } else {
    data.id = uid();
    list.push(data);
  }
  const savedOk = await saveList(key, list);
  if(!savedOk){
    // saveList ya mostró el aviso de error explicando el motivo; no se cierra
    // el formulario ni se sigue adelante, para no dar a entender que se ha
    // guardado cuando en realidad no ha pasado nada.
    return;
  }
  if(key === 'albaranes' && data.direccionRemitente){
    localStorage.setItem('suite_albaran_remitente_default', data.direccionRemitente);
  }
  const stockMsg = skipStockDelta ? null : await applyStockDelta(m, effectiveOldRec, data);
  // Aviso si el registro tiene una cantidad puesta pero NO hay ningún
  // producto de Inventario enlazado (campo "Productos"): en ese caso el
  // stock no se toca, y sin este aviso puede parecer que "no funciona".
  let sinProductoEnlazadoMsg = null;
  if(!skipStockDelta && m.stockEffect && m.stockEffect.field && !data[m.stockEffect.field]){
    const qtyCheck = m.stockEffect.compute ? (m.stockEffect.compute(data)||[]) : [];
    const tieneEfecto = m.stockEffect.compute
      ? qtyCheck.some(e=> Number(e.qty))
      : (Number(data[m.stockEffect.qtyField])||0) !== 0;
    if(tieneEfecto){
      sinProductoEnlazadoMsg = 'Guardado, pero el stock de Inventario NO se ha actualizado: no elegiste ningún producto en el buscador "Productos" (el campo "Código producto" es solo texto, no lo enlaza).';
    }
  }
  const albaranStockMsg = key === 'albaranes' ? await applyAlbaranStockDelta(albaranOldItems, albaranNewItems) : null;
  if(key === 'albaranes') await syncAlmacenSalidaFromAlbaran(data, albaranNewItems);
  // Si este registro tiene foto propia y el producto de Inventario al que
  // está enlazado todavía no tiene ninguna, esa foto también se usa para
  // rellenar la del producto (así no hace falta subirla dos veces).
  const imagePropagated = await propagateImageToProduct(m, data);
  pendingOverlay2Cancel = null; // un guardado correcto nunca cuenta como cancelación
  closeModal(overlayId);
  let finalMsg = stockMsg || albaranStockMsg;
  if(skipStockDelta && autoCreated){
    finalMsg = `Producto "${autoLinkedName}" creado con stock inicial ${createdStock}`;
  } else if(stockMsg && autoCreated){
    finalMsg = `${stockMsg} (producto creado y enlazado)`;
  } else if(stockMsg && autoLinkedName){
    finalMsg = `${stockMsg} (enlazado automáticamente por nombre)`;
  }
  if(imagePropagated) finalMsg = (finalMsg ? finalMsg + ' · ' : '') + `foto añadida a "${imagePropagated}" en Inventario`;
  if(sinProductoEnlazadoMsg){
    toast(sinProductoEnlazadoMsg, '⚠️', 6500);
  } else {
    toast(finalMsg || `${m.singular} ${id?'actualizado':'creado'}`);
  }
  if(opts.onSaved) opts.onSaved(data);
  if(!opts.skipRender){
    // Al EDITAR un registro que ya existía, basta con refrescar la tabla
    // (más rápido, sobre todo con muchos registros) — la barra de
    // herramientas, los filtros y el buscador no cambian solo por editar
    // uno. Al CREAR uno nuevo sí se recarga la página entera, por si
    // introduce una categoría nueva que el filtro de arriba todavía no
    // tenía en su lista de opciones.
    if(id && currentPage === key) await refreshModuleTable(key);
    else renderModulePage(key);
  }
}

/* Si el registro tiene foto propia y el producto de Inventario al que está
   enlazado no tiene ninguna todavía, se la copia — así Inventario también
   queda con imagen sin tener que subirla dos veces. Devuelve el nombre del
   producto actualizado, o null si no hizo falta tocar nada. */
async function propagateImageToProduct(m, data){
  if(!data.imagen) return null;
  const refField = m.fields.find(f=> f.type==='ref' && f.ref==='inventario');
  if(!refField) return null;
  const pid = data[refField.key];
  if(!pid) return null;
  const invKey = _inventarioKeyFromTipo(data.inventarioTipo);
  const invList = await getList(invKey);
  const idx = invList.findIndex(x=>x.id===pid);
  if(idx===-1 || invList[idx].imagen) return null; // ya tiene foto propia, no se pisa
  invList[idx].imagen = data.imagen;
  await saveList(invKey, invList);
  return invList[idx].nombre;
}

