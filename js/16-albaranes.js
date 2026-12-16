/* 16-albaranes.js — Albaranes: vista previa y PDF descargable
   (parte de la suite; se carga en orden junto al resto de js/*.js) */
/* ============================================================
   ALBARANES — vista previa y PDF descargable
   ============================================================ */
function _albaranItemsParsed(albaran){
  try{ return JSON.parse(albaran.items || '[]'); }catch(e){ return []; }
}
function _albaranFirmaParsed(raw){
  try{ return {imagen:'', nombre:'', ...JSON.parse(raw||'{}')}; }catch(e){ return {imagen:'', nombre:''}; }
}
/* Calcula, por producto, cuánto cambiaría su stock si se pasara de
   "oldItems" (líneas que tenía el albarán antes de guardar) a "newItems"
   (líneas que tiene ahora): se le devuelve al stock lo que llevaban las
   líneas antiguas y se le resta lo que llevan las nuevas. */
function _albaranNetStockChange(oldItems, newItems){
  const netChange = {};
  (oldItems||[]).forEach(it=>{ if(it.productoId) netChange[it.productoId] = (netChange[it.productoId]||0) + (Number(it.cantidad)||0); });
  (newItems||[]).forEach(it=>{ if(it.productoId) netChange[it.productoId] = (netChange[it.productoId]||0) - (Number(it.cantidad)||0); });
  return netChange;
}
/* Comprueba ANTES de guardar que ningún producto se quedaría con stock
   negativo por los cambios de este albarán. Devuelve un mensaje de error,
   o null si todo va bien. */
async function checkAlbaranStockAvailability(oldItems, newItems){
  const netChange = _albaranNetStockChange(oldItems, newItems);
  if(!Object.keys(netChange).length) return null;
  const invList = await getList('inventario');
  const byId = {}; invList.forEach(p=> byId[p.id]=p);
  for(const pid in netChange){
    const p = byId[pid];
    if(!p) continue;
    const result = (Number(p.stock)||0) + netChange[pid];
    if(result < 0) return `No hay stock suficiente de "${p.nombre}" para este albarán (quedaría en ${result}).`;
  }
  return null;
}
/* Aplica de verdad el ajuste de stock en Inventario. Se usa al guardar un
   albarán (crear/editar), al borrarlo (revierte todo lo que tenía) y al
   restaurarlo desde la Papelera (lo vuelve a aplicar). */
async function applyAlbaranStockDelta(oldItems, newItems){
  const netChange = _albaranNetStockChange(oldItems, newItems);
  const pids = Object.keys(netChange).filter(pid=> netChange[pid] !== 0);
  if(!pids.length) return null;
  const invList = await getList('inventario');
  const byId = {}; invList.forEach(p=> byId[p.id]=p);
  let touched = 0;
  pids.forEach(pid=>{
    const p = byId[pid];
    if(!p) return;
    p.stock = (Number(p.stock)||0) + netChange[pid];
    touched++;
  });
  if(touched) await saveList('inventario', invList);
  return touched ? `stock de Inventario actualizado (${touched} producto${touched===1?'':'s'})` : null;
}

/* Cada producto de un Albarán se refleja también como una línea en Almacén
   Salida (sea cual sea el estado del albarán: Pendiente, Entregado o
   Facturado — la salida física es la misma), para que quede el registro ahí
   también. Esas líneas NO restan stock por su cuenta: el descuento ya lo
   hace el propio Albarán, esto es solo el reflejo/registro.
   Si el usuario edita una de esas líneas directamente en Almacén Salida, se
   "independiza" (ver saveForm) y deja de tocarse desde aquí. */
async function syncAlmacenSalidaFromAlbaran(albaran, newItems){
  let salidaList = await getList('almacen');
  const linkedByProduct = {};
  salidaList.forEach(r=>{ if(r.origenAlbaranId === albaran.id) linkedByProduct[r.origenAlbaranProductoId] = r; });

  const keepIds = new Set();
  (newItems||[]).forEach(it=>{
    if(!it.productoId || !(Number(it.cantidad)>0)) return;
    const existing = linkedByProduct[it.productoId];
    if(existing){
      existing.cantidad = it.cantidad;
      existing.ubicacion = it.codigo || existing.ubicacion || albaran.numero || '';
      existing.contenido = `Albarán Nº ${albaran.numero||'—'}`;
      existing.tipo = 'Salida';
      keepIds.add(existing.id);
    } else {
      const nuevo = {
        id: uid(),
        ubicacion: it.codigo || albaran.numero || '—',
        zona: '', destino: '', responsable: '', estante: '',
        productoId: it.productoId,
        contenido: `Albarán Nº ${albaran.numero||'—'}`,
        tipo: 'Salida',
        cantidad: it.cantidad,
        imagen: '',
        notas: `Generado automáticamente desde el Albarán Nº ${albaran.numero||'—'}. Si editas esta línea aquí, deja de sincronizarse con el albarán.`,
        origenAlbaranId: albaran.id,
        origenAlbaranProductoId: it.productoId,
        reverted: false
      };
      salidaList.push(nuevo);
      keepIds.add(nuevo.id);
    }
  });
  // Las líneas que seguían vinculadas a este albarán pero cuyo producto ya
  // no está en la lista actual (se quitó o se puso a 0) se eliminan del todo
  // — no llevan stockEffect propio, así que borrarlas no descuadra nada.
  salidaList = salidaList.filter(r=> r.origenAlbaranId !== albaran.id || keepIds.has(r.id));
  await saveList('almacen', salidaList);
}
/* Borra (sin revertir stock aparte: el Albarán ya lo hace) todas las líneas
   de Almacén Salida que sigan vinculadas a un albarán que se ha eliminado. */
async function removeLinkedAlmacenSalida(albaranId){
  if(!albaranId) return;
  const salidaList = await getList('almacen');
  const filtered = salidaList.filter(r=> r.origenAlbaranId !== albaranId);
  if(filtered.length !== salidaList.length) await saveList('almacen', filtered);
}
/* Calcula subtotal, IVA y total de un albarán a partir de sus líneas de
   producto — se usa igual tanto en la vista previa como en el PDF, para que
   nunca puedan mostrar números distintos entre sí. */
function _albaranTotales(albaran, items){
  const subtotal = items.reduce((s,it)=> s + (Number(it.precio)||0)*(Number(it.cantidad)||0), 0);
  const ivaPct = albaran.iva!==undefined && albaran.iva!=='' ? Number(albaran.iva) : 21;
  const ivaImporte = subtotal * (ivaPct/100);
  const totalConIva = subtotal + ivaImporte;
  // Si el albarán tiene un "Total" guardado explícitamente y no coincide con
  // el cálculo (p.ej. importado de otro sitio), se respeta ese valor guardado.
  const total = (albaran.total !== undefined && albaran.total !== '') ? Number(albaran.total) : totalConIva;
  return { subtotal, ivaPct, ivaImporte, total };
}

async function openAlbaranPreviewModal(id){
  const list = await getList('albaranes');
  const albaran = list.find(x=>x.id===id);
  if(!albaran) return;
  const clientes = await getList('clientes');
  const cliente = clientes.find(c=>c.id===albaran.clienteId);
  const items = _albaranItemsParsed(albaran);
  const sinPrecio = !!albaran.sinPrecio;
  const { subtotal, ivaPct, ivaImporte, total } = _albaranTotales(albaran, items);

  // Foto de cada producto, tal y como la tenga guardada en Inventario ahora
  // mismo (el albarán solo guarda a qué producto se refiere, no su foto).
  const invList = await getList('inventario');
  const invById = {}; invList.forEach(p=> invById[p.id] = p);

  const gridClass = sinPrecio ? 'ap-grid-simple' : 'ap-grid-full';
  const itemsRows = items.map(it=>{
    const lineSubtotal = (Number(it.precio)||0) * (Number(it.cantidad)||0);
    const precioCells = sinPrecio ? '' : `
      <div class="ap-td ap-col-precio mono">${it.precio ? '€ '+Number(it.precio).toFixed(2) : '—'}</div>
      <div class="ap-td ap-col-subtotal mono">${it.precio ? '€ '+lineSubtotal.toFixed(2) : '—'}</div>`;
    // Si el producto no tiene foto propia guardada en Inventario, se usa la
    // foto general del albarán (si tiene) para que la fila no se quede vacía.
    const prodImg = (invById[it.productoId] && invById[it.productoId].imagen) || albaran.imagen || '';
    const fotoCell = `<div class="ap-td ap-col-foto">${prodImg ? `<img src="${esc(prodImg)}" onerror="this.parentElement.innerHTML='&lt;span class=&quot;ap-foto-ph&quot;&gt;—&lt;/span&gt;'">` : '<span class="ap-foto-ph">—</span>'}</div>`;
    return `<div class="ap-row ${gridClass}">
      ${fotoCell}
      <div class="ap-td ap-col-prod">${esc(it.nombre||'—')}${it.codigo?`<div class="ap-td-sub">${esc(it.codigo)}</div>`:''}</div>
      <div class="ap-td ap-col-cant mono">${it.cantidad}</div>
      ${precioCells}
    </div>`;
  }).join('');

  const box = document.getElementById('modal-box-2');
  box.classList.add('modal-wide');
  box.innerHTML = `
    <button class="modal-x-close" id="albpre-close">✕</button>
    <h2>🖨️ Vista previa del albarán</h2>
    <div class="albaran-preview">
      <div class="ap-head">
        <div class="ap-head-left">
          <div class="ap-title">ALBARÁN</div>
          <div class="ap-sub">Nº ${esc(albaran.numero||'—')}</div>
          <div class="ap-meta ap-meta-left">
          <div><b>Fecha:</b> ${albaran.fecha ? fmtDate(albaran.fecha) : '—'}</div>
          <div><b>Cliente:</b> ${esc(cliente ? cliente.nombre : '—')}</div>
          ${cliente && cliente.telefono ? `<div><b>Tel:</b> ${esc(cliente.telefono)}</div>` : ''}
          ${cliente && cliente.email ? `<div><b>Email:</b> ${esc(cliente.email)}</div>` : ''}
          <div><b>Estado:</b> ${esc(albaran.estado||'—')}</div>
          </div>
          ${albaran.direccionEntrega ? `<div class="ap-address-inner ap-address-left ap-address-below-meta">
            <div class="ap-address-label">Entregar en</div>
            <div class="ap-address-body ap-address-body-left">${esc(albaran.direccionEntrega).replace(/\n/g,'<br>')}</div>
          </div>` : ''}
        </div>
        <div class="ap-head-right">
          <img class="ap-logo" src="${ADQA_LOGO_DATAURL}">
          ${albaran.direccionRemitente ? `<div class="ap-address-inner">
            <div class="ap-address-label">De (remitente)</div>
            <div class="ap-address-body">${esc(albaran.direccionRemitente).replace(/\n/g,'<br>')}</div>
          </div>` : ''}
        </div>
      </div>
      ${albaran.contenido ? `<div class="ap-notes"><b>Notas:</b> ${esc(albaran.contenido)}</div>` : ''}
      <div class="ap-items">
        <div class="ap-row-head ${gridClass}">
          <div class="ap-th"></div>
          <div class="ap-th" style="text-align:left;">Producto</div>
          <div class="ap-th" style="text-align:right;">Cant.</div>
          ${sinPrecio ? '' : '<div class="ap-th" style="text-align:right;">Precio ud.</div><div class="ap-th" style="text-align:right;">Subtotal</div>'}
        </div>
        ${itemsRows || `<div class="ap-empty-row">Sin productos añadidos a este albarán</div>`}
      </div>
      ${sinPrecio ? '' : `
      <div class="ap-totals">
        <div class="ap-totals-row"><span>Subtotal</span><b class="mono">€ ${subtotal.toFixed(2)}</b></div>
        <div class="ap-totals-row"><span>IVA (${ivaPct}%)</span><b class="mono">€ ${ivaImporte.toFixed(2)}</b></div>
        <div class="ap-totals-row ap-totals-final"><span>TOTAL</span><b class="mono">€ ${total.toFixed(2)}</b></div>
      </div>`}
      ${(()=>{
        const entrega = _albaranFirmaParsed(albaran.firmaEntrega);
        const recibe = _albaranFirmaParsed(albaran.firmaRecibe);
        const fechaTxt = albaran.fecha ? fmtDate(albaran.fecha) : '—';
        function sigBlock(titulo, f){
          return `<div class="ap-sig-col">
            <div class="ap-sig-title">${titulo}</div>
            <div class="ap-sig-box">${f.imagen ? `<img src="${f.imagen}">` : ''}</div>
            <div class="ap-sig-name">${esc(f.nombre) || '&nbsp;'}</div>
            <div class="ap-sig-date">Fecha: ${fechaTxt}</div>
          </div>`;
        }
        return `<div class="ap-signatures">${sigBlock('Entrega', entrega)}${sigBlock('Recibe', recibe)}</div>`;
      })()}
    </div>
    <div class="modal-actions">
      <button class="btn btn-ghost" id="albpre-pdf">📥 Descargar PDF</button>
      <button class="btn btn-primary" id="albpre-close2">Cerrar</button>
    </div>
  `;
  document.getElementById('modal-overlay-2').classList.add('active');
  box.scrollTop = 0;
  document.getElementById('albpre-close').addEventListener('click', ()=> { box.classList.remove('modal-wide'); closeModal('modal-overlay-2'); });
  document.getElementById('albpre-close2').addEventListener('click', ()=> { box.classList.remove('modal-wide'); closeModal('modal-overlay-2'); });
  document.getElementById('albpre-pdf').addEventListener('click', ()=> generateAlbaranPDF(albaran, cliente, items));
}

/* Logo fijo de la empresa (ADQA), siempre presente en la cabecera de los
   albaranes en PDF y en la vista previa — no depende de ningún archivo
   externo, va incrustado aquí mismo. */
const ADQA_LOGO_DATAURL = 'data:image/png;base64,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E44582TCYmcvKBLrmiP1/u6++s6hfGBkZFuvHaoPd3UPb+vBcC4JZ+3IcljrITWy+o6+/u09g939w9t31rf17diwKRmsc32KMVz0osLejV0jW3uGNm8f3LhjcNO2oa4dQ129jb7hPM28PeUvKoWzaItPPPOli162OJw/M53VnszpyI7stAumtZ2w4Phzzpx93JyATPwAABAASURBVKLc8XyhkcvGH/98488eTbt66109w9t76z399e6+EYLs6u7bsHXjT+9/5GvffOI/b3ri6htW/edNa6+58ckl31573fe3fOt7ze07+5/topf6u7YPbu0e2NZNYmSburc/uKJr2XL0NwDwBc3wpvjzwnvhdKf8rDKAPF23bfX3/mvwsTWNZ7qG1nftXLepf93mwQ1d9c07mhu37/j5E7d9+qs/58ngov+897NX/vzfr7r7oqt+dvE191y05P4vfaPnJ4/WVzzbt/yZoXVbdqzb2L1h8871W+obtsuGnnu/cSO6BrQVmkppM4KaP3PB+a9d+EdvPOrCNx1z4Xkn/vGbFl9w3invfOPJ576WJxcSgQCJD+R+BjM42tzWS2bzv/FDG7aOPLOtuXbbyIataGYomCRBAO9y7l+adBRuQqz3KXZdQueige6HV42s2VJ/ZqvbuLOxesvoqo31Z7c1d/AbOKkJEfhNleuvPT7yrNPOeM+bT3/vW8688C2nv+uNlDP/8PzT3/bbR/zWK10ILlRw5yREIsxtMlrnO8fgivX1FRubK7c0nu7asWLdztXP9v3sYXESO9FQ0CpLkt5NXd1rn93+zLM71mwYfXbbwLrNjNnQ9h4YpxkcRmG40bV8dX3j9nz99nRtV7Z2q12/I12/Ldm6U/HoY+k+CMRaa+idAFNOXPSad//uWe9+8xnvPv+0d593aiEnvvO3T/q934xnTFFWgXtPb+Oh676frtk6sHJjsnkn7faseGZg1YaR1Zsaqzdv+vGye79wzbIvfP2+i6++96KrHvzcN+79lysf+LdrHvjcN277P5dt+/HDsna7Xbc9X901umZz39pNg+u3jD6ztf/JZ1becU+ybgtRcE3TIYQPXg4qgDgeXAQINOjU4aTn4eXrlj0e1rMwtaaR5KNNqaeakhrW8Hww28XTBvN5zWDOKOYkesaom53oI9Ow1t+cmqkZqsIzu3bQueOjk18NbP9IONAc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';

