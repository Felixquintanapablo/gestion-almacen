/* 14-exportar.js — Import/Export JSON + Exportar Inventario a Excel/PDF
   (parte de la suite; se carga en orden junto al resto de js/*.js) */
/* ============================================================
   IMPORT / EXPORT JSON
   ============================================================ */
let pendingImport = { scope:null, key:null }; // scope: 'module' | 'all'

function triggerImport(scope, key){
  pendingImport = { scope, key };
  document.getElementById('import-file-input').value = '';
  document.getElementById('import-file-input').click();
}

document.getElementById('import-file-input').addEventListener('change', function(e){
  const file = e.target.files[0];
  if(!file) return;
  const reader = new FileReader();
  reader.onload = function(ev){
    let data;
    try{ data = JSON.parse(ev.target.result); }
    catch(err){ toast('El archivo no es un JSON válido', '⚠️'); return; }
    if(pendingImport.scope === 'module') handleModuleImportData(pendingImport.key, data);
    else handleGlobalImportData(data);
  };
  reader.readAsText(file, 'utf-8');
});

/* Guarda un JSON. Si el navegador lo permite (Chrome/Edge), abre el
   diálogo nativo "Guardar como" para elegir dónde y con qué nombre; si no
   (Firefox/Safari, o si se cancela el diálogo con Escape), cae en la
   descarga normal al lugar de descargas de siempre. */
async function downloadJSON(obj, filename){
  const contenido = JSON.stringify(obj, null, 2);
  if(typeof window.showSaveFilePicker === 'function'){
    try{
      const handle = await window.showSaveFilePicker({
        suggestedName: filename,
        types: [{ description: 'Archivo JSON', accept: {'application/json': ['.json']} }]
      });
      const writable = await handle.createWritable();
      await writable.write(contenido);
      await writable.close();
      return;
    }catch(e){
      if(e.name === 'AbortError') throw e; // el usuario canceló el diálogo a propósito
      // Cualquier otro fallo (p.ej. permiso denegado): se cae a la descarga normal.
    }
  }
  const blob = new Blob([contenido], {type:'application/json'});
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url; a.download = filename;
  document.body.appendChild(a); a.click(); document.body.removeChild(a);
  URL.revokeObjectURL(url);
}

async function exportModuleJSON(key){
  const list = await getList(key);
  try{
    await downloadJSON(list, `${key}.json`);
    toast('Archivo exportado');
  }catch(e){
    if(e.name !== 'AbortError') toast('⚠️ No se pudo exportar el archivo', '⚠️');
  }
}

/* ============================================================
   INVENTARIO — Exportar a Excel y PDF (completo y por categoría)
   ============================================================ */
