/* 15-lista-reposicion.js — Lista de Reposición (cantidades editables + Excel/PDF por proveedor)
   (parte de la suite; se carga en orden junto al resto de js/*.js) */
/* ============================================================
   LISTA DE REPOSICIÓN — cantidades editables + Excel/PDF por proveedor
   ============================================================ */
function _reorderSuggestedQty(stock){
  const s = Number(stock)||0;
  return Math.max(5 - s, 1); // sugerencia: llevar el stock hasta 5 unidades, pidiendo al menos 1
}
function _reorderGroupByProveedor(items){
  const groups = {};
  items.forEach(it=>{
    const prov = String(it.proveedor||'').trim() || 'Sin proveedor';
    (groups[prov] = groups[prov] || []).push(it);
  });
  return Object.keys(groups).sort((a,b)=>a.localeCompare(b,'es')).map(prov=>({prov, items:groups[prov]}));
}
const REORDER_COLS = [['codigo','Código'],['nombre','Producto'],['categoria','Categoría'],['stock','Stock actual'],['cantidad_pedir','Cantidad a pedir'],['precio','Precio ud. (€)'],['subtotal','Subtotal (€)']];

async function openReorderModal(){
  const list = await getList('inventario');
  const items = list.filter(it => (Number(it.stock)||0) < 5);
  const box = document.getElementById('modal-box-2');
  if(!items.length){
    box.innerHTML = `
      <button class="modal-x-close" id="reorder-close">✕</button>
      <h2>🛒 Lista de reposición</h2>
      <div class="empty-note">Todo el inventario tiene stock suficiente, no hace falta reponer nada. ✅</div>
    `;
    document.getElementById('modal-overlay-2').classList.add('active');
    document.getElementById('reorder-close').addEventListener('click', ()=> closeModal('modal-overlay-2'));
    return;
  }

  const rowsHtml = items.map((it,idx)=>{
    const qty = _reorderSuggestedQty(it.stock);
    const price = Number(it.precio)||0;
    return `<tr data-reorder-row="${idx}" data-precio="${price}">
      <td style="padding:8px 10px;font-size:13px;">${esc(it.nombre||it.codigo||'—')}${it.categoria?` <span class="cat-tag" style="${catTagStyle(it.categoria)}">${esc(it.categoria)}</span>`:''}</td>
      <td style="padding:8px 10px;font-size:13px;color:var(--text-dim);">${esc(it.proveedor||'—')}</td>
      <td class="mono" style="padding:8px 10px;font-size:13px;">${Number(it.stock)||0}</td>
      <td style="padding:8px 10px;"><input type="number" min="0" step="1" data-reorder-qty="${idx}" value="${qty}" style="width:64px;padding:5px 7px;border-radius:6px;border:1px solid var(--border);background:var(--card-bg-2);color:var(--text);font-family:'IBM Plex Mono',monospace;font-size:13px;"></td>
      <td class="mono" style="padding:8px 10px;font-size:13px;color:var(--text-dim);">€ ${price.toFixed(2)}</td>
      <td class="mono" data-reorder-subtotal="${idx}" style="padding:8px 10px;font-size:13px;">€ ${(price*qty).toFixed(2)}</td>
    </tr>`;
  }).join('');

  box.innerHTML = `
    <button class="modal-x-close" id="reorder-close">✕</button>
    <h2>🛒 Lista de reposición</h2>
    <p style="color:var(--text-dim);font-size:12.5px;margin:-10px 0 14px;">Cantidades sugeridas para llevar el stock a 5 unidades — ajústalas antes de exportar.</p>
    <div style="max-height:44vh;overflow-y:auto;border:1px solid var(--border);border-radius:10px;">
      <table style="width:100%;border-collapse:collapse;">
        <thead><tr>
          <th style="text-align:left;font-size:10.5px;text-transform:uppercase;letter-spacing:.06em;color:var(--text-faint);padding:9px 10px;background:var(--card-bg-2);position:sticky;top:0;">Producto</th>
          <th style="text-align:left;font-size:10.5px;text-transform:uppercase;letter-spacing:.06em;color:var(--text-faint);padding:9px 10px;background:var(--card-bg-2);position:sticky;top:0;">Proveedor</th>
          <th style="text-align:left;font-size:10.5px;text-transform:uppercase;letter-spacing:.06em;color:var(--text-faint);padding:9px 10px;background:var(--card-bg-2);position:sticky;top:0;">Stock</th>
          <th style="text-align:left;font-size:10.5px;text-transform:uppercase;letter-spacing:.06em;color:var(--text-faint);padding:9px 10px;background:var(--card-bg-2);position:sticky;top:0;">A pedir</th>
          <th style="text-align:left;font-size:10.5px;text-transform:uppercase;letter-spacing:.06em;color:var(--text-faint);padding:9px 10px;background:var(--card-bg-2);position:sticky;top:0;">Precio ud.</th>
          <th style="text-align:left;font-size:10.5px;text-transform:uppercase;letter-spacing:.06em;color:var(--text-faint);padding:9px 10px;background:var(--card-bg-2);position:sticky;top:0;">Subtotal</th>
        </tr></thead>
        <tbody id="reorder-tbody">${rowsHtml}</tbody>
      </table>
    </div>
    <div style="display:flex;justify-content:flex-end;margin-top:12px;font-size:13px;color:var(--text-dim);">
      Total estimado&nbsp;&nbsp;<b class="mono" id="reorder-total" style="color:var(--text);font-size:15px;">€ 0.00</b>
    </div>
    <div class="modal-actions">
      <button class="btn btn-ghost" id="reorder-xlsx">📗 Excel</button>
      <button class="btn btn-ghost" id="reorder-pdf">📄 PDF</button>
      <button class="btn btn-primary" id="reorder-done">Cerrar</button>
    </div>
  `;
  document.getElementById('modal-overlay-2').classList.add('active');
  box.scrollTop = 0;

  function recalcTotal(){
    let total = 0;
    items.forEach((it,idx)=>{
      const price = Number(box.querySelector(`[data-reorder-row="${idx}"]`).dataset.precio)||0;
      const qtyInput = box.querySelector(`[data-reorder-qty="${idx}"]`);
      const qty = Number(qtyInput.value)||0;
      box.querySelector(`[data-reorder-subtotal="${idx}"]`).textContent = '€ ' + (price*qty).toFixed(2);
      total += price*qty;
    });
    document.getElementById('reorder-total').textContent = '€ ' + total.toFixed(2);
  }
  box.querySelectorAll('[data-reorder-qty]').forEach(inp=> inp.addEventListener('input', recalcTotal));
  recalcTotal();

  document.getElementById('reorder-close').addEventListener('click', ()=> closeModal('modal-overlay-2'));
  document.getElementById('reorder-done').addEventListener('click', ()=> closeModal('modal-overlay-2'));

  function collectReorderItems(){
    return items.map((it,idx)=>{
      const qty = Number(box.querySelector(`[data-reorder-qty="${idx}"]`).value)||0;
      const price = Number(it.precio)||0;
      return { ...it, cantidad_pedir: qty, subtotal: (qty*price).toFixed(2) };
    }).filter(it=> it.cantidad_pedir > 0);
  }
  document.getElementById('reorder-xlsx').addEventListener('click', ()=> exportReorderExcel(collectReorderItems()));
  document.getElementById('reorder-pdf').addEventListener('click', ()=> exportReorderPDF(collectReorderItems()));
}