async function generateAlbaranPDF(albaran, cliente, items){
  if(typeof window.jspdf === 'undefined'){ toast('No se pudo cargar el generador de PDF (revisa tu conexión a internet)', '⚠️'); return; }
  const { jsPDF } = window.jspdf;
  const sinPrecio = !!albaran.sinPrecio;
  const { subtotal, ivaPct, ivaImporte, total } = _albaranTotales(albaran, items);
  const doc = new jsPDF({orientation:'portrait', unit:'pt'});

  // Foto de cada producto, tal y como la tenga guardada en Inventario ahora
  // mismo (solo se puede dibujar si está guardada como imagen de verdad,
  // no como un simple enlace — igual que la foto del propio albarán).
  const invList = await getList('inventario');
  const invById = {}; invList.forEach(p=> invById[p.id] = p);
  let algunaFotoProductoNoIncrustable = false;

  doc.setFontSize(20);
  doc.setTextColor(20);
  doc.text('ALBARÁN', 40, 50);
  doc.setFontSize(9);
  doc.setTextColor(100);
  doc.text(`Nº ${albaran.numero||'—'}`, 40, 68);

  // Logo de la empresa, siempre presente, al lado contrario del título — y,
  // justo debajo, la dirección del remitente (son datos de la misma empresa).
  const LOGO_W = 88, LOGO_H = 88, LOGO_X = 555 - LOGO_W, LOGO_Y = 30;
  try{ doc.addImage(ADQA_LOGO_DATAURL, 'PNG', LOGO_X, LOGO_Y, LOGO_W, LOGO_H, undefined, 'FAST'); }catch(e){}
  let remitenteBottomY = LOGO_Y + LOGO_H + 14;
  if(albaran.direccionRemitente){
    const remLines = doc.splitTextToSize(albaran.direccionRemitente, 190);
    doc.setFontSize(6.5);
    doc.setTextColor(130);
    doc.text('DE (REMITENTE)', 555, remitenteBottomY, {align:'right'});
    doc.setFontSize(7.5);
    doc.setTextColor(30);
    doc.text(remLines, 555, remitenteBottomY + 10, {align:'right'});
    remitenteBottomY = remitenteBottomY + 10 + remLines.length*9 + 6;
  }

  doc.setFontSize(7.5);
  doc.setTextColor(60);
  doc.text(`Fecha: ${albaran.fecha ? fmtDate(albaran.fecha) : '—'}`, 40, 88);
  doc.text(`Cliente: ${cliente ? cliente.nombre : '—'}`, 40, 99);
  let metaY = 110;
  if(cliente && cliente.telefono){ doc.text(`Tel: ${cliente.telefono}`, 40, metaY); metaY += 11; }
  if(cliente && cliente.email){ doc.text(`Email: ${cliente.email}`, 40, metaY); metaY += 11; }
  doc.text(`Estado: ${albaran.estado||'—'}`, 40, metaY);

  // "Entregar en", pegado justo debajo de "Estado" (misma columna izquierda).
  const addrLabelY = metaY + 18;
  const addrBodyY = metaY + 28;
  let addrBottom = addrLabelY;
  if(albaran.direccionEntrega){
    const addrLines = doc.splitTextToSize(albaran.direccionEntrega, 300);
    doc.setFontSize(6.5);
    doc.setTextColor(130);
    doc.text('ENTREGAR EN', 40, addrLabelY);
    doc.setFontSize(7.5);
    doc.setTextColor(30);
    doc.text(addrLines, 40, addrBodyY);
    addrBottom = Math.max(addrBottom, addrBodyY + addrLines.length*9 + 12);
  }
  // La tabla de productos no puede empezar antes de que acaben tanto la
  // columna izquierda (cliente + entrega) como la derecha (logo + remitente).
  let tableStartY = Math.max(addrBottom, remitenteBottomY, 122);

  // Notas, justo debajo de las direcciones (antes de la tabla de productos).
  if(albaran.contenido){
    doc.setFontSize(8);
    doc.setTextColor(100);
    const notesLines = doc.splitTextToSize(`Notas: ${albaran.contenido}`, 515);
    doc.text(notesLines, 40, tableStartY);
    tableStartY += notesLines.length*10 + 12;
  }

  // Las cabeceras de columna necesitan su propio "halign" a la derecha (el
  // de columnStyles solo alinea el cuerpo, no la cabecera, por una
  // particularidad de la librería del PDF).
  const rightHead = (txt)=> ({ content: txt, styles: { halign:'right' } });
  const head = sinPrecio
    ? [['','Producto', rightHead('Cant.')]]
    : [['','Producto', rightHead('Cant.'), rightHead('Precio ud.'), rightHead('Subtotal')]];
  const body = items.length ? items.map(it=>{
    const lineSubtotal = (Number(it.precio)||0)*(Number(it.cantidad)||0);
    const nombreConCodigo = it.codigo ? `${it.nombre||'—'}\n${it.codigo}` : (it.nombre||'—');
    return sinPrecio
      ? ['', nombreConCodigo, String(it.cantidad)]
      : ['', nombreConCodigo, String(it.cantidad), it.precio? '€ '+Number(it.precio).toFixed(2):'—', it.precio? '€ '+lineSubtotal.toFixed(2):'—'];
  }) : [sinPrecio ? ['', '(Sin productos añadidos)', ''] : ['', '(Sin productos añadidos)', '', '', '']];

  doc.autoTable({
    startY: tableStartY,
    head, body,
    styles:{ fontSize:7.5, cellPadding:5, overflow:'linebreak', minCellHeight:34, valign:'middle' },
    columnStyles: sinPrecio
      ? { 0:{cellWidth:34}, 1:{cellWidth:441}, 2:{cellWidth:40, halign:'right'} }
      : { 0:{cellWidth:34}, 1:{cellWidth:260}, 2:{cellWidth:40, halign:'right'}, 3:{cellWidth:90, halign:'right'}, 4:{cellWidth:90, halign:'right'} },
    headStyles:{ fillColor:[76,141,255], fontSize:7.5, valign:'middle' },
    margin:{ left:40, right:40 },
    didDrawCell: function(data){
      // Dibuja la foto del producto dentro de la primera columna (vacía de
      // texto a propósito) de cada fila del cuerpo de la tabla. Si el
      // producto no tiene foto propia, se usa la del propio albarán.
      if(data.section !== 'body' || data.column.index !== 0) return;
      const item = items[data.row.index];
      if(!item) return;
      const prod = invById[item.productoId];
      const img = (prod && prod.imagen) || albaran.imagen || '';
      if(!img) return;
      if(img.indexOf('data:image') !== 0){ algunaFotoProductoNoIncrustable = true; return; }
      const m = /^data:image\/(\w+);base64,/i.exec(img);
      const fmt = m ? (m[1].toUpperCase()==='JPG' ? 'JPEG' : m[1].toUpperCase()) : 'JPEG';
      const size = Math.min(data.cell.height, data.cell.width) - 6;
      const x = data.cell.x + (data.cell.width - size)/2;
      const y = data.cell.y + (data.cell.height - size)/2;
      try{ doc.addImage(img, fmt, x, y, size, size, undefined, 'FAST'); }catch(e){ algunaFotoProductoNoIncrustable = true; }
    }
  });
  const finalY = doc.lastAutoTable.finalY || tableStartY + 10;

  if(!sinPrecio){
    doc.setFontSize(8);
    doc.setTextColor(60);
    doc.text('Subtotal:', 380, finalY + 20);
    doc.text(`€ ${subtotal.toFixed(2)}`, 515, finalY + 20, {align:'right'});
    doc.text(`IVA (${ivaPct}%):`, 380, finalY + 34);
    doc.text(`€ ${ivaImporte.toFixed(2)}`, 515, finalY + 34, {align:'right'});
    doc.setDrawColor(200); doc.line(380, finalY + 41, 515, finalY + 41);
    doc.setFontSize(11);
    doc.setTextColor(20);
    doc.text('TOTAL:', 380, finalY + 57);
    doc.text(`€ ${total.toFixed(2)}`, 515, finalY + 57, {align:'right'});
  }
  let bottomY = finalY + (sinPrecio ? 18 : 70);

  // Firmas de quien entrega y quien recibe, con nombre y fecha debajo.
  const entregaFirma = _albaranFirmaParsed(albaran.firmaEntrega);
  const recibeFirma = _albaranFirmaParsed(albaran.firmaRecibe);
  let sigY = bottomY + 26;
  if(sigY + 120 > 800){ doc.addPage(); sigY = 60; } // evita que las firmas queden cortadas al final de la página
  const fechaTxt = albaran.fecha ? fmtDate(albaran.fecha) : '—';
  function drawSigBox(titulo, firma, x){
    const boxW = 230, boxH = 72;
    doc.setFontSize(7);
    doc.setTextColor(130);
    doc.text(titulo.toUpperCase(), x, sigY);
    doc.setDrawColor(200);
    doc.rect(x, sigY+7, boxW, boxH);
    if(firma.imagen){
      try{ doc.addImage(firma.imagen, 'PNG', x+4, sigY+11, boxW-8, boxH-8, undefined, 'FAST'); }catch(e){}
    }
    doc.setDrawColor(20);
    doc.line(x, sigY+7+boxH+16, x+boxW, sigY+7+boxH+16);
    doc.setFontSize(8);
    doc.setTextColor(20);
    doc.text(firma.nombre || '', x, sigY+7+boxH+28);
    doc.setFontSize(7);
    doc.setTextColor(120);
    doc.text(`Fecha: ${fechaTxt}`, x, sigY+7+boxH+40);
  }
  drawSigBox('Entrega', entregaFirma, 40);
  drawSigBox('Recibe', recibeFirma, 305);

  doc.save(`albaran_${String(albaran.numero||'sin_numero').replace(/[\\/:*?"<>|]/g,'_')}.pdf`);
  if(algunaFotoProductoNoIncrustable){
    toast('PDF exportado, pero alguna foto no se pudo incrustar (quedó como enlace, no como imagen). Vuelve a añadirla con "📋 Pegar la imagen copiada".', '⚠️', 6500);
  } else {
    toast('PDF exportado');
  }
}

function toggleInvExportMenu(){
  const menu = document.getElementById('inv-export-menu');
  if(!menu) return;
  menu.classList.toggle('open');
}
function toggleInvToolsMenu(){
  const menu = document.getElementById('inv-tools-menu');
  if(!menu) return;
  menu.classList.toggle('open');
}
document.addEventListener('click', (e)=>{
  const menu = document.getElementById('inv-export-menu');
  const btn = document.getElementById('inv-export-btn');
  if(!menu || !menu.classList.contains('open')) return;
  if(menu.contains(e.target) || (btn && btn.contains(e.target))) return;
  menu.classList.remove('open');
});
document.addEventListener('click', (e)=>{
  const menu = document.getElementById('inv-tools-menu');
  const btn = document.getElementById('inv-tools-btn');
  if(!menu || !menu.classList.contains('open')) return;
  if(menu.contains(e.target) || (btn && btn.contains(e.target))) return;
  menu.classList.remove('open');
});

async function exportAllJSON(){
  const full = {};
  await Promise.all(Object.keys(MODULES).map(async key=>{ full[key] = await getList(key); }));
  const today = fechaLocalISO();
  try{
    await downloadJSON(full, `gestion_almacen_backup_${today}.json`);
    toast('Copia de seguridad descargada');
  }catch(e){
    if(e.name !== 'AbortError') toast('⚠️ No se pudo exportar la copia de seguridad', '⚠️');
  }
}

/* Extract an array of records from arbitrary JSON shapes:
   - a plain array
   - {items:[...]}, {data:[...]}, {list:[...]}, {<moduleKey>:[...]} */
function extractArray(data, key){
  if(Array.isArray(data)) return data;
  if(data && typeof data === 'object'){
    if(Array.isArray(data[key])) return data[key];
    if(Array.isArray(data.items)) return data.items;
    if(Array.isArray(data.data)) return data.data;
    if(Array.isArray(data.list)) return data.list;
    // Formatos conocidos de otras apps/exportaciones (p.ej. el programa de
    // escritorio de inventario, que envuelve la lista en "productos").
    if(Array.isArray(data.productos)) return data.productos;
    if(Array.isArray(data.registros)) return data.registros;
    if(Array.isArray(data.records)) return data.records;
    // App de préstamos/salidas de material (almacen.pyw): envuelve en "salidas".
    if(key === 'almacen' && Array.isArray(data.salidas)) return data.salidas;
    // App de transportista (transportista.pyw): disponible en los dos
    // módulos con los que puede encajar (Almacén Salida y Almacén
    // Entradas) — se importa entero, tú decides en cuál de los dos lo cargas.
    if((key === 'almacen' || key === 'transportista') && Array.isArray(data.envios)) return data.envios;
  }
  return null;
}

/* Convierte una línea de "Almacén Salida/Préstamos" (almacen.pyw) o de
   "Transportista" (transportista.pyw) al formato de este módulo. El nombre
   del material se busca en Inventario para enlazar el producto real
   (columna "Productos") y rellenar el "Código producto" — invLookup es un
   mapa nombre-en-minúsculas → {id, codigo}, ya construido desde Inventario. */
/* Normaliza un nombre de producto para compararlo de forma flexible: quita
   espacios de sobra (incluidos los dobles, muy típicos en estos catálogos),
   pasa a minúsculas. Se usa siempre igual, tanto para construir el índice
   de Inventario como para buscar en él. */
function _normNombreProducto(s){
  return String(s||'').trim().toLowerCase().replace(/\s+/g,' ');
}
/* Normalización "por palabras" para comparar texto libre contra nombres de
   producto: quita acentos, pasa a minúsculas y convierte cualquier símbolo
   o puntuación en espacio. Se usa tanto para el buscador de "Producto de
   Inventario" (Almacén Salida/Entradas y demás formularios con ref) como
   para el enlace automático por nombre exacto, así que si el texto escrito
   difiere solo en tildes, mayúsculas o puntuación de lo que ya hay en
   Inventario, se sigue reconociendo como el mismo producto en vez de
   ofrecer crear uno duplicado. */
function _normPalabras(s){
  return String(s ?? '')
    .toLowerCase()
    .normalize('NFD').replace(/[\u0300-\u036f]/g,'')
    .replace(/[^a-z0-9]+/g,' ')
    .trim();
}
/* Comprueba si el "modelo" de un equipo de Ciclo de Vida Hardware existe
   ya en Inventario (ADTI y/o ISP). Como el texto del modelo suele ser más
   detallado que el nombre corto de un producto en Inventario (p. ej.
   "HPE Aruba 5406R zl2 · chasis J9850A" frente a "Aruba 5406R"), se
   compara por los tokens más distintivos del modelo (los que contienen
   números/letras de referencia, como "CCR1072-1G-8S+" o "M290") en vez de
   exigir una coincidencia exacta de todo el texto. */
/* Algunos fabricantes tienen su propia abreviatura oficial que es muy
   distinta al nombre completo escrito (p.ej. MikroTik llama "RB" a sus
   "RouterBOARD" — "RB1100" y "RouterBoard 1100" son el mismo modelo, pero
   como texto no se parecen en nada). Se normalizan aquí ANTES de comparar,
   tanto el texto de Ciclo de Vida como el de Inventario, para que las dos
   formas de escribirlo se conviertan en la misma. */
function _canonizarAbreviaturasModelo(s){
  return String(s||'')
    .replace(/\brouter\s*board\b/gi, 'rb')  // "RouterBoard" / "Router Board" -> "rb"
    .replace(/\bswitch\s*os\b/gi, 'swos');  // por si acaso, mismo criterio para otra abreviatura típica de MikroTik
}
function _sinSeparadores(s){ return String(s||'').replace(/[\s\-_]+/g, ''); }
/* Comprueba si el "modelo" de un equipo de Ciclo de Vida Hardware existe
   ya en Inventario (ADTI y/o ISP). Mejorado para detectar modelos con tokens
   cortos (ej. "8XP", "M5") o cuando no se extraen tokens claros. */