const INV_EXPORT_COLS = [
  ['codigo','Código'], ['nombre','Producto'], ['categoria','Categoría'], ['estadoProducto','Estado'], ['equivalencia','Wingest'], ['dolibar','Dolibar'],
  ['stock','Stock'], ['precio','Precio (€)'], ['proveedor','Proveedor'],
  ['ubicacion','Ubicación'], ['distancia','Distancia/Medida'], ['notas','Notas']
];
const CICLOVIDA_EXPORT_COLS = [
  ['nombre','Activo'], ['modelo','Modelo'], ['fabricante','Fabricante'], ['categoria','Categoría'],
  ['ubicacion','Ubicación / Nodo'], ['cantidad','Unidades'], ['funcion','Función'],
  ['estadoLifecycle','Estado lifecycle'], ['horizonte','Horizonte'], ['prioridad','Prioridad'],
  ['estadoRenovacion','Estado de renovación'], ['fechaLimite','Fecha límite'], ['responsable','Responsable'],
  ['accionRecomendada','Acción recomendada'], ['observaciones','Observaciones']
];
const VEHICULOS_EXPORT_COLS = [
  ['matricula','Matrícula'], ['marca','Marca'], ['modelo','Modelo'], ['anio','Año'],
  ['conductor','Conductor'], ['itv','Próxima ITV'], ['seguro','Vencimiento seguro'],
  ['km','Kilometraje'], ['proximaRevisionKm','Próxima revisión (km)'], ['citaTaller','Revisión (cita taller)'], ['taller','Taller'], ['notas','Notas'],
];
async function exportVehiculosExcel(){
  if(typeof XLSX === 'undefined'){ toast('No se pudo cargar el generador de Excel (revisa tu conexión a internet)', '⚠️'); return; }
  const list = await getList('vehiculos');
  const wb = XLSX.utils.book_new();
  const ws = XLSX.utils.aoa_to_sheet(_invSheetRows(list, VEHICULOS_EXPORT_COLS));
  XLSX.utils.book_append_sheet(wb, ws, 'Vehículos');
  XLSX.writeFile(wb, 'vehiculos.xlsx');
  toast('Excel exportado');
}
async function exportVehiculosPDF(){
  if(typeof window.jspdf === 'undefined'){ toast('No se pudo cargar el generador de PDF (revisa tu conexión a internet)', '⚠️'); return; }
  const { jsPDF } = window.jspdf;
  const list = await getList('vehiculos');
  const doc = new jsPDF({orientation:'landscape', unit:'pt'});
  doc.setFontSize(14);
  doc.text('Vehículos', 40, 36);
  doc.setFontSize(9);
  doc.setTextColor(120);
  doc.text(`${list.length} vehículos · generado el ${new Date().toLocaleDateString('es-ES')}`, 40, 52);
  doc.autoTable({
    startY: 64,
    head: [VEHICULOS_EXPORT_COLS.map(([,l])=>l)],
    body: list.map(it=> VEHICULOS_EXPORT_COLS.map(([k])=> (k==='itv'||k==='seguro'||k==='citaTaller') ? fmtDate(it[k]) : String(it[k] ?? ''))),
    styles:{ fontSize:8, cellPadding:4 },
    headStyles:{ fillColor:[6,95,70] },
    margin:{ left:40, right:40 }
  });
  doc.save('vehiculos.pdf');
  toast('PDF exportado');
}
function _ciclovidaGroupByHorizonte(list){
  const orden = ['2026-27','2027-28','2028-29','2030-31','Reserva de contingencia','Revisar 2028-29','Sin urgencia','Sin previsión','Retirada'];
  const groups = {};
  list.forEach(it=>{
    const h = String(it.horizonte||'').trim() || 'Sin horizonte';
    (groups[h] = groups[h] || []).push(it);
  });
  const claves = Object.keys(groups).sort((a,b)=>{
    const ia = orden.indexOf(a), ib = orden.indexOf(b);
    if(ia===-1 && ib===-1) return a.localeCompare(b,'es');
    if(ia===-1) return 1;
    if(ib===-1) return -1;
    return ia - ib;
  });
  return claves.map(h=>({horizonte:h, items:groups[h]}));
}
async function exportCiclovidaExcel(){
  if(typeof XLSX === 'undefined'){ toast('No se pudo cargar el generador de Excel (revisa tu conexión a internet)', '⚠️'); return; }
  const list = await getList('ciclovida');
  const wb = XLSX.utils.book_new();
  const ws = XLSX.utils.aoa_to_sheet(_invSheetRows(list, CICLOVIDA_EXPORT_COLS));
  XLSX.utils.book_append_sheet(wb, ws, 'Ciclo de vida');
  XLSX.writeFile(wb, 'ciclo_vida_hardware.xlsx');
  toast('Excel exportado');
}
async function exportCiclovidaExcelPorHorizonte(){
  if(typeof XLSX === 'undefined'){ toast('No se pudo cargar el generador de Excel (revisa tu conexión a internet)', '⚠️'); return; }
  const list = await getList('ciclovida');
  const grupos = _ciclovidaGroupByHorizonte(list);
  const wb = XLSX.utils.book_new();
  const colsNoHor = CICLOVIDA_EXPORT_COLS.filter(([k])=>k!=='horizonte');
  const usedNames = {};
  grupos.forEach(({horizonte, items})=>{
    let name = _safeSheetName(horizonte);
    if(usedNames[name]){ usedNames[name]++; name = _safeSheetName(name+' '+usedNames[name]); }
    else usedNames[name] = 1;
    const ws = XLSX.utils.aoa_to_sheet(_invSheetRows(items, colsNoHor));
    XLSX.utils.book_append_sheet(wb, ws, name);
  });
  XLSX.writeFile(wb, 'ciclo_vida_hardware_por_horizonte.xlsx');
  toast('Excel por horizonte exportado');
}
async function exportCiclovidaPDF(){
  if(typeof window.jspdf === 'undefined'){ toast('No se pudo cargar el generador de PDF (revisa tu conexión a internet)', '⚠️'); return; }
  const { jsPDF } = window.jspdf;
  const list = await getList('ciclovida');
  const doc = new jsPDF({orientation:'landscape', unit:'pt'});
  doc.setFontSize(14);
  doc.text('Ciclo de Vida Hardware', 40, 36);
  doc.setFontSize(9);
  doc.setTextColor(120);
  doc.text(`${list.length} equipos · generado el ${new Date().toLocaleDateString('es-ES')}`, 40, 52);
  doc.autoTable({
    startY: 64,
    head: [CICLOVIDA_EXPORT_COLS.map(([,l])=>l)],
    body: list.map(it=> CICLOVIDA_EXPORT_COLS.map(([k])=> String(it[k] ?? ''))),
    styles:{ fontSize:7.5, cellPadding:4 },
    headStyles:{ fillColor:[176,0,75] },
    margin:{ left:40, right:40 }
  });
  doc.save('ciclo_vida_hardware.pdf');
  toast('PDF exportado');
}
async function exportCiclovidaPDFPorHorizonte(){
  if(typeof window.jspdf === 'undefined'){ toast('No se pudo cargar el generador de PDF (revisa tu conexión a internet)', '⚠️'); return; }
  const { jsPDF } = window.jspdf;
  const list = await getList('ciclovida');
  const grupos = _ciclovidaGroupByHorizonte(list);
  const colsNoHor = CICLOVIDA_EXPORT_COLS.filter(([k])=>k!=='horizonte');
  const doc = new jsPDF({orientation:'landscape', unit:'pt'});
  doc.setFontSize(14);
  doc.text('Ciclo de Vida Hardware por horizonte', 40, 36);
  let firstPage = true;
  grupos.forEach(({horizonte, items})=>{
    if(!firstPage) doc.addPage();
    firstPage = false;
    doc.setFontSize(12);
    doc.setTextColor(20);
    doc.text(`${horizonte} (${items.length})`, 40, 36);
    doc.autoTable({
      startY: 48,
      head: [colsNoHor.map(([,l])=>l)],
      body: items.map(it=> colsNoHor.map(([k])=> String(it[k] ?? ''))),
      styles:{ fontSize:7.5, cellPadding:4 },
      headStyles:{ fillColor:[176,0,75] },
      margin:{ left:40, right:40 }
    });
  });
  doc.save('ciclo_vida_hardware_por_horizonte.pdf');
  toast('PDF por horizonte exportado');
}
function _invGroupByCategoria(list){
  const groups = {};
  list.forEach(it=>{
    const cat = String(it.categoria||'').trim() || 'Sin categoría';
    (groups[cat] = groups[cat] || []).push(it);
  });
  return Object.keys(groups).sort((a,b)=>a.localeCompare(b,'es')).map(cat=>({cat, items:groups[cat]}));
}
async function exportarTodaLaAppExcel(){
  if(typeof XLSX === 'undefined'){ toast('No se pudo cargar el generador de Excel (revisa tu conexión a internet)', '⚠️'); return; }
  toast('Generando el informe completo…');
  const wb = XLSX.utils.book_new();
  const usedNames = {};
  for(const key of Object.keys(MODULES)){
    const m = MODULES[key];
    const list = await getList(key);
    const cols = m.fields.map(f=>[f.key, f.label.replace(/\s*\*$/,'')]); // quita el "*" de obligatorio en la cabecera
    let name = _safeSheetName(m.label);
    if(usedNames[name]){ usedNames[name]++; name = _safeSheetName(name+' '+usedNames[name]); }
    else usedNames[name] = 1;
    const ws = XLSX.utils.aoa_to_sheet(_invSheetRows(list, cols));
    XLSX.utils.book_append_sheet(wb, ws, name);
  }
  const hoy = fechaLocalISO();
  XLSX.writeFile(wb, `informe_completo_${hoy}.xlsx`);
  toast('✓ Informe completo exportado');
}
function _invSheetRows(items, cols){
  const header = cols.map(([,label])=>label);
  const body = items.map(it=> cols.map(([key])=> it[key] ?? ''));
  return [header, ...body];
}
function _safeSheetName(name){
  return String(name).replace(/[\\/?*[\]:]/g,' ').slice(0,31) || 'Hoja';
}
async function exportInventarioExcel(key){
  key = key || 'inventario';
  if(typeof XLSX === 'undefined'){ toast('No se pudo cargar el generador de Excel (revisa tu conexión a internet)', '⚠️'); return; }
  const list = await getList(key);
  const wb = XLSX.utils.book_new();
  const ws = XLSX.utils.aoa_to_sheet(_invSheetRows(list, INV_EXPORT_COLS));
  XLSX.utils.book_append_sheet(wb, ws, 'Inventario');
  XLSX.writeFile(wb, ((esInventarioKey(key) ? key : 'inventario'))+'.xlsx');
  toast('Excel exportado');
}
async function exportInventarioExcelPorCategoria(key){
  key = key || 'inventario';
  if(typeof XLSX === 'undefined'){ toast('No se pudo cargar el generador de Excel (revisa tu conexión a internet)', '⚠️'); return; }
  const list = await getList(key);
  const grupos = _invGroupByCategoria(list);
  const wb = XLSX.utils.book_new();
  const colsNoCat = INV_EXPORT_COLS.filter(([k])=>k!=='categoria');
  const usedNames = {};
  grupos.forEach(({cat, items})=>{
    let name = _safeSheetName(cat);
    if(usedNames[name]){ usedNames[name]++; name = _safeSheetName(name+' '+usedNames[name]); }
    else usedNames[name] = 1;
    const ws = XLSX.utils.aoa_to_sheet(_invSheetRows(items, colsNoCat));
    XLSX.utils.book_append_sheet(wb, ws, name);
  });
  XLSX.writeFile(wb, ((esInventarioKey(key) ? key : 'inventario'))+'_por_categoria.xlsx');
  toast('Excel por categoría exportado');
}
async function exportInventarioPDF(key){
  key = key || 'inventario';
  if(typeof window.jspdf === 'undefined'){ toast('No se pudo cargar el generador de PDF (revisa tu conexión a internet)', '⚠️'); return; }
  const { jsPDF } = window.jspdf;
  const list = await getList(key);
  const titulo = (MODULES[key] && esInventarioKey(key) ? MODULES[key].label : 'Inventario ADTI');
  const doc = new jsPDF({orientation:'landscape', unit:'pt'});
  doc.setFontSize(14);
  doc.text(titulo, 40, 36);
  doc.setFontSize(9);
  doc.setTextColor(120);
  doc.text(`${list.length} artículos · generado el ${new Date().toLocaleDateString('es-ES')}`, 40, 52);
  doc.autoTable({
    startY: 64,
    head: [INV_EXPORT_COLS.map(([,l])=>l)],
    body: list.map(it=> INV_EXPORT_COLS.map(([k])=> String(it[k] ?? ''))),
    styles:{ fontSize:8, cellPadding:4 },
    headStyles:{ fillColor:[76,141,255] },
    margin:{ left:40, right:40 }
  });
  doc.save(((esInventarioKey(key) ? key : 'inventario'))+'.pdf');
  toast('PDF exportado');
}
async function exportInventarioPDFPorCategoria(key){
  key = key || 'inventario';
  if(typeof window.jspdf === 'undefined'){ toast('No se pudo cargar el generador de PDF (revisa tu conexión a internet)', '⚠️'); return; }
  const { jsPDF } = window.jspdf;
  const list = await getList(key);
  const grupos = _invGroupByCategoria(list);
  const colsNoCat = INV_EXPORT_COLS.filter(([k])=>k!=='categoria');
  const titulo = (MODULES[key] && esInventarioKey(key) ? MODULES[key].label : 'Inventario ADTI') + ' por categoría';
  const doc = new jsPDF({orientation:'landscape', unit:'pt'});
  doc.setFontSize(14);
  doc.text(titulo, 40, 36);
  let firstPage = true;
  grupos.forEach(({cat, items})=>{
    if(!firstPage) doc.addPage();
    firstPage = false;
    doc.setFontSize(12);
    doc.setTextColor(20);
    doc.text(`${cat} (${items.length})`, 40, 36);
    doc.autoTable({
      startY: 50,
      head: [colsNoCat.map(([,l])=>l)],
      body: items.map(it=> colsNoCat.map(([k])=> String(it[k] ?? ''))),
      styles:{ fontSize:8, cellPadding:4 },
      headStyles:{ fillColor:[76,141,255] },
      margin:{ left:40, right:40 }
    });
  });
  doc.save('inventario_por_categoria.pdf');
  toast('PDF por categoría exportado');
}