function exportReorderExcel(items){
  if(!items.length){ toast('No hay ninguna cantidad a pedir', '⚠️'); return; }
  if(typeof XLSX === 'undefined'){ toast('No se pudo cargar el generador de Excel (revisa tu conexión a internet)', '⚠️'); return; }
  const grupos = _reorderGroupByProveedor(items);
  const wb = XLSX.utils.book_new();
  const usedNames = {};
  grupos.forEach(({prov, items:its})=>{
    let name = _safeSheetName(prov);
    if(usedNames[name]){ usedNames[name]++; name = _safeSheetName(name+' '+usedNames[name]); } else usedNames[name] = 1;
    const rows = _invSheetRows(its, REORDER_COLS);
    const total = its.reduce((s,it)=> s + (Number(it.subtotal)||0), 0);
    rows.push(['', '', '', '', '', 'TOTAL', total.toFixed(2)]);
    const ws = XLSX.utils.aoa_to_sheet(rows);
    XLSX.utils.book_append_sheet(wb, ws, name);
  });
  XLSX.writeFile(wb, 'lista_reposicion.xlsx');
  toast('Excel exportado');
}
function exportReorderPDF(items){
  if(!items.length){ toast('No hay ninguna cantidad a pedir', '⚠️'); return; }
  if(typeof window.jspdf === 'undefined'){ toast('No se pudo cargar el generador de PDF (revisa tu conexión a internet)', '⚠️'); return; }
  const { jsPDF } = window.jspdf;
  const grupos = _reorderGroupByProveedor(items);
  const doc = new jsPDF({orientation:'landscape', unit:'pt'});
  let firstPage = true;
  grupos.forEach(({prov, items:its})=>{
    if(!firstPage) doc.addPage();
    firstPage = false;
    const total = its.reduce((s,it)=> s + (Number(it.subtotal)||0), 0);
    doc.setFontSize(14);
    doc.setTextColor(20);
    doc.text(`Pedido — ${prov}`, 40, 36);
    doc.setFontSize(9);
    doc.setTextColor(120);
    doc.text(`${its.length} artículos · total estimado € ${total.toFixed(2)}`, 40, 52);
    doc.autoTable({
      startY: 64,
      head: [REORDER_COLS.map(([,l])=>l)],
      body: its.map(it=> REORDER_COLS.map(([k])=> (k==='precio'||k==='subtotal') ? Number(it[k]||0).toFixed(2) : String(it[k] ?? ''))),
      styles:{ fontSize:8, cellPadding:4 },
      headStyles:{ fillColor:[76,141,255] },
      margin:{ left:40, right:40 }
    });
  });
  doc.save('lista_reposicion.pdf');
  toast('PDF exportado');
}

/* Menú desplegable con las opciones de exportación avanzada de Inventario */