function _modeloEnInventario(modelo, invADTI, invISP, categoria){
  const texto = _normNombreProducto(_canonizarAbreviaturasModelo(modelo));
  if(!texto) return {enADTI:false, enISP:false, productosADTI:[], productosISP:[]};

  // Extraer tokens: palabras con al menos 2 caracteres y algún dígito,
  // o tokens de 3 caracteres (aunque sean alfanuméricos) para cubrir casos como "8XP"
  const tokens = texto.split(/[\s,;·()/]+/).filter(t => {
    if (t.length >= 2 && /[0-9]/.test(t)) return true;
    if (t.length === 3 && /[A-Za-z0-9]/.test(t)) return true; // tokens de 3 chars, ej. "8XP"
    return false;
  });

  // Si no hay tokens, usar el texto completo normalizado para búsqueda flexible
  const usarTextoCompleto = tokens.length === 0;

  // Categoría compatible (si ambas tienen categoría, deben coincidir)
  const catCiclo = _normNombreProducto(categoria || '');
  function categoriaCompatible(p){
    const catProd = _normNombreProducto(p.categoria || '');
    if(!catCiclo || !catProd) return true;
    return catProd.includes(catCiclo) || catCiclo.includes(catProd);
  }

  function tokenEncajaEn(n, nSinEspacios, tok){
    const escapado = tok.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    // Coincidencia como palabra completa (con límites de palabra)
    const re = new RegExp('(^|[^a-z0-9])' + escapado + '($|[^a-z0-9])', 'i');
    if(re.test(n)) return true;
    // Coincidencia quitando espacios
    if(nSinEspacios.includes(tok)) return true;
    // Coincidencia quitando guiones y espacios
    if(_sinSeparadores(n).includes(_sinSeparadores(tok))) return true;
    // Último recurso: si el token es corto (3-4 chars) y aparece en el nombre limpio
    if(tok.length >= 2 && n.includes(tok)) return true;
    return false;
  }

  function encontrarEnLista(lista){
    return (lista||[]).filter(p => {
      if(!categoriaCompatible(p)) return false;
      // Primero intentar por el campo Modelo
      const modeloLimpio = _normNombreProducto(_canonizarAbreviaturasModelo(p.modelo || ''));
      if(modeloLimpio){
        const modeloSinEspacios = modeloLimpio.replace(/\s+/g, '');
        // Si hay tokens, todos deben encajar; si no hay tokens, usar comparación flexible
        if(tokens.length > 0){
          if(tokens.some(tok=> tokenEncajaEn(modeloLimpio, modeloSinEspacios, tok))) return true;
        } else {
          // Sin tokens: comparar el texto completo del modelo del equipo con el modelo del producto
          if(modeloLimpio.includes(texto) || texto.includes(modeloLimpio)) return true;
        }
      }
      // Si no coincidió por Modelo, buscar en Productos + Dolibar
      const n = _normNombreProducto(_canonizarAbreviaturasModelo((p.nombre||'') + ' ' + (p.equivalencia||'')));
      if(!n) return false;
      const nSinEspacios = n.replace(/\s+/g, '');
      if(tokens.length > 0){
        // Todos los tokens deben encajar en el nombre/dolibar
        return tokens.every(tok=> tokenEncajaEn(n, nSinEspacios, tok));
      } else {
        // Sin tokens: comparación flexible de texto completo
        return n.includes(texto) || texto.includes(n);
      }
    });
  }

  const productosADTI = encontrarEnLista(invADTI);
  const productosISP = encontrarEnLista(invISP);
  return { enADTI: productosADTI.length>0, enISP: productosISP.length>0, productosADTI, productosISP };
}
/* Traduce el valor del selector "Inventario" (ADTI/ISP) de Almacén
   Salida/Entradas a la clave real del módulo correspondiente. */
function _inventarioKeyFromTipo(tipo){
  return tipo === 'ISP' ? 'inventario_isp' : (tipo === 'ANXANET' ? 'inventario_anxanet' : (tipo === 'EXT' ? 'inventario_ext' : (tipo === 'EXTB' ? 'inventario_ext_base' : 'inventario')));
}
function _tipoFromInventarioKey(key){
  return key === 'inventario_isp' ? 'ISP' : (key === 'inventario_anxanet' ? 'ANXANET' : (key === 'inventario_ext' ? 'EXT' : (key === 'inventario_ext_base' ? 'EXTB' : 'ADTI')));
}
function _buscarProductoPorNombre(nombre, invLookup){
  if(!nombre || !invLookup) return null;
  const n = _normNombreProducto(nombre);
  if(!n) return null;
  if(invLookup[n]) return invLookup[n]; // coincidencia exacta
  // Si no hay coincidencia exacta, se prueba con la que más se parezca
  // (el nombre de uno contiene al del otro), para no dejarlo en blanco
  // si solo cambian mayúsculas, espacios o algún detalle menor.
  for(const key in invLookup){
    if(key.length > 4 && (key.includes(n) || n.includes(key))) return invLookup[key];
  }
  // Último intento: igual, pero quitando espacios y guiones de en medio —
  // para cuando la única diferencia es un espacio/guion puesto en otro
  // sitio (p.ej. "CCR 1072" frente a "CCR-1072").
  const nSinSeparadores = n.replace(/[\s\-_]+/g, '');
  for(const key in invLookup){
    const keySinSeparadores = key.replace(/[\s\-_]+/g, '');
    if(keySinSeparadores.length > 4 && (keySinSeparadores.includes(nSinSeparadores) || nSinSeparadores.includes(keySinSeparadores))) return invLookup[key];
  }
  return null;
}

/* Repasa Almacén Salida/Entradas buscando líneas que todavía no tengan
   producto enlazado (p.ej. porque se importaron antes de tener este
   enlace automático) e intenta enlazarlas ahora, comparando su nombre
   contra el Inventario actual. No toca las que ya estén enlazadas. */
/* Rellena (o actualiza) el campo "Modelo" a partir del texto "Modelo: XXX"
   / "Mod. XXX" (o, si no hay ninguno de los dos pero sí un "|", lo que
   haya antes del símbolo) que ya hubiera escrito a mano dentro de
   Productos (nombre), Dolibar o Notas. Siempre vuelve a calcularlo desde
   el texto original cada vez que se pulsa el botón — así nunca se queda
   "pegado" a un valor antiguo de una pasada anterior (p.ej. un "-" suelto
   de una prueba vieja). No borra el texto original de esos campos, solo
   escribe el resultado en el campo Modelo. */
/* Rellena (o actualiza) el campo "Fecha" de Almacén Salida/Entradas a
   partir de texto tipo "Fecha: X" o "Entregado: X" que ya hubiera quedado
   guardado dentro de Notas de una importación antigua (antes ese dato se
   perdía dentro del texto, sin llegar al campo Fecha de verdad). No borra
   el texto original de Notas, solo copia el valor encontrado. */
/* Compara dos registros de Almacén Salida/Entradas para saber si son "el
   mismo movimiento": mismo producto (por enlace de Inventario, o por el
   nombre/contenido si no hay enlace) + mismo movimiento (tipo y cantidad)
   + misma fecha. Si a alguno de los dos le falta la fecha, no se descarta
   por eso — es un dato incompleto, no una prueba de que sea un movimiento
   distinto. */
/* Elimina duplicados que ya estén guardados en Almacén Salida/Entradas
   (por ejemplo, de haber importado el mismo JSON varias veces antes de
   tener la comprobación al importar). Se queda con el primero de cada
   grupo repetido y borra el resto. */
/* Elimina duplicados en Ciclo de Vida Hardware — se identifica el equipo
   por Activo (nombre) + Modelo + Ubicación/Nodo, ignorando el id. */
/* Comprueba si dos productos de Inventario son "el mismo, puesto dos
   veces" — misma ubicación (sin importar mayúsculas/espacios) y nombres
   parecidos (no hace falta que sean exactamente iguales: uno puede
   contener al otro, o coincidir quitando espacios/guiones), igual que se
   hace al enlazar productos automáticamente. */
/* Solo CUENTA cuántos productos parecen duplicados (mismo criterio que
   "Eliminar duplicados"), sin tocar nada — para poder avisar en Inicio. */
const _dupConteoCache = new Map();
function _contarPosiblesDuplicados(list){
  // Mismo contenido que la última vez → mismo resultado (el Inicio lo pide
  // cada vez que se abre y el cálculo compara todos los productos entre sí).
  const firma = list.length + '#' + list.map(r=> (r.id||'') + '|' + (r.nombre||'') + '|' + (r.codigo||'') + '|' + (r.ubicacion||'') + '|' + (r.stock ?? '')).join('\n');
  if(_dupConteoCache.has(firma)) return _dupConteoCache.get(firma);
  const n = _contarPosiblesDuplicadosSinCache(list);
  if(_dupConteoCache.size > 8) _dupConteoCache.clear();
  _dupConteoCache.set(firma, n);
  return n;
}
function _contarPosiblesDuplicadosSinCache(list){
  // Cuenta las dos señales, igual que hace ahora "Eliminar duplicados":
  // primero los de código exacto (que ya no entran en _sonProductosDuplicados,
  // se resuelven aparte), y luego los de nombre parecido sobre lo que quede.
  // OJO: se opera sobre copias superficiales de cada registro — esto es solo
  // un CONTEO para el badge del dashboard, y _fusionarPorCodigoExacto muta
  // los objetos que recibe; sin copiarlos antes, contar duplicados podría
  // alterar sin querer el stock real cacheado con solo abrir el dashboard.
  const copia = list.map(r=> ({...r}));
  const { lista: listaTrasCodigo, fusionados } = _fusionarPorCodigoExacto(copia);
  const conservados = [];
  let contador = fusionados;
  listaTrasCodigo.forEach(rec=>{
    if(conservados.some(otro=> _sonProductosDuplicados(rec, otro))) contador++;
    else conservados.push(rec);
  });
  return contador;
}
/* Igual que _contarPosiblesDuplicados, pero CRUZADO entre Inventario ADTI e
   ISP: el mismo artículo (misma ubicación y nombre parecido) puede haberse
   dado de alta sin querer en los dos inventarios a la vez — algo que el
   detector normal no ve porque solo compara cada inventario consigo mismo. */
async function _buscarDuplicadosCruzados(){
  const invADTI = (await getList('inventario')).map(p=>({...p, _modulo:'inventario'}));
  const invISP = (await getList('inventario_isp')).map(p=>({...p, _modulo:'inventario_isp'}));
  const pares = [];
  invADTI.forEach(a=>{
    invISP.forEach(b=>{
      if(_sonProductosDuplicados(a, b)) pares.push({adti:a, isp:b});
    });
  });
  return pares;
}
/* Ventana con el listado de duplicados cruzados ADTI↔ISP, cada uno con
   acceso directo a ver ambas fichas — no se fusionan automáticamente (al
   estar en inventarios distintos, conviene decidir a mano cuál se queda). */
async function mostrarDuplicadosCruzados(){
  const pares = await _buscarDuplicadosCruzados();
  const box = document.getElementById('modal-box-2');
  box.dataset.vista = 'dupcruzado';
  const filas = pares.length ? pares.map((p,i)=> {
    const dolibarADTI = (p.adti.equivalencia||'').trim();
    const dolibarISP = (p.isp.equivalencia||'').trim();
    // Si uno de los dos tiene el Dolibar puesto y el otro no, se puede
    // copiar directamente sin tener que volver a escribirlo a mano.
    let sincronizarBtn = '';
    if(dolibarADTI && !dolibarISP){
      sincronizarBtn = `<button class="icon-btn" data-sync-dolibar="${i}" data-sync-dolibar-hacia="isp" style="width:auto;padding:0 10px;height:30px;font-size:11.5px;">🔄 Copiar Wingest a ISP</button>`;
    } else if(dolibarISP && !dolibarADTI){
      sincronizarBtn = `<button class="icon-btn" data-sync-dolibar="${i}" data-sync-dolibar-hacia="adti" style="width:auto;padding:0 10px;height:30px;font-size:11.5px;">🔄 Copiar Wingest a ADTI</button>`;
    }
    return `
    <div class="task-row" style="align-items:flex-start;gap:10px;flex-wrap:wrap;">
      <span class="task-dot" style="background:#D97706;margin-top:6px;"></span>
      <div style="flex:1;min-width:220px;">
        <div style="font-weight:700;margin-bottom:2px;">${esc(p.adti.nombre||'—')}</div>
        <div style="font-size:12px;color:var(--text-dim);">
          ADTI: ${esc(p.adti.ubicacion||'—')} · stock ${Number(p.adti.stock)||0} · Wingest: ${dolibarADTI ? esc(dolibarADTI) : '<span style="color:#D97706;">vacío</span>'}
          &nbsp;·&nbsp;
          ISP: ${esc(p.isp.ubicacion||'—')} · stock ${Number(p.isp.stock)||0} · Wingest: ${dolibarISP ? esc(dolibarISP) : '<span style="color:#D97706;">vacío</span>'}
        </div>
      </div>
      ${sincronizarBtn}
      <button class="icon-btn" data-dupcruzado-ver="inventario" data-dupcruzado-buscar="${esc(p.adti.codigo||p.adti.nombre||'')}" style="width:auto;padding:0 10px;height:30px;font-size:11.5px;">Ver en ADTI</button>
      <button class="icon-btn" data-dupcruzado-ver="inventario_isp" data-dupcruzado-buscar="${esc(p.isp.codigo||p.isp.nombre||'')}" style="width:auto;padding:0 10px;height:30px;font-size:11.5px;">Ver en ISP</button>
    </div>`;
  }).join('') : '<div class="empty-note">No se ha encontrado ningún posible duplicado entre ADTI e ISP.</div>';

  box.innerHTML = `
    <button class="modal-x-close" id="dupcruzado-close">✕</button>
    <h2>🔀 Posibles duplicados entre ADTI e ISP (${pares.length})</h2>
    <p style="color:var(--text-dim);font-size:13px;margin:-8px 0 16px;">Mismo nombre parecido y misma ubicación en los dos inventarios — puede que el mismo artículo se diera de alta sin querer en ambos. No se fusionan solos (están en inventarios distintos); revísalos y decide a mano cuál conservar. Si a uno de los dos le falta el Wingest, puedes copiarlo directamente del otro con el botón 🔄.</p>
    <div class="tasks-panel" style="max-height:55vh;overflow-y:auto;box-shadow:none;border:none;padding:0;">${filas}</div>
  `;
  document.getElementById('modal-overlay-2').classList.add('active');
  box.scrollTop = 0;
  document.getElementById('dupcruzado-close').addEventListener('click', ()=> closeModal('modal-overlay-2'));
  box.querySelectorAll('[data-dupcruzado-ver]').forEach(b=>{
    b.addEventListener('click', ()=> mostrarProductoEnVentana(b.dataset.dupcruzadoVer, b.dataset.dupcruzadoBuscar));
  });
  box.querySelectorAll('[data-sync-dolibar]').forEach(b=>{
    b.addEventListener('click', async ()=>{
      const par = pares[parseInt(b.dataset.syncDolibar, 10)];
      const hacia = b.dataset.syncDolibarHacia; // 'isp' o 'adti'
      const origenModulo = hacia === 'isp' ? 'inventario' : 'inventario_isp';
      const destinoModulo = hacia === 'isp' ? 'inventario_isp' : 'inventario';
      const origenId = hacia === 'isp' ? par.adti.id : par.isp.id;
      const destinoId = hacia === 'isp' ? par.isp.id : par.adti.id;
      const valorDolibar = hacia === 'isp' ? par.adti.equivalencia : par.isp.equivalencia;
      const listaOrigen = await getList(origenModulo);
      const listaDestino = origenModulo === destinoModulo ? listaOrigen : await getList(destinoModulo);
      const itemDestino = listaDestino.find(x=> x.id === destinoId);
      if(!itemDestino){ toast('No se ha encontrado el producto de destino — puede que se haya movido o borrado mientras tanto.', '⚠️'); return; }
      itemDestino.equivalencia = valorDolibar;
      const ok = await saveList(destinoModulo, listaDestino);
      if(ok){
        toast('✓ Wingest copiado a ' + (hacia==='isp' ? 'ISP' : 'ADTI'));
        await mostrarDuplicadosCruzados(); // refresca la ventana para que ya no salga el botón de sincronizar en ese par
      }
    });
  });
}
/* Normalizaciones ya calculadas por texto: comparar miles de productos entre
   sí repetía las mismas expresiones regulares millones de veces (era lo que
   hacía lenta la apertura de la app con inventarios grandes). */
const _dupNormCache = new Map();
function _dupNorm(txt){
  let r = _dupNormCache.get(txt);
  if(r === undefined){
    const n = _normNombreProducto(txt || '');
    r = { n, sin: n.replace(/[\s\-_]+/g, '') };
    if(_dupNormCache.size > 60000) _dupNormCache.clear();
    _dupNormCache.set(txt, r);
  }
  return r;
}
function _sonProductosDuplicados(a, b){
  // El caso de "mismo código exacto" ya no pasa por aquí — se resuelve
  // aparte, automáticamente y sin preguntar, en eliminarDuplicadosInventario
  // (ver _fusionarPorCodigoExacto). Esta función solo se ocupa del caso
  // "más difuso": nombre parecido, que sí conviene revisar antes de fusionar.
  const A = _dupNorm(a.nombre || ''), B = _dupNorm(b.nombre || '');
  const nA = A.n, nB = B.n;
  if(!nA || !nB) return false;
  const nASin = A.sin, nBSin = B.sin;
  const mismoNombre = nA === nB
    || (nA.length>4 && nB.length>4 && (nA.includes(nB) || nB.includes(nA)))
    || (nASin.length>4 && nBSin.length>4 && (nASin.includes(nBSin) || nBSin.includes(nASin)));
  if(!mismoNombre) return false;

  // Con el nombre ya coincidiendo, la ubicación solo actúa como freno
  // cuando AMBOS productos tienen una ubicación puesta y son distintas
  // entre sí — ahí sí podrían ser de verdad dos lotes guardados aposta en
  // sitios diferentes, así que no se fusionan solos. Pero si a cualquiera
  // de los dos le falta la ubicación, no se descarta el posible duplicado
  // solo por eso.
  const ubicA = _dupNorm(a.ubicacion || '').n;
  const ubicB = _dupNorm(b.ubicacion || '').n;
  if(ubicA && ubicB && ubicA !== ubicB) return false;
  return true;
}
/* Fusiona automáticamente (SIN preguntar) los registros que comparten un
   código exacto y no vacío — a diferencia del nombre parecido, un código
   idéntico no deja lugar a dudas de que es el mismo artículo repetido.
   Devuelve { lista, fusionados } — "lista" ya lleva la fusión aplicada
   (mismo array de objetos que "list", solo que sin los duplicados exactos
   y con el stock sumado en el que se conserva de cada grupo). */