/* Excel/PDF de la ventana "Stock bajo / sin stock" del dashboard */
const STOCK_ALERT_COLS = [
  ['codigo','Código'], ['nombre','Producto'], ['categoria','Categoría'],
  ['stock','Stock'], ['estado','Estado'], ['ubicacion','Ubicación'], ['proveedor','Proveedor']
];
function _stockAlertItems(){
  const conEstado = a=>a.map(it=>({...it}));
  const sin = conEstado(_dashSinStock).map(it=>({...it, estado:'Sin stock'}));
  const bajo = conEstado(_dashStockBajo).map(it=>({...it, estado:'Stock bajo'}));
  return [...sin, ...bajo];
}
function exportStockAlertExcel(){
  if(typeof XLSX === 'undefined'){ toast('No se pudo cargar el generador de Excel (revisa tu conexión a internet)', '⚠️'); return; }
  const items = _stockAlertItems();
  const wb = XLSX.utils.book_new();
  const ws = XLSX.utils.aoa_to_sheet(_invSheetRows(items, STOCK_ALERT_COLS));
  XLSX.utils.book_append_sheet(wb, ws, 'Stock bajo');
  XLSX.writeFile(wb, 'stock_bajo.xlsx');
  toast('Excel exportado');
}
function exportStockAlertPDF(){
  if(typeof window.jspdf === 'undefined'){ toast('No se pudo cargar el generador de PDF (revisa tu conexión a internet)', '⚠️'); return; }
  const { jsPDF } = window.jspdf;
  const items = _stockAlertItems();
  const doc = new jsPDF({orientation:'landscape', unit:'pt'});
  doc.setFontSize(14);
  doc.text('Stock bajo / sin stock', 40, 36);
  doc.setFontSize(9);
  doc.setTextColor(120);
  doc.text(`${items.length} artículos · generado el ${new Date().toLocaleDateString('es-ES')}`, 40, 52);
  doc.autoTable({
    startY: 64,
    head: [STOCK_ALERT_COLS.map(([,l])=>l)],
    body: items.map(it=> STOCK_ALERT_COLS.map(([k])=> String(it[k] ?? ''))),
    styles:{ fontSize:8, cellPadding:4 },
    headStyles:{ fillColor:[76,141,255] },
    margin:{ left:40, right:40 }
  });
  doc.save('stock_bajo.pdf');
  toast('PDF exportado');
}