function _fusionarPorCodigoExacto(list){
  const primerPorCodigo = {};
  let fusionados = 0;
  const resultado = [];
  list.forEach(rec=>{
    const cod = String(rec.codigo||'').trim().toLowerCase();
    if(!cod){ resultado.push(rec); return; }
    const base = primerPorCodigo[cod];
    if(!base){
      primerPorCodigo[cod] = rec;
      resultado.push(rec);
      return;
    }
    base.stock = (Number(base.stock)||0) + (Number(rec.stock)||0);
    if((rec.nombre||'').length > (base.nombre||'').length) base.nombre = rec.nombre;
    ['imagen','categoria','estadoProducto','equivalencia','modelo','precio','proveedor','ubicacion','distancia','notas'].forEach(campo=>{
      if(!base[campo] && rec[campo]) base[campo] = rec[campo];
    });
    fusionados++;
  });
  return { lista: resultado, fusionados };
}
/* Busca posibles duplicados DENTRO de Latiguillos, Pigtails/Conectores/
   Atenuadores y Cable de Red — pero a diferencia del detector general de
   Inventario (que solo mira "misma ubicación + nombre parecido"), aquí se
   agrupa por la clasificación EXACTA (mismo conector, longitud, tipo de
   fibra/categoría...), aunque estén guardados en ubicaciones distintas —
   porque lo normal es que cada variante concreta de latiguillo/pigtail/
   cable sea UN solo artículo con su stock, no varias fichas repartidas. */
async function _buscarDuplicadosFibra(){
  const [fibra, pigtails, cablesred] = await Promise.all([
    _listaPlanaLatiguillos(),
    _listaPlanaPigtails(),
    _listaPlanaCablesRed(),
  ]);
  const grupos = [];
  // Importante: el módulo (ADTI/ISP) siempre forma parte de la clave de
  // agrupación — dos productos con la misma clasificación pero en
  // inventarios distintos NO son duplicados entre sí (son dos inventarios
  // separados a propósito, es normal tener el mismo tipo de cable en
  // ambos). Solo se agrupan como posible duplicado los que coinciden en
  // clasificación DENTRO del mismo inventario.
  function agrupar(filas, origen, claveDe){
    const porClave = {};
    filas.filter(f=> f.clasificado).forEach(f=>{
      const clave = f.modulo + '|' + claveDe(f);
      if(!porClave[clave]) porClave[clave] = [];
      porClave[clave].push(f);
    });
    Object.values(porClave).forEach(grupo=>{
      if(grupo.length > 1) grupos.push({ origen, filas: grupo });
    });
  }
  agrupar(fibra, '🧵 Latiguillo', f=> `${f.categoria}|${f.conectorPar}|${f.longitud}|${f.tipoCable}`);
  agrupar(pigtails, '🪢 Pigtail/Conector/Atenuador', f=> `${f.tipo}|${f.conector}|${f.categoria}`);
  agrupar(cablesred, '🖧 Cable de Red', f=> `${f.categoria}|${f.longitud}`);
  return grupos;
}
async function mostrarDuplicadosFibra(){
  // Ya NO se fusiona nada por sí solo: solo se avisa de los de mismo código, y
  // se arreglan con "Eliminar duplicados" en Inventario (que enseña la lista).
  const _conMismoCodigo = {};
  for(const invKey of INVENTARIO_KEYS){
    const l = await getList(invKey);
    const { fusionados } = _fusionarPorCodigoExacto(l.map(r=> ({...r})));
    if(fusionados) _conMismoCodigo[invKey] = fusionados;
  }
  const totalMismoCodigo = Object.values(_conMismoCodigo).reduce((n,v)=> n + v, 0);
  const grupos = await _buscarDuplicadosFibra();
  const box = document.getElementById('modal-box-2');
  box.dataset.vista = 'dupfibra';
  const filas = grupos.length ? grupos.map(g=>{
    const filasProducto = g.filas.map(f=>{
      const p = f.producto;
      return `<div style="display:flex;align-items:center;gap:8px;padding:4px 0;">
        <span style="flex:1;font-size:12.5px;">${esc(p.nombre||'—')} — ${esc(p.ubicacion||'—')} · stock ${Number(p.stock)||0}</span>
        <button class="icon-btn" data-dupfibra-ver="${f.modulo}" data-dupfibra-buscar="${esc(p.codigo||p.nombre||'')}" style="width:auto;padding:0 10px;height:28px;font-size:11px;">Ver</button>
      </div>`;
    }).join('');
    return `
    <div class="task-row" style="align-items:flex-start;gap:10px;flex-direction:column;">
      <div style="font-weight:700;color:var(--text-faint);font-size:11px;text-transform:uppercase;letter-spacing:.05em;">${esc(g.origen)} — misma clasificación en ${g.filas.length} productos</div>
      ${filasProducto}
    </div>`;
  }).join('') : '<div class="empty-note">No se ha encontrado ninguna clasificación repetida en Latiguillos, Pigtails/Conectores/Atenuadores ni Cable de Red.</div>';

  const avisoCodigo = totalMismoCodigo
    ? `<div class="empty-note" style="border-color:#D97706;margin-bottom:14px;">⚠️ Hay ${totalMismoCodigo} producto${totalMismoCodigo===1?'':'s'} con el mismo código exacto en Inventario (${Object.entries(_conMismoCodigo).map(([k,v])=> esc(MODULES[k].label)+': '+v).join(' · ')}). No se han tocado: abre ese inventario y usa 🧹 Eliminar duplicados para revisarlos y fusionarlos.</div>`
    : '';
  box.innerHTML = `
    <button class="modal-x-close" id="dupfibra-close">✕</button>
    <h2>🧹 Posibles duplicados en Fibra Óptica (${grupos.length})</h2>
    ${avisoCodigo}
    <p style="color:var(--text-dim);font-size:13px;margin:-8px 0 16px;">Productos distintos con exactamente la misma clasificación (mismo conector, longitud, tipo...), aunque estén en ubicaciones diferentes. No se fusionan solos; revísalos y decide si de verdad son artículos repetidos o simplemente el mismo tipo repartido en varias baldas.</p>
    <div class="tasks-panel" style="max-height:55vh;overflow-y:auto;box-shadow:none;border:none;padding:0;">${filas}</div>
  `;
  document.getElementById('modal-overlay-2').classList.add('active');
  box.scrollTop = 0;
  document.getElementById('dupfibra-close').addEventListener('click', ()=> closeModal('modal-overlay-2'));
  box.querySelectorAll('[data-dupfibra-ver]').forEach(b=>{
    b.addEventListener('click', ()=> mostrarProductoEnVentana(b.dataset.dupfibraVer, b.dataset.dupfibraBuscar));
  });
}
/* Elimina duplicados en Inventario (ADTI o ISP) — se identifica el
   producto por ubicación igual y nombre parecido (no hace falta que sea
   idéntico letra por letra), que es lo que de verdad distingue "el mismo
   artículo puesto dos veces" de "dos artículos parecidos pero en sitios
   distintos". Al fusionar, se SUMA el stock de todas las copias en la que
   se conserva (para no perder unidades reales repartidas entre los
   duplicados), y se rellenan los campos que falten en la copia
   conservada con los de las demás. */
async function eliminarDuplicadosInventario(key){
  const list = (await getList(key)).map(r=> ({...r})); // copias: no se toca nada hasta confirmar
  const m = MODULES[key];

  // Grupos de duplicados: { motivo, conservado, eliminados:[] }. NADA se
  // fusiona ni se guarda sin que la persona vea la lista y confirme.
  const grupos = [];
  // Señal 1: mismo código exacto (no vacío).
  const porCodigo = new Map();
  const resto = [];
  list.forEach(rec=>{
    const cod = String(rec.codigo||'').trim().toLowerCase();
    if(!cod){ resto.push(rec); return; }
    if(!porCodigo.has(cod)){ const g = { motivo:'mismo código', conservado:rec, eliminados:[] }; porCodigo.set(cod, g); grupos.push(g); resto.push(rec); }
    else porCodigo.get(cod).eliminados.push(rec);
  });
  // Señal 2: nombre parecido y misma ubicación (sobre lo que queda).
  const gruposNombre = [];
  resto.forEach(rec=>{
    const g = gruposNombre.find(x=> _sonProductosDuplicados(rec, x.conservado));
    if(g) g.eliminados.push(rec);
    else gruposNombre.push({ motivo:'nombre parecido y misma ubicación', conservado:rec, eliminados:[] });
  });
  // Un grupo por código puede solaparse con uno por nombre (el conservado es el mismo registro): se unen.
  const candidatos = [];
  const porConservado = new Map();
  [...grupos, ...gruposNombre].forEach(g=>{
    if(!g.eliminados.length) return;
    const previo = porConservado.get(g.conservado);
    if(previo){ previo.eliminados.push(...g.eliminados); previo.motivo += ' + ' + g.motivo; }
    else { const c = { motivo:g.motivo, conservado:g.conservado, eliminados:[...g.eliminados] }; porConservado.set(g.conservado, c); candidatos.push(c); }
  });
  if(!candidatos.length){ toast('No se ha encontrado ningún duplicado.'); return; }

  const totalSobran = candidatos.reduce((n,g)=> n + g.eliminados.length, 0);
  // ¿Se parecen los nombres? Si dos productos comparten código pero se llaman
  // algo MUY distinto, el código está repetido por error: no se marca por defecto.
  const _tokens = n=> new Set(String(_normNombreProducto(n)||'').split(/\s+/).filter(t=> t.length > 2));
  const _nombresParecidos = (a, b)=>{
    const A = _tokens(a), B = _tokens(b);
    if(!A.size || !B.size) return true;
    let comunes = 0; A.forEach(t=>{ if(B.has(t)) comunes++; });
    return comunes / Math.min(A.size, B.size) >= 0.5;
  };
  candidatos.forEach(g=>{
    g.parecidos = g.eliminados.every(r=> _nombresParecidos(g.conservado.nombre, r.nombre));
    if(/mismo código/.test(g.motivo)){
      const igual = g.eliminados.every(r=> _normNombreProducto(r.nombre) === _normNombreProducto(g.conservado.nombre));
      g.motivo = igual ? 'mismo código y mismo nombre' : (g.parecidos ? 'mismo código y nombre parecido' : 'mismo código pero nombre distinto');
    }
  });
  const fila = (r, queda)=> `<tr style="${queda?'background:#ECFDF5;':'color:#B45309;'}">
      <td style="padding:2px 6px;white-space:nowrap;">${queda?'✅ se queda':'➡️ se fusiona'}</td>
      <td style="padding:2px 6px;">${esc(r.nombre||'—')}</td>
      <td style="padding:2px 6px;white-space:nowrap;">${esc(r.codigo||'—')}</td>
      <td style="padding:2px 6px;">${esc(r.ubicacion||'—')}</td>
      <td style="padding:2px 6px;text-align:right;">${Number(r.stock)||0}</td></tr>`;
  const bloques = candidatos.map((g,i)=>{
    const suma = [g.conservado, ...g.eliminados].reduce((n,r)=> n + (Number(r.stock)||0), 0);
    return `<div style="margin:8px 0;padding:8px 10px;border:1px solid #E2E8F0;border-radius:8px;background:#fff;">
      <label style="display:flex;gap:8px;align-items:center;font-weight:700;font-size:12.5px;cursor:pointer;">
        <input type="checkbox" class="dup-chk" data-i="${i}" ${g.parecidos?'checked':''}> Grupo ${i+1} · ${esc(g.motivo)} · stock resultante ${suma}${g.parecidos?'':' <span style="color:#B45309;">⚠️ nombres muy distintos — parece otro producto con el código repetido (desmarcado)</span>'}</label>
      <table style="width:100%;font-size:12px;border-collapse:collapse;margin-top:4px;">${fila(g.conservado,true)}${g.eliminados.map(r=> fila(r,false)).join('')}</table>
    </div>`;
  }).join('');
  const ok = await askYesNo(
    '🧹 Eliminar duplicados',
    `Se han encontrado <b>${totalSobran}</b> producto${totalSobran===1?'':'s'} repetido${totalSobran===1?'':'s'} en ${esc(m.label)}, en <b>${candidatos.length}</b> grupo${candidatos.length===1?'':'s'}. En cada grupo se conserva uno y se <b>suma</b> el stock de los demás en él. Solo se fusionan los grupos <b>marcados</b>; los que tienen nombres muy distintos vienen desmarcados. Revisa la lista.
     <label style="display:block;margin:8px 0;font-size:12.5px;cursor:pointer;"><input type="checkbox" onchange="document.querySelectorAll('.dup-chk').forEach(c=>c.checked=this.checked)"> Marcar / desmarcar todos</label>
     <div style="max-height:46vh;overflow-y:auto;margin:6px 0;">${bloques}</div>
     Antes de cambiar nada se guarda una copia de cómo está ahora. ¿Fusionar los grupos marcados?`,
    'Sí, fusionar los marcados', 'Cancelar'
  );
  // Se lee lo marcado ANTES de que se cierre/limpie la ventana.
  const marcados = new Set([...document.querySelectorAll('#modal-box-2 .dup-chk')].filter(c=> c.checked).map(c=> Number(c.dataset.i)));
  if(!ok) return;
  if(!marcados.size){ toast('No había ningún grupo marcado: no se ha cambiado nada.', 'ℹ️'); return; }

  // Copia de seguridad previa (si no se puede guardar, NO se toca nada).
  const seg = await guardarCopiaPrevia('eliminar-duplicados', [key]);
  if(!seg.ok){ toast('⚠️ No se ha cambiado nada. ' + seg.error, '⚠️', 9000); return; }

  const quitar = new Set();
  let fusionados = 0;
  candidatos.forEach((g,i)=>{
    if(!marcados.has(i)) return;
    g.eliminados.forEach(rec=>{
      g.conservado.stock = (Number(g.conservado.stock)||0) + (Number(rec.stock)||0);
      if((rec.nombre||'').length > (g.conservado.nombre||'').length) g.conservado.nombre = rec.nombre;
      ['imagen','codigo','categoria','estadoProducto','equivalencia','modelo','precio','proveedor','ubicacion','distancia','notas'].forEach(campo=>{
        if(!g.conservado[campo] && rec[campo]) g.conservado[campo] = rec[campo];
      });
      quitar.add(rec); fusionados++;
    });
  });
  const savedOk = await saveList(key, list.filter(r=> !quitar.has(r)));
  if(savedOk){
    toast(`✓ ${fusionados} duplicado${fusionados===1?'':'s'} fusionado${fusionados===1?'':'s'} (stock sumado en el que queda)` + (seg.carpeta ? ` · copia previa: ${seg.carpeta}` : ''), '✓', 7000);
    if(currentPage === key) refreshModuleTable(key);
  } else toast('⚠️ No se pudo guardar el resultado.', '⚠️');
}
/* Códigos repetidos en productos DISTINTOS (p.ej. un latiguillo y un cartucho de
   tinta con el mismo "pro_00016"). Se deja el código en el primero de cada grupo y
   a los demás se les da el siguiente código libre con el mismo formato. Los de
   nombre parecido se dejan: son duplicados de verdad (para eso, "Eliminar duplicados"). */
async function corregirCodigosRepetidos(key){
  const list = await getList(key);
  const porCodigo = new Map();
  list.forEach(r=>{
    const c = String(r.codigo||'').trim().toLowerCase();
    if(!c) return;
    if(!porCodigo.has(c)) porCodigo.set(c, []);
    porCodigo.get(c).push(r);
  });
  const _tok = n=> new Set(String(_normNombreProducto(n)||'').split(/\s+/).filter(t=> t.length > 2));
  const parecidos = (a,b)=>{ const A=_tok(a), B=_tok(b); if(!A.size||!B.size) return true; let c=0; A.forEach(t=>{ if(B.has(t)) c++; }); return c/Math.min(A.size,B.size) >= 0.5; };
  // Siguiente código libre, que no choque con ningún inventario.
  const plan = await _planCodigos(key);
  const formato = c=>{ const m = String(c).match(/^(.*?)(\d+)$/); return m ? { pref:m[1], ancho:m[2].length } : null; };
  const cambios = [];
  porCodigo.forEach(grupo=>{
    if(grupo.length < 2) return;
    const base = grupo[0];
    grupo.slice(1).forEach(r=>{
      if(parecidos(base.nombre, r.nombre)) return; // duplicado real: no se toca aquí
      const f = formato(String(base.codigo).trim());
      cambios.push({ rec:r, base, nuevo: f ? plan.siguiente(f.pref, Math.max(f.ancho, plan.ancho)) : plan.siguiente() });
    });
  });
  if(!cambios.length){ toast('No hay códigos repetidos en productos distintos.'); return; }
  const filas = cambios.map((c,i)=> `<label style="display:flex;gap:8px;align-items:flex-start;padding:4px 0;font-size:12.5px;border-bottom:1px solid #E2E8F0;cursor:pointer;">
      <input type="checkbox" class="cod-chk" data-i="${i}" checked style="margin-top:3px;">
      <span><b>${esc(c.rec.nombre||'—')}</b> <span style="color:var(--text-dim);">(${esc(c.rec.ubicacion||'sin ubicación')})</span><br>
      <span style="color:#B45309;">${esc(c.rec.codigo)}</span> → <b style="color:#059669;">${esc(c.nuevo)}</b>
      <span style="color:var(--text-dim);">· el código ${esc(c.base.codigo)} se queda en «${esc((c.base.nombre||'—').slice(0,50))}»</span></span></label>`).join('');
  const ok = await askYesNo('🔢 Corregir códigos repetidos',
    `Hay <b>${cambios.length}</b> producto${cambios.length===1?'':'s'} que comparte${cambios.length===1?'':'n'} código con otro producto distinto. Se les dará un código nuevo (el primero de cada grupo conserva el suyo). No se cambia nada más: nombre, stock y ubicación quedan igual.
     <div style="max-height:46vh;overflow-y:auto;margin:10px 0;">${filas}</div>Antes se guarda una copia. ¿Aplicar los marcados?`,
    'Sí, dar código nuevo', 'Cancelar');
  const marcados = new Set([...document.querySelectorAll('#modal-box-2 .cod-chk')].filter(c=> c.checked).map(c=> Number(c.dataset.i)));
  if(!ok || !marcados.size) return;
  const seg = await guardarCopiaPrevia('corregir-codigos', [key]);
  if(!seg.ok){ toast('⚠️ No se ha cambiado nada. ' + seg.error, '⚠️', 9000); return; }
  cambios.forEach((c,i)=>{ if(marcados.has(i)) c.rec.codigo = c.nuevo; });
  if(await saveList(key, list)){
    toast(`✓ ${marcados.size} código${marcados.size===1?'':'s'} corregido${marcados.size===1?'':'s'}` + (seg.carpeta ? ` · copia previa: ${seg.carpeta}` : ''), '✓', 7000);
    if(currentPage === key) refreshModuleTable(key);
  }
}
async function eliminarDuplicadosCiclovida(){
  const list = await getList('ciclovida');
  const firma = rec => [_normNombreProducto(rec.nombre), _normNombreProducto(rec.modelo), _normNombreProducto(rec.ubicacion)].join('¦');
  const vistos = new Set();
  const aConservar = [];
  let eliminados = 0;
  list.forEach(rec=>{
    const f = firma(rec);
    if(vistos.has(f)){ eliminados++; }
    else { vistos.add(f); aConservar.push(rec); }
  });
  if(!eliminados){
    toast('No se ha encontrado ningún duplicado.');
    return;
  }
  const ok = await askYesNo(
    '🧹 Eliminar duplicados',
    `Se han encontrado ${eliminados} equipo${eliminados===1?'':'s'} duplicado${eliminados===1?'':'s'} (mismo Activo, Modelo y Ubicación) — se conservará solo uno de cada grupo repetido. Queda una copia de seguridad de cómo estaba justo antes. ¿Continuar?`,
    'Sí, eliminar duplicados', 'Cancelar'
  );
  if(!ok) return;
  const savedOk = await saveList('ciclovida', aConservar);
  if(savedOk){
    toast(`✓ ${eliminados} duplicado${eliminados===1?'':'s'} eliminado${eliminados===1?'':'s'}`);
    if(currentPage === 'ciclovida') refreshModuleTable('ciclovida');
  }
}
async function eliminarDuplicadosAlmacen(key){
  const list = await getList(key);
  const aConservar = [];
  let eliminados = 0;
  list.forEach(rec=>{
    const yaHayUnoIgual = aConservar.some(otro=> _sonMovimientosDuplicados(rec, otro, key));
    if(yaHayUnoIgual){
      eliminados++;
    } else {
      aConservar.push(rec);
    }
  });
  if(!eliminados){
    toast('No se ha encontrado ningún duplicado.');
    return;
  }
  const m = MODULES[key];
  const ok = await askYesNo(
    '🧹 Eliminar duplicados',
    `Se han encontrado ${eliminados} registro${eliminados===1?'':'s'} duplicado${eliminados===1?'':'s'} (mismo producto, movimiento y fecha) en ${m.label} — se conservará solo uno de cada grupo repetido y se borrará el resto. Esto no se puede deshacer directamente, aunque queda una copia de seguridad de cómo estaba justo antes. ¿Continuar?`,
    'Sí, eliminar duplicados', 'Cancelar'
  );
  if(!ok) return;
  const savedOk = await saveList(key, aConservar);
  if(savedOk){
    toast(`✓ ${eliminados} duplicado${eliminados===1?'':'s'} eliminado${eliminados===1?'':'s'}`);
    if(currentPage === key) refreshModuleTable(key);
  }
}
async function extraerFechaDesdeNotas(key){
  const list = await getList(key);
  const RE_FECHA = /(?:fecha|entregado)\s*:?\s*([^\n;|]+)/i;
  let actualizados = 0;
  list.forEach(it=>{
    if(it.fecha && it.fecha.trim()) return; // ya tiene fecha puesta, no se toca
    const m = RE_FECHA.exec(it.notas || '');
    if(!m) return;
    const normalizada = _normalizarFechaLegacy(m[1].trim());
    if(normalizada){
      it.fecha = normalizada;
      actualizados++;
    }
  });
  if(!actualizados){
    toast('No se ha encontrado ningún texto "Fecha: X" en Notas que extraer.', '⚠️');
    return;
  }
  const ok = await askYesNo(
    '📅 Extraer fecha',
    `Se ha encontrado texto de fecha en ${actualizados} registro${actualizados===1?'':'s'} — se copiará al campo "Fecha", sin borrar el texto original de Notas. ¿Aplicar?`,
    'Sí, extraer', 'Cancelar'
  );
  if(!ok) return;
  const savedOk = await saveList(key, list);
  if(savedOk){
    toast(`✓ Fecha rellenada en ${actualizados} registro${actualizados===1?'':'s'}`);
    if(currentPage === key) refreshModuleTable(key);
  }
}
async function extraerModeloDesdeDolibarYDistancia(key){
  const list = await getList(key);
  // Reconoce tanto "Modelo:" completo como la abreviatura "Mod." — en los
  // dos casos, con o sin los dos puntos, y solo cuenta como "Mod" cuando
  // va seguido de un punto o dos puntos (para no confundirlo con otras
  // palabras que empiecen por "mod", como "modificado").
  const RE_MODELO = /\bmod(?:elo)?\s*[:.]\s*([^\n;·|]+)/i;
  let actualizados = 0;
  list.forEach(it=>{
    let encontrado = '';
    for(const campo of [it.equivalencia, it.nombre, it.notas]){
      const texto = campo || '';
      const m = RE_MODELO.exec(texto);
      if(m){ encontrado = m[1].trim(); break; }
      // Si no hay "Mod." pero sí hay un "|", se coge lo que hay antes
      // del símbolo (sin el "Mod." delante, el resto igual se descarta).
      if(texto.includes('|')){
        const antes = texto.split('|')[0].trim();
        if(antes){ encontrado = antes; break; }
      }
    }
    if(encontrado && encontrado !== it.modelo){
      it.modelo = encontrado;
      actualizados++;
    }
  });
  if(!actualizados){
    toast('No se ha encontrado ningún texto "Modelo: X" en Productos, Wingest o Notas que extraer.', '⚠️');
    return;
  }
  const ok = await askYesNo(
    '🔎 Extraer Modelo',
    `Se ha encontrado texto de modelo en ${actualizados} producto${actualizados===1?'':'s'} — se copiará (o actualizará) el campo "Modelo", sin borrar el texto original de donde estaba. ¿Aplicar?`,
    'Sí, extraer', 'Cancelar'
  );
  if(!ok) return;
  const savedOk = await saveList(key, list);
  if(savedOk){
    toast(`✓ Modelo rellenado en ${actualizados} producto${actualizados===1?'':'s'}`);
    if(currentPage === key) refreshModuleTable(key);
  }
}
/* Autocompleta la Categoría de todo el inventario en dos pasadas:
   1) Limpia las categorías "sueltas" que ya estaban puestas y solo las usan
      10 productos o menos (categorías de una sola fila, tanto si las creó
      esta misma herramienta antes de tener el filtro de 10 como si se
      pusieron a mano) — se vacían para poder revisarlas.
   2) Rellena con la primera palabra del Nombre cualquier producto que se
      quede sin categoría (los recién vaciados y los que ya estaban vacíos),
      pero SOLO si esa palabra aparece en el Nombre de MÁS DE 10 filas de
      todo el inventario — si no llega a esa cifra, se deja vacía.
   Los nuevos productos que se dan de alta ya se autocompletan solos al
   rellenar el formulario, con este mismo criterio. */
function _umbralAutocat(){
  const guardado = parseInt(localStorage.getItem('ui_umbralAutocat'), 10);
  return (Number.isFinite(guardado) && guardado >= 1) ? guardado : 5;
}
/* Rellena el código de los productos de Inventario (ADTI o ISP) que
   todavía no tengan uno puesto — con el formato "isp_001", "isp_002"...
   (o "adti_001" para ADTI), continuando desde el número más alto que ya
   exista con ese mismo prefijo, para no repetir ninguno. Los que ya
   tienen código puesto (sea cual sea su formato) no se tocan. */
/* Caso contrario al de "Reparar Código/Ubicación": aquí falta el NOMBRE
   (y también el Código), y lo que debería ser el nombre del producto está
   metido en Ubicación — típico de una importación donde la columna
   Productos/Nombre venía vacía en origen y el texto descriptivo del
   producto solo se conservó en la columna Ubicación. Se detecta con el
   mismo criterio simple que "Eliminar productos fantasma" (sin Nombre y
   sin Código), pero aquí en vez de borrar el registro se recupera el
   nombre desde Ubicación, así que conviene usar esta reparación (y la de
   Código/Ubicación) ANTES de eliminar fantasmas, para no perder datos
   recuperables. */
async function repararNombreConUbicacion(key){
  const list = await getList(key);
  const afectados = list.filter(p=> !String(p.nombre||'').trim() && !String(p.codigo||'').trim() && String(p.ubicacion||'').trim());
  if(!afectados.length){
    toast('No se ha encontrado ningún producto sin Nombre y sin Código cuya Ubicación tenga contenido para recuperar.', '⚠️');
    return;
  }
  const ejemplo = afectados.slice(0,5).map(p=>`«${esc(p.ubicacion)}»`).join(', ');
  const ok = await askYesNo(
    '🩹 Reparar Productos/Ubicación',
    `Se han encontrado ${afectados.length} producto${afectados.length===1?'':'s'} sin Nombre y sin Código, cuya Ubicación tiene en realidad pinta de ser el nombre del producto (p.ej. ${ejemplo}${afectados.length>5?'…':''}). Se moverá ese texto al campo Productos y se vaciará Ubicación en esos productos (después podrás rellenar la Ubicación real a mano, y usar "🔢 Autocompletar códigos" para ponerles Código). ¿Aplicar?`,
    'Sí, reparar', 'Cancelar'
  );
  if(!ok) return;
  afectados.forEach(p=>{ p.nombre = String(p.ubicacion||'').trim(); p.ubicacion = ''; });
  const guardadoOk = await saveList(key, list);
  if(guardadoOk){
    toast(`✓ Reparados ${afectados.length} producto${afectados.length===1?'':'s'}`);
    if(currentPage === key) await refreshModuleTable(key);
  }
}
/* Elimina "productos fantasma": registros sin Nombre y sin Código a la
   vez. En Inventario esto no debería pasar nunca en un producto real (el
   Nombre es obligatorio en el formulario), así que cuando aparecen varios
   así de golpe es casi siempre por haber importado por error un JSON de
   otro módulo (típicamente Almacén Salida/Entradas, que trae "cantidad",
   "contenido", etc. pero no "nombre" ni "stock", y la app lo confunde con
   el formato del programa de escritorio antiguo). Se muestra una vista
   previa con nombres/códigos y stock total antes de borrar nada. */
async function eliminarProductosFantasma(key){
  const list = await getList(key);
  const fantasma = list.filter(p=> !String(p.nombre||'').trim() && !String(p.codigo||'').trim());
  if(!fantasma.length){
    toast('No hay ningún producto sin Nombre y sin Código a la vez.', '⚠️');
    return;
  }
  const stockTotal = fantasma.reduce((s,p)=> s + (Number(p.stock)||0), 0);
  const ejemplo = fantasma.slice(0,5).map(p=>`«${esc(p.ubicacion||'—')}»`).join(', ');
  const ok = await askYesNo(
    '👻 Eliminar productos fantasma',
    `Se han encontrado ${fantasma.length} producto${fantasma.length===1?'':'s'} sin Nombre y sin Código (con ${stockTotal} unidades de stock en total) — p.ej. con Ubicación ${ejemplo}${fantasma.length>5?'…':''}. Esto suele pasar al importar por error un JSON de Almacén Salida/Entradas en Inventario. Se borrarán estos ${fantasma.length} registro${fantasma.length===1?'':'s'} (no afecta a ningún otro producto). ¿Eliminar?`,
    'Sí, eliminar', 'Cancelar'
  );
  if(!ok) return;
  const restante = list.filter(p=> String(p.nombre||'').trim() || String(p.codigo||'').trim());
  const guardadoOk = await saveList(key, restante);
  if(guardadoOk){
    toast(`✓ Eliminados ${fantasma.length} producto${fantasma.length===1?'':'s'} fantasma`);
    if(currentPage === key) await refreshModuleTable(key);
  }
}
/* Repara un fallo típico de importaciones desde Excel/JSON donde las
   columnas "Código" y "Ubicación" venían cambiadas de orden: el producto
   se queda sin Código, y su Ubicación pasa a ser en realidad el texto que
   debería estar en Código (p.ej. "pro_1403"). Se detecta reutilizando el
   mismo patrón de prefijo+número que usa "Autocompletar códigos" (el
   prefijo más repetido entre los códigos que SÍ están bien puestos): si la
   Ubicación de un producto sin Código encaja con ese mismo patrón, se
   mueve el valor a Código y se vacía Ubicación. Se pide confirmación antes,
   mostrando ejemplos, para no tocar ubicaciones reales por error. */
async function repararUbicacionConCodigo(key){
  const list = await getList(key);
  const codes = list.map(x=>String(x.codigo||'').trim()).filter(Boolean);
  const parsed = codes.map(c=>{
    const m = c.match(/^(.*?)(\d+)$/);
    return m ? { prefix:m[1] } : null;
  }).filter(Boolean);
  if(!parsed.length){
    toast('No hay ningún Código ya puesto con el que comparar el patrón — no se puede detectar automáticamente.', '⚠️');
    return;
  }
  const freq = {};
  parsed.forEach(p=> freq[p.prefix] = (freq[p.prefix]||0)+1);
  const bestPrefix = Object.keys(freq).sort((a,b)=>freq[b]-freq[a])[0];
  const prefixEsc = bestPrefix.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  const patron = new RegExp('^' + prefixEsc + '\\d+$', 'i');
  const afectados = list.filter(p=> !String(p.codigo||'').trim() && patron.test(String(p.ubicacion||'').trim()));
  if(!afectados.length){
    toast(`No se ha encontrado ningún producto sin Código cuya Ubicación parezca en realidad un código (patrón "${bestPrefix}NNN").`, '⚠️');
    return;
  }
  const ejemplo = afectados.slice(0,5).map(p=>`«${esc(p.ubicacion)}»`).join(', ');
  const ok = await askYesNo(
    '🩹 Reparar Código/Ubicación',
    `Se han encontrado ${afectados.length} producto${afectados.length===1?'':'s'} sin Código, cuya Ubicación tiene pinta de ser en realidad el Código (p.ej. ${ejemplo}${afectados.length>5?'…':''}) — probablemente de una importación donde esas dos columnas venían cambiadas. Se moverá ese valor al campo Código y se vaciará Ubicación en esos productos (podrás rellenar la Ubicación real después a mano). ¿Aplicar?`,
    'Sí, reparar', 'Cancelar'
  );
  if(!ok) return;
  afectados.forEach(p=>{ p.codigo = String(p.ubicacion||'').trim(); p.ubicacion = ''; });
  const guardadoOk = await saveList(key, list);
  if(guardadoOk){
    toast(`✓ Reparados ${afectados.length} producto${afectados.length===1?'':'s'}`);
    if(currentPage === key) await refreshModuleTable(key);
  }
}
/* Convención de códigos de cada inventario y "siguiente código libre" que no choca
   con NINGÚN inventario (ADTI, ISP, ANXANET, Ext). Se copia el formato que ya usa
   ese inventario (prefijo más habitual y nº de cifras del último código), p.ej.
   ADTI "pro_02156", ISP "PRD-0113". Si el inventario está vacío se usa un formato
   por defecto. */
async function _planCodigos(key){
  const keys = INVENTARIO_KEYS.filter(k=> MODULES[k]);
  const listas = {};
  for(const k of keys){ try{ listas[k] = await getList(k); }catch(e){ listas[k] = []; } }
  const usados = new Set();
  const maxPorPrefijo = {};
  const parse = c=>{ const m = String(c).match(/^(.*?)(\d+)$/); return m ? { pref:m[1], n:parseInt(m[2],10), ancho:m[2].length } : null; };
  keys.forEach(k=> (listas[k]||[]).forEach(r=>{
    const c = String(r.codigo||'').trim(); if(!c) return;
    usados.add(c.toLowerCase());
    const p = parse(c); if(p) maxPorPrefijo[p.pref] = Math.max(maxPorPrefijo[p.pref]||0, p.n);
  }));
  const defecto = { inventario:{pref:'pro_',ancho:5}, inventario_isp:{pref:'PRD-',ancho:4}, inventario_anxanet:{pref:'PRD-',ancho:4}, inventario_ext:{pref:'ext_',ancho:3}, inventario_ext_base:{pref:'base_',ancho:3} }[key] || {pref:'PRD-',ancho:4};
  // Formato propio de este inventario: prefijo más habitual; cifras = las del código con el número más alto.
  const propios = (listas[key]||[]).map(r=> parse(String(r.codigo||'').trim())).filter(Boolean);
  let pref = defecto.pref, ancho = defecto.ancho;
  if(propios.length){
    const freq = {}; propios.forEach(p=> freq[p.pref] = (freq[p.pref]||0) + 1);
    pref = Object.keys(freq).sort((x,y)=> freq[y]-freq[x])[0];
    ancho = propios.filter(p=> p.pref===pref).sort((x,y)=> y.n-x.n)[0].ancho;
  }
  const plan = {
    prefijo: pref, ancho, usados,
    /* Siguiente código libre; con prefijo/ancho distintos usa esos (p.ej. para respetar el del producto). */
    siguiente(prefijo, anchoCifras){
      const pf = prefijo != null ? prefijo : pref, an = anchoCifras || ancho;
      let n = (maxPorPrefijo[pf]||0) + 1, cod;
      while(usados.has((cod = pf + String(n).padStart(an,'0')).toLowerCase())) n++;
      maxPorPrefijo[pf] = n; usados.add(cod.toLowerCase());
      return cod;
    }
  };
  return plan;
}
/* ¿Dos nombres de producto se parecen (comparten al menos la mitad de sus palabras)? */
function _nombresSeParecen(a, b){
  const tk = n=> new Set(String(_normNombreProducto(n)||'').split(/\s+/).filter(t=> t.length > 2));
  const A = tk(a), B = tk(b);
  if(!A.size || !B.size) return true;
  let c = 0; A.forEach(t=>{ if(B.has(t)) c++; });
  return c / Math.min(A.size, B.size) >= 0.5;
}
/* Vuelve a dar código a los productos de UN inventario, con el prefijo y las cifras
   que se elijan (por defecto, el formato que ya usa ese inventario), sin repetir
   ningún código de ningún inventario. Dos modos: solo los que lo necesitan (vacíos,
   repetidos o con otro formato) o TODOS. Siempre enseña antes un resumen con
   ejemplos y guarda una copia previa. */
async function regenerarCodigosInventario(key){
  const m = MODULES[key];
  const list = await getList(key);
  if(!list.length){ toast('Este inventario no tiene productos.', '⚠️'); return; }
  const plan0 = await _planCodigos(key);
  // Códigos de los OTROS inventarios (reservados siempre).
  const otros = new Set();
  for(const k of INVENTARIO_KEYS){
    if(k === key || !MODULES[k]) continue;
    try{ (await getList(k)).forEach(r=>{ const c = String(r.codigo||'').trim().toLowerCase(); if(c) otros.add(c); }); }catch(e){}
  }
  const calcular = (pref, ancho, ambito)=>{
    const re = new RegExp('^' + pref.replace(/[.*+?^${}()|[\]\\]/g,'\\$&') + '\\d{' + ancho + '}$', 'i');
    const cuenta = {};
    list.forEach(r=>{ const c = String(r.codigo||'').trim().toLowerCase(); if(c) cuenta[c] = (cuenta[c]||0) + 1; });
    const vistos = new Map(); // primer producto de cada código
    const cambiar = new Set();
    list.forEach(r=>{
      const c = String(r.codigo||'').trim();
      if(ambito === 'todos'){ cambiar.add(r); return; }
      if(!c){ cambiar.add(r); return; }
      const cl = c.toLowerCase();
      if(!re.test(c)){ cambiar.add(r); return; }          // otro formato
      if(otros.has(cl)){ cambiar.add(r); return; }          // ya lo usa otro inventario
      if(vistos.has(cl)){                                    // repetido en este inventario
        if(!_nombresSeParecen(vistos.get(cl).nombre, r.nombre)) cambiar.add(r); // si es el mismo producto: duplicado real, no se toca
      } else vistos.set(cl, r);
    });
    // Códigos que se quedan = reservados.
    const reservados = new Set(otros);
    list.forEach(r=>{ if(!cambiar.has(r)){ const c = String(r.codigo||'').trim().toLowerCase(); if(c) reservados.add(c); } });
    let max = 0;
    reservados.forEach(c=>{ const mm = c.match(/^(.*?)(\d+)$/); if(mm && mm[1] === pref.toLowerCase()) max = Math.max(max, parseInt(mm[2],10)); });
    const cambios = [];
    let n = max;
    list.forEach(r=>{
      if(!cambiar.has(r)) return;
      let cod; do{ n++; cod = pref + String(n).padStart(ancho,'0'); }while(reservados.has(cod.toLowerCase()));
      reservados.add(cod.toLowerCase());
      cambios.push({ rec:r, viejo:String(r.codigo||'').trim(), nuevo:cod });
    });
    return cambios;
  };
  const pr = askYesNo(
    '🔄 Regenerar códigos — ' + esc(m.label),
    `Se vuelve a dar código a los productos de <b>${esc(m.label)}</b> con el formato que elijas. Nunca se repite un código de ningún inventario.
     <div style="display:grid;grid-template-columns:1fr 1fr;gap:10px;margin:12px 0;">
       <label style="font-size:12.5px;">Prefijo<input id="rg-pref" type="text" value="${esc(plan0.prefijo)}" style="width:100%;"></label>
       <label style="font-size:12.5px;">Cifras<input id="rg-dig" type="number" min="1" max="8" value="${plan0.ancho}" style="width:100%;"></label>
     </div>
     <label style="display:block;font-size:12.5px;margin-bottom:8px;">A quién<select id="rg-ambito" style="width:100%;">
       <option value="necesitan">Solo los que lo necesitan: sin código, repetidos con otro producto, o con otro formato</option>
       <option value="todos">TODOS los productos (renumera todo el inventario)</option></select></label>
     <div id="rg-prev" style="font-size:12.5px;padding:8px 10px;background:#F1F5F9;border-radius:8px;margin:6px 0;"></div>
     <span style="font-size:12px;">Antes de cambiar nada se guarda una copia. Ojo: si usas los códigos fuera de la app (Wingest, Dolibar, etiquetas), renumerar <b>todos</b> los cambia también allí.</span>`,
    'Aplicar', 'Cancelar'
  );
  const q = id=> document.getElementById(id);
  let cambios = [];
  const refrescar = ()=>{
    const pref = q('rg-pref').value.trim(), ancho = Math.max(1, Math.min(8, parseInt(q('rg-dig').value,10)||1));
    if(!pref){ q('rg-prev').textContent = 'Escribe un prefijo.'; cambios = []; return; }
    cambios = calcular(pref, ancho, q('rg-ambito').value);
    q('rg-prev').innerHTML = cambios.length
      ? `Se cambiarán <b>${cambios.length}</b> de ${list.length} códigos. Ejemplos:<br>` + cambios.slice(0,5).map(c=> `<span style="color:#B45309;">${esc(c.viejo||'(vacío)')}</span> → <b style="color:#059669;">${esc(c.nuevo)}</b> · ${esc((c.rec.nombre||'—').slice(0,40))}`).join('<br>')
      : 'No hay ningún código que cambiar con este formato.';
  };
  ['rg-pref','rg-dig'].forEach(id=> q(id).addEventListener('input', refrescar));
  q('rg-ambito').addEventListener('change', refrescar);
  refrescar();
  const ok = await pr;
  if(!ok || !cambios.length) return;
  const seg = await guardarCopiaPrevia('regenerar-codigos', [key]);
  if(!seg.ok){ toast('⚠️ No se ha cambiado nada. ' + seg.error, '⚠️', 9000); return; }
  cambios.forEach(c=>{ c.rec.codigo = c.nuevo; });
  if(await saveList(key, list)){
    toast(`✓ ${cambios.length} código${cambios.length===1?'':'s'} regenerado${cambios.length===1?'':'s'}` + (seg.carpeta ? ` · copia previa: ${seg.carpeta}` : ''), '✓', 7000);
    if(currentPage === key) refreshModuleTable(key);
  } else toast('⚠️ No se pudo guardar.', '⚠️');
}

/* ===== Cambiar la ubicación de varios productos a la vez =====
   Se eligen los productos (por la ubicación actual y/o por un texto: nombre, código,
   categoría…), se ve la lista con casillas, y se les pone la ubicación nueva (entera,
   o solo cambiando un trozo del texto). Antes de tocar nada se guarda una copia. */
async function cambiarUbicacionMasiva(key){
  const m = MODULES[key];
  const list = await getList(key);
  if(!list.length){ toast('Este inventario no tiene productos.', '⚠️'); return; }
  const norm = t=> String(t||'').toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g,'').replace(/\s+/g,' ').trim();
  const conteo = new Map(); // ubicación normalizada → {txt, n}
  list.forEach(r=>{ const u = String(r.ubicacion||'').trim(); const k = norm(u); if(!conteo.has(k)) conteo.set(k, {txt:u, n:0}); conteo.get(k).n++; });
  const ubics = Array.from(conteo.entries()).sort((a,b)=> (a[1].txt||'~').localeCompare(b[1].txt||'~', 'es', {numeric:true}));
  const opts = `<option value="__todas__">Cualquiera</option>` + ubics.map(([k,v])=> `<option value="${esc(k)}">${esc(v.txt || '(sin ubicación)')} — ${v.n}</option>`).join('');
  const campos = (m.search && m.search.length) ? m.search : ['nombre','codigo','categoria','ubicacion'];
  const textoDe = r=> norm(campos.map(c=> r[c]).join(' '));
  const busquedaInicial = (typeof moduleSearch !== 'undefined' && moduleSearch[key]) ? moduleSearch[key] : '';
  const pr = askYesNo(
    '📍 Cambiar ubicación de varios productos — ' + esc(m.label),
    `<div style="display:grid;grid-template-columns:1fr 1fr;gap:10px;margin:8px 0;">
       <label style="font-size:12.5px;">1. Ubicación actual<select id="cu-actual" style="width:100%;">${opts}</select></label>
       <label style="font-size:12.5px;">y que contengan el texto<input id="cu-texto" type="text" value="${esc(busquedaInicial)}" placeholder="p. ej. teclado" style="width:100%;"></label>
     </div>
     <div style="display:grid;grid-template-columns:1fr;gap:8px;margin:8px 0;">
       <label style="font-size:12.5px;">2. Qué hacer<select id="cu-modo" style="width:100%;">
         <option value="todo">Poner esta ubicación nueva (sustituye la entera)</option>
         <option value="trozo">Cambiar solo un trozo del texto de la ubicación</option></select></label>
       <label style="font-size:12.5px;" id="cu-l-viejo"><span>Trozo a cambiar</span><input id="cu-viejo" type="text" placeholder="p. ej. J07" style="width:100%;"></label>
     </div>
     <label style="display:block;font-size:12.5px;margin:8px 0;"><span id="cu-l-nuevo">Ubicación nueva</span><input id="cu-nueva" type="text" list="cu-dl" placeholder="p. ej. estante J08" style="width:100%;"><datalist id="cu-dl">${ubics.filter(([k,v])=>v.txt).map(([k,v])=> `<option value="${esc(v.txt)}">`).join('')}</datalist></label>
     <div id="cu-prev" style="font-size:12.5px;padding:6px 10px;background:#F1F5F9;border-radius:8px;margin:6px 0;"></div>
     <div style="font-size:12px;margin-bottom:4px;"><a href="#" id="cu-marcar">Marcar / desmarcar todos</a></div>
     <div id="cu-lista" style="max-height:30vh;overflow-y:auto;border:1px solid var(--border,#E2E8F0);border-radius:8px;padding:4px 8px;"></div>
     <span style="font-size:12px;display:block;margin-top:6px;">Antes de cambiar nada se guarda una copia.</span>`,
    'Cambiar ubicación', 'Cancelar'
  );
  const q = id=> document.getElementById(id);
  let filas = []; // {rec, nueva}
  const nuevaUbic = (r)=>{
    const modo = q('cu-modo').value, nueva = q('cu-nueva').value.trim();
    if(modo === 'todo') return nueva;
    const viejo = q('cu-viejo').value.trim(); if(!viejo) return null;
    const re = new RegExp(viejo.replace(/[.*+?^${}()|[\]\\]/g,'\\$&'), 'gi');
    return re.test(String(r.ubicacion||'')) ? String(r.ubicacion).replace(re, nueva).replace(/\s+/g,' ').trim() : null;
  };
  const refrescar = ()=>{
    const modo = q('cu-modo').value;
    q('cu-l-viejo').style.display = modo === 'trozo' ? '' : 'none';
    q('cu-l-nuevo').textContent = modo === 'trozo' ? 'Cambiarlo por' : 'Ubicación nueva';
    const act = q('cu-actual').value, txt = norm(q('cu-texto').value);
    filas = [];
    list.forEach(r=>{
      if(act !== '__todas__' && norm(r.ubicacion) !== act) return;
      if(txt && !txt.split(' ').every(w=> textoDe(r).includes(w))) return;
      const n = nuevaUbic(r);
      if(modo === 'trozo' && n === null) return;
      filas.push({rec:r, nueva:n});
    });
    q('cu-prev').innerHTML = filas.length ? `<b>${filas.length}</b> producto${filas.length===1?'':'s'} de ${list.length} cumplen. Quita la casilla de los que no quieras cambiar.` : 'Ningún producto cumple lo que has puesto.';
    q('cu-lista').innerHTML = filas.map((f,i)=>
      `<label style="display:flex;gap:8px;align-items:flex-start;font-size:12.5px;padding:3px 0;border-bottom:1px solid #F1F5F9;"><input type="checkbox" class="cu-chk" data-i="${i}" checked style="margin-top:3px;">
        <span style="flex:1;">${esc(f.rec.nombre||'—')} <span style="color:var(--text-dim);">· ${esc(f.rec.codigo||'sin código')}</span><br>
        <span style="color:#B45309;">${esc(f.rec.ubicacion||'(vacía)')}</span> → <b style="color:#059669;">${esc(f.nueva===null?'':(f.nueva||'(vacía)'))}</b></span></label>`).join('')

  };
  ['cu-actual','cu-modo'].forEach(id=> q(id).addEventListener('change', refrescar));
  ['cu-texto','cu-viejo','cu-nueva'].forEach(id=> q(id).addEventListener('input', refrescar));
  q('cu-marcar').addEventListener('click', e=>{ e.preventDefault(); const cs = Array.from(document.querySelectorAll('.cu-chk')); const todos = cs.every(c=>c.checked); cs.forEach(c=> c.checked = !todos); });
  refrescar();
  const ok = await pr;
  if(!ok) return;
  const marcadas = new Set(Array.from(document.querySelectorAll('.cu-chk')).filter(c=>c.checked).map(c=> parseInt(c.dataset.i,10)));
  const elegidas = filas.filter((f,i)=> marcadas.has(i));
  if(!elegidas.length){ toast('No hay ningún producto marcado.', 'ℹ️'); return; }
  const cambia = elegidas.filter(f=> f.nueva !== null && String(f.rec.ubicacion||'').trim() !== f.nueva);
  if(!cambia.length){ toast('Esos productos ya tienen esa ubicación.', 'ℹ️'); return; }
  const seg = await guardarCopiaPrevia('cambiar-ubicacion', [key]);
  if(!seg.ok){ toast('⚠️ No se ha cambiado nada. ' + seg.error, '⚠️', 9000); return; }
  cambia.forEach(f=>{ f.rec.ubicacion = f.nueva; });
  if(await saveList(key, list)){
    toast(`✓ Ubicación cambiada en ${cambia.length} producto${cambia.length===1?'':'s'}` + (seg.carpeta ? ` · copia previa: ${seg.carpeta}` : ''), '✓', 7000);
    if(currentPage === key) refreshModuleTable(key);
  } else toast('⚠️ No se pudo guardar.', '⚠️');
}
/* Inventario Ext estaba mezclado: material de cliente + productos propios que
   "tiene que haber". Ahora son dos módulos: "Ext · Material de cliente" y
   "Ext · Stock Base". Esta herramienta pasa de uno a otro los productos de origen
   "Nuevo" (los que no vienen de un cliente), con vista previa y copia previa. */
async function pasarExtNuevoAStockBase(){
  const ext = await getList('inventario_ext');
  const base = await getList('inventario_ext_base');
  const mover = ext.filter(r=> !r.origen || r.origen === 'Nuevo');
  if(!mover.length){ toast('No hay productos de origen «Nuevo» en Material de cliente.', 'ℹ️'); return; }
  const filas = mover.slice(0,40).map(r=> `<div style="font-size:12.5px;padding:2px 0;">${esc(r.nombre||'—')} <span style="color:var(--text-dim);">· ${esc(r.codigo||'sin código')} · stock ${Number(r.stock)||0}</span></div>`).join('');
  const ok = await askYesNo('➡️ Pasar «Nuevo» a Ext · Stock Base',
    `Se pasarán <b>${mover.length}</b> producto${mover.length===1?'':'s'} de <b>Ext · Material de cliente</b> a <b>Ext · Stock Base</b> (los de origen «Nuevo», que no son de ningún cliente). Dejan de estar en Material de cliente. Código, stock, precio y ubicación se conservan; el stock mínimo pasa a «Cantidad que tiene que haber».
     <div style="max-height:36vh;overflow-y:auto;margin:10px 0;padding:6px 8px;background:#F1F5F9;border-radius:8px;">${filas}${mover.length>40?`<div style="color:var(--text-dim);font-size:12px;">…y ${mover.length-40} más</div>`:''}</div>Antes se guarda una copia. ¿Pasarlos?`,
    'Sí, pasarlos', 'Cancelar');
  if(!ok) return;
  const seg = await guardarCopiaPrevia('pasar-ext-a-stock-base', ['inventario_ext','inventario_ext_base']);
  if(!seg.ok){ toast('⚠️ No se ha cambiado nada. ' + seg.error, '⚠️', 9000); return; }
  const ids = new Set(base.map(r=> r.id));
  const nuevos = mover.map(r=>{
    const { cliente, origen, ...resto } = r;
    if(!resto.id || ids.has(resto.id)) resto.id = 'eb_' + Date.now().toString(36) + Math.random().toString(36).slice(2,7);
    return resto;
  });
  // Primero se guarda el destino; solo si va bien se quitan del origen (así no se pierde nada).
  if(!(await saveList('inventario_ext_base', [...base, ...nuevos]))){ toast('⚠️ No se pudo guardar en Stock Base. No se ha quitado nada de Material de cliente.', '⚠️', 9000); return; }
  const quitar = new Set(mover);
  if(!(await saveList('inventario_ext', ext.filter(r=> !quitar.has(r))))){ toast('⚠️ Están en Stock Base pero no se pudieron quitar de Material de cliente: revisa y repite.', '⚠️', 9000); return; }
  toast(`✓ ${mover.length} producto${mover.length===1?'':'s'} pasado${mover.length===1?'':'s'} a Ext · Stock Base`, '✓', 7000);
  if(currentPage === 'inventario_ext') refreshModuleTable('inventario_ext');
}
async function autocompletarCodigosFaltantes(key){
  const list = await getList(key);
  const sinCodigo = list.filter(p=> !String(p.codigo||'').trim());
  if(!sinCodigo.length){ toast('Todos los productos ya tienen un código puesto.', '⚠️'); return; }
  const plan = await _planCodigos(key);
  const ejemplos = []; const copiaPlan = await _planCodigos(key);
  for(let i=0;i<Math.min(3,sinCodigo.length);i++) ejemplos.push(copiaPlan.siguiente());
  const ok = await askYesNo(
    '🔢 Dar código a los que no tienen',
    `Hay <b>${sinCodigo.length}</b> producto${sinCodigo.length===1?'':'s'} sin código en ${esc(MODULES[key].label)}. Se les dará un código con el mismo formato que ya usa este inventario (<b>${esc(plan.prefijo)}</b> + ${plan.ancho} cifras) y que <b>no se repite en ningún inventario</b>: empezando por <b>${esc(ejemplos[0])}</b>${ejemplos.length>1?', '+esc(ejemplos.slice(1).join(', ')):''}… Los que ya tienen código no se tocan. ¿Aplicar?`,
    'Sí, aplicar', 'Cancelar'
  );
  if(!ok) return;
  const seg = await guardarCopiaPrevia('dar-codigos', [key]);
  if(!seg.ok){ toast('⚠️ No se ha cambiado nada. ' + seg.error, '⚠️', 9000); return; }
  sinCodigo.forEach(p=>{ p.codigo = plan.siguiente(); });
  const guardadoOk = await saveList(key, list);
  if(guardadoOk){
    toast(`✓ Código puesto a ${sinCodigo.length} producto${sinCodigo.length===1?'':'s'}`);
    if(currentPage === key) await refreshModuleTable(key);
  }
}
async function autocompletarCategoriaDesdeNombre(key){
  const list = await getList(key);
  // Cuenta en cuántas filas del Nombre (de TODO el inventario) aparece una
  // palabra dada, como palabra suelta (no como parte de otra palabra).
  const conteoPalabraCache = {};
  function contarFilasConPalabra(palabraMin){
    if(palabraMin in conteoPalabraCache) return conteoPalabraCache[palabraMin];
    const escapada = palabraMin.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    const re = new RegExp('(^|[^a-záéíóúñ0-9])' + escapada + '($|[^a-záéíóúñ0-9])', 'i');
    const n = list.filter(it=> re.test(String(it.nombre||''))).length;
    conteoPalabraCache[palabraMin] = n;
    return n;
  }

  // Paso 1: vaciar categorías que ahora mismo usan menos del umbral
  // configurado en todo el inventario.
  const conteoCategoriaActual = {};
  list.forEach(it=>{
    const cat = String(it.categoria||'').trim();
    if(!cat) return;
    conteoCategoriaActual[cat] = (conteoCategoriaActual[cat]||0) + 1;
  });
  let vaciados = 0;
  list.forEach(it=>{
    const cat = String(it.categoria||'').trim();
    if(!cat) return;
    if(conteoCategoriaActual[cat] < _umbralAutocat()){
      it.categoria = '';
      vaciados++;
    }
  });

  // Paso 2: rellenar con la primera palabra del Nombre todo lo que se haya
  // quedado sin categoría (lo recién vaciado + lo que ya estaba vacío),
  // solo si esa palabra es lo bastante común.
  let actualizados = 0;
  let descartadosPorPocos = 0;
  list.filter(it=> !String(it.categoria||'').trim()).forEach(it=>{
    const primeraPalabra = String(it.nombre||'').trim().split(/[\s\/]+/)[0] || '';
    if(!primeraPalabra) return;
    const clave = primeraPalabra.toLowerCase();
    if(contarFilasConPalabra(clave) < _umbralAutocat()){ descartadosPorPocos++; return; }
    it.categoria = primeraPalabra.charAt(0).toUpperCase() + primeraPalabra.slice(1).toLowerCase();
    actualizados++;
  });

  if(!vaciados && !actualizados){
    toast(`No hay ninguna categoría de menos de ${_umbralAutocat()} artículos que limpiar, ni ninguna palabra que aparezca en el Nombre de ${_umbralAutocat()} productos o más para rellenar.`, '⚠️');
    return;
  }
  const partes = [];
  if(vaciados) partes.push(`se vaciarán ${vaciados} categoría${vaciados===1?'':'s'} que ahora mismo usan menos de ${_umbralAutocat()} artículo${_umbralAutocat()===1?'':'s'}`);
  if(actualizados) partes.push(`se rellenará la categoría de ${actualizados} producto${actualizados===1?'':'s'} usando la primera palabra de su Nombre (solo cuando esa palabra aparece en ${_umbralAutocat()} nombres o más de todo el inventario)`);
  const quedanSinCategoria = descartadosPorPocos;
  const avisoQuedan = quedanSinCategoria ? ` ${quedanSinCategoria} producto${quedanSinCategoria===1?'':'s'} se quedará${quedanSinCategoria===1?'':'n'} sin categoría, por no tener una palabra lo bastante repetida.` : '';
  const ok = await askYesNo(
    '🏷️ Autocompletar categoría',
    `${partes.join('; ')}.${avisoQuedan} ¿Aplicar?`,
    'Sí, aplicar', 'Cancelar'
  );
  if(!ok) return;
  const savedOk = await saveList(key, list);
  if(savedOk){
    toast(`✓ Categorías actualizadas (${vaciados} vaciada${vaciados===1?'':'s'}, ${actualizados} rellenada${actualizados===1?'':'s'})`);
    // Se recarga la página entera del módulo (no solo la tabla), porque el
    // desplegable de filtro de categorías se construye una sola vez al
    // entrar y, si aparecen categorías nuevas de golpe, se quedaba sin
    // esas opciones hasta que se recargara del todo.
    if(currentPage === key) await renderModulePage(key);
  }
}
async function vincularProductosExistentes(key){
  const m = MODULES[key];
  const list = await getList(key);
  const sinEnlazar = list.filter(it => !it.productoId);
  if(!sinEnlazar.length){ toast('No hay ninguna línea sin producto enlazado.'); return; }

  // Busca en los dos inventarios (ADTI primero, luego ISP), para no dejar
  // fuera nada que solo exista en el catálogo de ISP.
  const invLookupPorTipo = {};
  for(const invKey of INVENTARIO_KEYS){
    const invList = await getList(invKey);
    const lookup = {};
    invList.forEach(p=>{ if(p.nombre) lookup[_normNombreProducto(p.nombre)] = {id:p.id, codigo:p.codigo||''}; });
    invLookupPorTipo[invKey] = lookup;
  }

  let enlazadas = 0;
  const noEncontrados = [];
  sinEnlazar.forEach(it=>{
    const nombreBusqueda = key === 'almacen' ? (it.contenido || it.ubicacion) : it.nombre;
    let encontrado = false;
    for(const invKey of INVENTARIO_KEYS){
      const prod = _buscarProductoPorNombre(nombreBusqueda, invLookupPorTipo[invKey]);
      if(prod){
        it.productoId = prod.id;
        it.inventarioTipo = _tipoFromInventarioKey(invKey);
        if(key === 'almacen' && !it.ubicacion && prod.codigo) it.ubicacion = prod.codigo;
        enlazadas++;
        encontrado = true;
        break;
      }
    }
    if(!encontrado) noEncontrados.push(nombreBusqueda || '(sin nombre)');
  });

  if(enlazadas) await saveList(key, list);
  toast(enlazadas
    ? `${enlazadas} de ${sinEnlazar.length} líneas enlazadas con su producto.`
    : `No se encontró ningún producto coincidente para las ${sinEnlazar.length} líneas sin enlazar.`);
  if(currentPage === key) refreshModuleTable(key);
  if(noEncontrados.length) mostrarProductosNoEncontrados(key, noEncontrados);
}
/* Muestra la lista de nombres para los que "Vincular productos" no
   encontró ningún producto coincidente en Inventario — para decidir de un
   vistazo si merece la pena darlos de alta. Se pueden quitar los
   repetidos y exportar a Excel. */
function mostrarProductosNoEncontrados(key, nombres){
  const unicos = [...new Set(nombres.map(n=>n.trim()).filter(Boolean))].sort((a,b)=>a.localeCompare(b,'es'));
  const box = document.getElementById('modal-box-2');
  box.innerHTML = `
    <button class="modal-x-close" id="noenc-close">✕</button>
    <h2>🔍 No encontrados en Inventario</h2>
    <p style="color:var(--text-dim);font-size:13px;margin:-6px 0 14px;">
      ${unicos.length} producto${unicos.length===1?'':'s'} distinto${unicos.length===1?'':'s'} sin coincidencia en Inventario ADTI ni ISP.
      Puede que haga falta darlos de alta ahí, o que solo cambie el nombre.
    </p>
    <div class="tasks-panel" style="max-height:45vh;overflow-y:auto;box-shadow:none;border:1px solid var(--border);padding:4px;">
      ${unicos.map(n=>`<div class="task-row"><span class="task-desc">${esc(n)}</span></div>`).join('')}
    </div>
    <div class="modal-actions" style="margin-top:14px;">
      <button class="btn btn-ghost" id="noenc-export">📗 Exportar a Excel</button>
      <button class="btn btn-primary" id="noenc-ok">Entendido</button>
    </div>
  `;
  document.getElementById('modal-overlay-2').classList.add('active');
  box.scrollTop = 0;
  document.getElementById('noenc-close').addEventListener('click', ()=> closeModal('modal-overlay-2'));
  document.getElementById('noenc-ok').addEventListener('click', ()=> closeModal('modal-overlay-2'));
  document.getElementById('noenc-export').addEventListener('click', ()=>{
    if(typeof XLSX === 'undefined'){ toast('No se pudo cargar el generador de Excel (revisa tu conexión a internet)', '⚠️'); return; }
    const wb = XLSX.utils.book_new();
    const ws = XLSX.utils.aoa_to_sheet([['Producto sin coincidencia en Inventario'], ...unicos.map(n=>[n])]);
    XLSX.utils.book_append_sheet(wb, ws, 'Sin encontrar');
    XLSX.writeFile(wb, `${key}_sin_producto_en_inventario.xlsx`);
    toast('Excel exportado');
  });
}
/* Convierte una fecha en formato DD/MM/AAAA o DD-MM-AAAA (típico de los
   programas de escritorio antiguos) al formato AAAA-MM-DD que necesita el
   campo de fecha de esta app. Si ya viene en ese formato, o no se
   reconoce, se deja tal cual (mejor eso que perder el dato). */
function _normalizarFechaLegacy(s){
  if(!s) return '';
  const str = String(s).trim();
  if(/^\d{4}-\d{2}-\d{2}/.test(str)) return str.slice(0,10);
  const m = /^(\d{1,2})[\/\-.](\d{1,2})[\/\-.](\d{4})/.exec(str);
  if(m){
    const [, d, mo, y] = m;
    return `${y}-${mo.padStart(2,'0')}-${d.padStart(2,'0')}`;
  }
  return str;
}
function _mapLegacySalidaRecord(r, invLookup){
  // Formato de almacen.pyw ("salidas"): persona, cliente, ubicacion, material, estado…
  if(r.material !== undefined){
    const tipoMap = { 'Prestado':'Prestado', 'Devuelto':'Devuelto', 'Se queda cliente':'Salida' };
    const notasParts = [];
    if(r.fecha_devolucion) notasParts.push('Devuelto: ' + r.fecha_devolucion);
    if(r.serials_out) notasParts.push('Serie: ' + r.serials_out);
    if(r.macs_out) notasParts.push('MAC: ' + r.macs_out);
    if(r.nota) notasParts.push(r.nota);
    const prod = _buscarProductoPorNombre(r.material, invLookup);
    // El "Código/referencia" solo lleva un código REAL de Inventario si se
    // encontró el producto. Si no hay coincidencia, se deja en blanco en
    // vez de poner ahí el nombre del material (que confunde, parece un
    // código pero no lo es) — el nombre completo ya queda en "Contenido".
    return {
      productoId: prod ? prod.id : '',
      ubicacion: (prod && prod.codigo) || '',
      zona: '', destino: r.cliente || '', responsable: r.persona || '',
      estante: r.ubicacion || '',
      contenido: r.material || '',
      tipo: tipoMap[r.estado] || 'Salida',
      cantidad: Number(r.cantidad)||0,
      // Antes esto se guardaba solo como texto dentro de "notas" (nunca
      // llegaba al campo Fecha de verdad, por eso no salía en su columna).
      fecha: _normalizarFechaLegacy(r.fecha_entrega),
      notas: notasParts.join(' | ')
    };
  }
  // Formato de transportista.pyw ("envios"): referencia, descripcion…
  if(r.referencia !== undefined){
    const notasParts = [];
    if(r.numero_albaran) notasParts.push('Albarán: ' + r.numero_albaran);
    if(r.incidencia) notasParts.push('Incidencia: ' + r.incidencia);
    if(r.nota) notasParts.push(r.nota);
    const prod = _buscarProductoPorNombre(r.descripcion, invLookup);
    return {
      productoId: prod ? prod.id : '',
      ubicacion: r.inv_codigo || (prod && prod.codigo) || '',
      zona: r.origen || '', destino: r.destino || '', responsable: r.transportista || '',
      estante: '',
      contenido: r.descripcion || '',
      tipo: 'Salida',
      cantidad: Number(r.cantidad)||0,
      // Igual que arriba: antes se perdía dentro de "notas" como texto.
      fecha: _normalizarFechaLegacy(r.fecha),
      notas: notasParts.join(' | ')
    };
  }
  return r;
}
/* Convierte una línea de "Transportista" en modo Entrada al formato del
   módulo "Almacén Entradas" de esta app. */
function _mapLegacyEntradaRecord(r, invLookup){
  if(r.referencia === undefined) return r;
  const zonasValidas = ['SEUR','MRW','Correos Express','DHL','GLS','TNT','UPS','FedEx','Nacex','Transporte propio','Otro'];
  const zona = zonasValidas.includes(r.transportista) ? r.transportista : 'Otro';
  const notasParts = [];
  if(r.transportista && zona==='Otro' && r.transportista!=='Otro') notasParts.push('Transportista: ' + r.transportista);
  if(r.numero_albaran) notasParts.push('Albarán: ' + r.numero_albaran);
  if(r.origen) notasParts.push('Origen: ' + r.origen);
  if(r.incidencia) notasParts.push('Incidencia: ' + r.incidencia);
  if(r.nota) notasParts.push(r.nota);
  const prod = _buscarProductoPorNombre(r.descripcion, invLookup);
  return {
    productoId: prod ? prod.id : '',
    nombre: r.descripcion || r.referencia || '',
    empresa: r.destino || '',
    telefono: '', email: '',
    vehiculo: r.estado === 'Incidencia' ? 'Parcial' : 'Recibido',
    zona: zona,
    cantidad: Number(r.cantidad)||0,
    // Antes esto se guardaba solo como texto dentro de "notas" (nunca
    // llegaba al campo Fecha de verdad, por eso no salía en su columna).
    fecha: _normalizarFechaLegacy(r.fecha),
    notas: notasParts.join(' | ')
  };
}

/* Convierte un registro de Inventario que venga con los nombres de campo del
   programa de escritorio antiguo (producto, cantidad, precio_unitario,
   marca...) al formato de esta app — igual que la migración inicial, para
   que al reimportar desde ahí no se pierda ni se malinterprete nada. */
function _mapLegacyInventarioRecord(r){
  const esFormatoAntiguo = (r.producto !== undefined || r.precio_unitario !== undefined || r.cantidad !== undefined)
    && r.nombre === undefined && r.stock === undefined;
  if(!esFormatoAntiguo) return r;
  const notasParts = [];
  if(r.modelo) notasParts.push('Modelo: ' + r.modelo);
  if(r.descripcion && r.descripcion !== r.producto) notasParts.push('Desc: ' + r.descripcion);
  if(r.mac) notasParts.push('MAC: ' + r.mac);
  if(r.serial) notasParts.push('Serie: ' + r.serial);
  if(r.anotaciones) notasParts.push(r.anotaciones);
  if(Array.isArray(r.caracteristicas) && r.caracteristicas.length){
    const t = r.caracteristicas.map(c=>`${c.k||''}: ${c.v||''}`).filter(x=>x.trim()!==':').join('; ');
    if(t) notasParts.push('Características: ' + t);
  }
  const distLimpia = String(r.distancia||'').trim();
  const distFinal = /^[-.\s]*$/.test(distLimpia) ? '' : distLimpia;
  const imgRaw = r.imagen || '';
  // Las rutas de archivo locales (C:\... o C:/...) no sirven en la web.
  const imagenFinal = (imgRaw.indexOf('\\')!==-1 || /^[A-Za-z]:\//.test(imgRaw)) ? '' : imgRaw;
  const ubicRaw = String(r.ubicacion||'').trim();
  return {
    codigo: r.codigo || '',
    nombre: r.producto || '',
    categoria: '',
    stock: Number(r.cantidad)||0,
    precio: Number(r.precio_unitario)||0,
    proveedor: r.marca || '',
    ubicacion: ubicRaw.toUpperCase()==='SIN UBICACION' ? '' : ubicRaw,
    distancia: distFinal,
    notas: notasParts.join(' | '),
    imagen: imagenFinal
  };
}

/* Convierte una tarea que venga con campos de otra app (categoria,
   observaciones) que este módulo no tiene sitio propio para guardar — para
   no perder esa información, se añade dentro de la propia descripción. */
function _mapLegacyTareaRecord(r){
  if(r.descripcion === undefined) return r;
  if(r.observaciones === undefined && r.categoria === undefined) return r;
  let desc = r.descripcion || '';
  if(r.categoria && !/^sin categor/i.test(r.categoria)) desc = `[${r.categoria}] ${desc}`;
  if(r.observaciones) desc = `${desc} — ${r.observaciones}`;
  const { categoria, observaciones, ...rest } = r;
  return { ...rest, descripcion: desc };
}

async function normalizeRecords(arr, freshIds, key){
  let invLookup = null;
  if(key === 'almacen' || key === 'transportista'){
    // Se usa para enlazar el producto real de Inventario (columna
    // "Productos") y rellenar el "Código producto", a partir del nombre
    // del material — buscándolo en tu Inventario ya cargado.
    const invList = await getList('inventario');
    invLookup = {};
    invList.forEach(p=>{ if(p.nombre) invLookup[_normNombreProducto(p.nombre)] = {id:p.id, codigo:p.codigo||''}; });
  }
  return arr.filter(r=>r && typeof r==='object').map(r=>{
    let rec = {...r};
    if(key === 'inventario') rec = _mapLegacyInventarioRecord(rec);
    if(key === 'tareas') rec = _mapLegacyTareaRecord(rec);
    if(key === 'almacen') rec = _mapLegacySalidaRecord(rec, invLookup);
    if(key === 'transportista') rec = _mapLegacyEntradaRecord(rec, invLookup);
    if(freshIds || !rec.id) rec.id = uid();
    return rec;
  });
}

/* Calcula una "firma" de un registro de Almacén Salida/Entradas, ignorando
   el id (que siempre es distinto) y campos irrelevantes para saber si es
   "el mismo movimiento" — se usa para no duplicar salidas/entradas muy
   antiguas al volver a importar un JSON que ya se había cargado antes, o
   al usar "Eliminar duplicados".
   Se identifica el PRODUCTO por su enlace de Inventario si lo tiene, y si
   no, por el nombre/contenido normalizado — nunca por "ubicacion" (código)
   ni por "fecha", porque son los dos campos que más varían entre copias
   del mismo movimiento (una puede tener código real y otra el texto largo
   de repuesto; una puede tener fecha y otra no). */
function _firmaMovimientoAlmacen(rec, key){
  if(key === 'almacen'){
    const productoClave = rec.productoId ? ('id:'+rec.productoId) : ('txt:'+_normNombreProducto(rec.contenido||''));
    return [
      productoClave,
      String(rec.cantidad ?? '').trim(),
      String(rec.destino ?? '').trim().toLowerCase(),
      String(rec.responsable ?? '').trim().toLowerCase(),
      String(rec.zona ?? '').trim().toLowerCase(),
      String(rec.tipo ?? '').trim().toLowerCase(), // Movimiento (Salida/Prestado/Devuelto)
    ].join('¦');
  }
  const productoClave = rec.productoId ? ('id:'+rec.productoId) : ('txt:'+_normNombreProducto(rec.nombre||''));
  return [
    productoClave,
    String(rec.cantidad ?? '').trim(),
    String(rec.zona ?? '').trim().toLowerCase(),
    String(rec.empresa ?? '').trim().toLowerCase(),
    String(rec.vehiculo ?? '').trim().toLowerCase(), // Estado de recepción, equivalente a "movimiento" aquí
  ].join('¦');
}
/* Además de la firma (producto, cantidad, destino/responsable, tipo de
   movimiento), la fecha también cuenta — pero solo bloquea la coincidencia
   si LOS DOS registros tienen fecha puesta y son distintas. Si a uno de
   los dos le falta la fecha, no se usa para descartar (para no perder
   duplicados reales solo porque a uno se le olvidó poner la fecha). */
function _fechasCompatiblesComoDuplicado(a, b){
  const fa = String(a.fecha||'').trim(), fb = String(b.fecha||'').trim();
  if(!fa || !fb) return true;
  return fa === fb;
}
function _sonMovimientosDuplicados(a, b, key){
  return _firmaMovimientoAlmacen(a, key) === _firmaMovimientoAlmacen(b, key)
    && _fechasCompatiblesComoDuplicado(a, b);
}
/* Huellas de campos que solo tienen sentido en cada módulo (para avisar si
   el JSON que se va a importar parece ser en realidad de OTRO módulo — el
   caso típico es un export de Almacén Salida/Entradas importado sin
   querer en Inventario, que la app antes aceptaba sin avisar). Solo se usa
   como aviso, nunca bloquea la importación por si el archivo es legítimo
   y simplemente coincide por casualidad. */
const _MODULE_FIELD_FINGERPRINTS = {
  almacen: ['destino','responsable','tipo','productoId','contenido'],
  transportista: ['transportista','numero_albaran','origen','incidencia'],
  inventario: ['nombre','codigo','precio','proveedor'],
  inventario_isp: ['nombre','codigo','precio','proveedor'],
  inventario_anxanet: ['nombre','codigo','precio','proveedor'],
  inventario_ext: ['nombre','codigo','cliente','origen'],
  inventario_ext_base: ['nombre','codigo','stockMin','proveedor'],
  vehiculos: ['matricula','conductor','itv','seguro'],
  ciclovida: ['horizonte','estadoLifecycle','fabricante','accionRecomendada'],
};
function _detectarModuloProbable(sample){
  let mejor = null, mejorPuntos = 0;
  for(const [k, campos] of Object.entries(_MODULE_FIELD_FINGERPRINTS)){
    const puntos = campos.filter(c=> sample.some(r=> r && typeof r==='object' && r[c] !== undefined)).length;
    if(puntos > mejorPuntos){ mejorPuntos = puntos; mejor = k; }
  }
  return mejorPuntos >= 2 ? mejor : null; // al menos 2 campos coincidentes para no avisar con falsos positivos
}
async function handleModuleImportData(key, data){
  const m = MODULES[key];
  const arr = extractArray(data, key);
  if(!arr){
    toast(`El JSON debe contener una lista de ${m.label.toLowerCase()}`, '⚠️');
    return;
  }
  // Aviso si el contenido del archivo tiene más pinta de ser de otro
  // módulo distinto al que se está importando (p.ej. un export de Almacén
  // Salida con "destino"/"responsable"/"tipo" importado por error en
  // Inventario) — se deja continuar si el usuario confirma, por si el
  // archivo es legítimo.
  const moduloProbable = _detectarModuloProbable(arr.slice(0, 20));
  if(moduloProbable && moduloProbable !== key){
    const mProbable = MODULES[moduloProbable];
    const seguir = await askYesNo(
      '⚠️ Este archivo no parece de este módulo',
      `Vas a importar en <b>${m.label}</b>, pero el contenido del archivo tiene pinta de ser de <b>${mProbable ? mProbable.label : moduloProbable}</b> (trae campos típicos de ahí, no de ${m.label}). Si sigues, es probable que se creen registros vacíos o mal rellenados aquí. ¿Quieres continuar igualmente?`,
      'Sí, continuar aquí', 'Cancelar'
    );
    if(!seguir) return;
  }
  const existing = await getList(key);
  const avisoDedup = (key === 'almacen' || key === 'transportista')
    ? `<p style="color:var(--text-faint);font-size:12px;margin:-8px 0 12px;">ℹ️ Los que ya existan (mismo producto, fecha y cantidad) no se repetirán al añadir.</p>` : '';
  const box = document.getElementById('modal-box');
  box.innerHTML = `
    <h2>⬆️ Importar ${m.label}</h2>
    <div class="import-summary">Se encontraron <b style="color:var(--text)">${arr.length}</b> registros en el archivo.
    Actualmente hay <b style="color:var(--text)">${existing.length}</b> en ${m.label}.</div>
    ${avisoDedup}
    <p style="color:var(--text-dim);font-size:13px;">¿Cómo quieres cargarlos?</p>
    <div class="modal-actions" style="justify-content:flex-start;flex-direction:column;align-items:stretch;gap:8px;">
      <button class="btn btn-primary" id="imp-append" style="width:100%;">➕ Añadir a los ${existing.length} existentes</button>
      <button class="btn btn-danger" id="imp-replace" style="width:100%;">♻️ Reemplazar todo (borra los ${existing.length} actuales)</button>
      <button class="btn btn-ghost" id="imp-cancel" style="width:100%;">Cancelar</button>
    </div>
  `;
  document.getElementById('modal-overlay').classList.add('active');
  box.scrollTop = 0; // empezar siempre arriba (tras hacerse visible), sin heredar el scroll de la ventana anterior
  document.getElementById('imp-cancel').addEventListener('click', ()=> closeModal());
  document.getElementById('imp-append').addEventListener('click', async ()=>{
    const nuevos = await normalizeRecords(arr, true, key);
    let aAñadir = nuevos;
    let duplicados = 0;
    if(key === 'almacen' || key === 'transportista'){
      // Evita duplicar salidas/entradas muy antiguas al volver a importar
      // un JSON que ya se había cargado antes — mismo criterio que el
      // botón "Eliminar duplicados": producto + movimiento + fecha (con
      // comodín si a alguno le falta la fecha).
      const yaVistos = [...existing];
      aAñadir = nuevos.filter(r=>{
        const esDuplicado = yaVistos.some(otro=> _sonMovimientosDuplicados(r, otro, key));
        if(esDuplicado){ duplicados++; return false; }
        yaVistos.push(r); // por si el propio archivo trae el mismo repetido varias veces
        return true;
      });
    }
    const merged = existing.concat(aAñadir);
    const guardadoOk = await saveList(key, merged);
    closeModal();
    if(!guardadoOk){
      toast(`⚠️ No se pudo guardar — revisa el aviso de error de arriba. Los registros NO se han añadido.`, '⚠️', 8000);
      return;
    }
    toast(duplicados
      ? `${aAñadir.length} registros añadidos a ${m.label} (${duplicados} ya existían y no se han repetido)`
      : `${aAñadir.length} registros añadidos a ${m.label}`);
    if(currentPage===key) renderModulePage(key); else navigateTo('dashboard');
  });
  document.getElementById('imp-replace').addEventListener('click', async ()=>{
    const guardadoOk = await saveList(key, await normalizeRecords(arr, false, key));
    closeModal();
    if(!guardadoOk){
      toast(`⚠️ No se pudo guardar — revisa el aviso de error de arriba. ${m.label} NO se ha reemplazado (se ha quedado como estaba).`, '⚠️', 8000);
      return;
    }
    toast(`${m.label} reemplazado con ${arr.length} registros`);
    if(currentPage===key) renderModulePage(key); else navigateTo('dashboard');
  });
}

function handleGlobalImportData(data){
  if(!data || typeof data !== 'object' || Array.isArray(data)){
    toast('El JSON debe ser un objeto con una clave por módulo', '⚠️');
    return;
  }
  const found = Object.keys(MODULES).filter(key => Array.isArray(data[key]));
  if(!found.length){
    toast('No se encontraron módulos reconocibles en el archivo', '⚠️');
    return;
  }
  const rows = found.map(key=>{
    const m = MODULES[key];
    return `<label>
      <input type="checkbox" checked data-modkey="${key}">
      <span>${m.icon} ${m.label} — <span style="color:var(--text-faint)">${data[key].length} registros</span></span>
    </label>`;
  }).join('');
  const box = document.getElementById('modal-box');
  box.innerHTML = `
    <h2>⬆️ Importar copia de seguridad</h2>
    <p style="color:var(--text-dim);font-size:13px;">Se detectaron ${found.length} módulos en el archivo. Marca los que quieras cargar (esto <b>reemplazará</b> los datos actuales de cada módulo seleccionado).</p>
    <div class="import-modal-list">${rows}</div>
    <div class="modal-actions">
      <button class="btn btn-ghost" id="imp-all-cancel">Cancelar</button>
      <button class="btn btn-primary" id="imp-all-confirm">Importar seleccionados</button>
    </div>
  `;
  document.getElementById('modal-overlay').classList.add('active');
  box.scrollTop = 0; // empezar siempre arriba (tras hacerse visible), sin heredar el scroll de la ventana anterior
  document.getElementById('imp-all-cancel').addEventListener('click', ()=> closeModal());
  document.getElementById('imp-all-confirm').addEventListener('click', async ()=>{
    let count = 0;
    const checked = Array.from(box.querySelectorAll('[data-modkey]')).filter(cb=>cb.checked);
    for(const cb of checked){
      const key = cb.dataset.modkey;
      await saveList(key, await normalizeRecords(data[key], false, key));
      count++;
    }
    closeModal();
    toast(`${count} módulo(s) importado(s) correctamente`);
    navigateTo('dashboard');
  });
}

