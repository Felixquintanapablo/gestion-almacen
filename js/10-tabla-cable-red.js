/* 10-tabla-cable-red.js — Tabla de Cable de Red (mismo patrón que Fibra/Pigtails)
   (parte de la suite; se carga en orden junto al resto de js/*.js) */
/* ============================================================
   TABLA DE CABLE DE RED (leída de Inventario, igual patrón que Fibra/Pigtails)
   ============================================================
   Se identifican por palabra en el nombre ("cable de red", "rj45", "utp",
   "patch cord"). A diferencia de la fibra, aquí no hay simplex/duplex — la
   tabla es más simple: filas = categoría (Cat5e/Cat6/Cat6A/Cat7/Cat8),
   columnas = longitud, una sola columna por longitud (no dos). */
let cablesRedVista = localStorage.getItem('ui_cablesRedVista') || 'lista'; // 'lista' | 'matriz'
const CABLE_RED_CATEGORIAS = ['Cat5','Cat5e','Cat6A','Cat6','Cat7','Cat8'];
const CABLE_RED_COLOR = '#16A34A';
/* ¿Es un CABLE de red (patch cord / latiguillo UTP)? Se descartan conectores
   hembra, keystone, cajas, rosetas, adaptadores… y todo lo que sea de fibra
   (un "latiguillo patch cord LC/UPC-SC/APC" es de fibra, va a su tabla). */
function _esCableRed(texto){
  if(!/\bcable\b|latiguillo|patch[\s-]?cord/.test(texto)) return false;
  if(!/cable de red|rj[\s-]?45|\butp\b|\bftp\b|\bstp\b|\bcat[\s-]?[5-8]/.test(texto)) return false;
  if(/fibra|fiber|fibre|[oó]ptic|monomodo|multimodo|\bom[34]\b|\b(sc|lc|fc|st)\s*\/?\s*(apc|upc)\b|g[.\s-]?65[27]|\bsm\b/.test(texto)) return false;
  if(/keystone|keynet|netkey|hembra|roseta|caja|conector|jack|empalme|acoplador|vga|hdmi|usb|adaptador|panel|regleta|placa|m[oó]dulo|telefono|rj[\s-]?11|retractable|extensor|comprobador|bobina|rollo|venta\s*x\s*m|switch|docking/.test(texto)) return false;
  return true;
}
let _motivoCable = '';
function _parsearCableRed(p){
  const texto = [p.nombre, p.categoria, p.modelo, p.equivalencia, p.notas, p.dolibar, p.wingest].filter(Boolean).join(' ').toLowerCase();
  if(!_esCableRed(texto)) return null;

  // El orden importa: "cat6a" hay que probarlo antes que "cat6" (si no,
  // "cat6a" también haría match con la regex de "cat6" y se quedaría con
  // la categoría equivocada), y "cat5e" antes que "cat5" a secas. Entre
  // "cat" y el número puede haber un espacio, un guion, o nada ("cat-5",
  // "cat 6", "cat6" son todos válidos).
  // Se mira primero el NOMBRE (el campo Dolibar a veces lista varios productos
  // distintos y mezclaría categorías); si el nombre no la dice, el texto completo.
  // "Cat6e" / "Cat7e" (como se escribe a menudo) = Cat6 / Cat7.
  const _cat = t =>
    /\bcat[\s-]?6a\b/.test(t) ? 'Cat6A' :
    /\bcat[\s-]?5e\b/.test(t) ? 'Cat5e' :
    /\bcat[\s-]?6e?\b/.test(t) ? 'Cat6' :
    /\bcat[\s-]?7e?\b/.test(t) ? 'Cat7' :
    /\bcat[\s-]?8\b/.test(t) ? 'Cat8' :
    /\bcat[\s-]?5\b/.test(t) ? 'Cat5' : null;
  const nombreMin = String(p.nombre||'').toLowerCase();
  const categoria = _cat(nombreMin) || _cat(texto);
  if(!categoria){ _motivoCable = 'falta la categoría (Cat5e, Cat6, Cat6A…)'; return null; }

  const _lonRe = /(\d+(?:[.,]\d+)?)\s*(?:mts?|m(?:etro)?s?)\b/;
  const lonMatch = nombreMin.match(_lonRe) || texto.match(_lonRe) || String(p.distancia||'').toLowerCase().match(_lonRe);
  if(!lonMatch){ _motivoCable = 'falta la longitud en metros (p.ej. 2 m)'; return null; }
  const lonNum = parseFloat(lonMatch[1].replace(',','.'));
  let longitud = FIBRA_LONGITUDES.find(l=> Math.abs(l-lonNum) < 0.01);
  if(longitud === undefined){
    if(!(lonNum > 0 && lonNum <= 1000)) return null;
    longitud = lonNum;
    FIBRA_LONGITUDES = [...FIBRA_LONGITUDES, lonNum].sort((a,b)=>a-b);
  }

  return { categoria, longitud, ubicacion:(p.ubicacion||'').trim(), stock: Number(p.stock)||0, producto: p };
}
async function _construirMatrizCablesRed(){
  const invADTI = (await getList('inventario')).map(p=>({...p, _modulo:'inventario'}));
  const invISP = (await getList('inventario_isp')).map(p=>({...p, _modulo:'inventario_isp'}));
  const invANX = (await getList('inventario_anxanet')).map(p=>({...p, _modulo:'inventario_anxanet'}));
  const todos = [...invADTI, ...invISP, ...invANX];
  const porCategoria = {};
  const sinClasificar = [];
  todos.forEach(p=>{
    const r = _parsearCableRed(p);
    if(!r){
      const texto = [p.nombre, p.categoria, p.modelo, p.equivalencia, p.notas, p.dolibar, p.wingest].filter(Boolean).join(' ').toLowerCase();
      // Solo se avisa si tiene ubicación y se reconoce la categoría pero falta la longitud: sin categoría en ningún campo no hay nada que completar.
      if(_esCableRed(texto) && String(p.ubicacion||'').trim() && !/categor/.test(_motivoCable)) sinClasificar.push(Object.assign({}, p, {_motivo:_motivoCable}));
      return;
    }
    if(!porCategoria[r.categoria]) porCategoria[r.categoria] = {};
    if(!porCategoria[r.categoria][r.longitud]) porCategoria[r.categoria][r.longitud] = [];
    if(r.ubicacion) porCategoria[r.categoria][r.longitud].push({ubicacion:r.ubicacion, stock:r.stock});
  });
  return { porCategoria, sinClasificar };
}
function _renderMatrizCablesRedHtml(porCategoria){
  const filas = CABLE_RED_CATEGORIAS.filter(cat => porCategoria[cat] && Object.keys(porCategoria[cat]).length);
  if(!filas.length){
    return '<div class="empty-note">No se ha encontrado ningún cable de red clasificable en Inventario ADTI/ISP todavía. Revisa que el nombre incluya "Cable de red", "RJ45", "UTP" o "Patch cord", y que la categoría (Cat5e/Cat6/Cat6A/Cat7/Cat8) y la longitud en metros estén en algún sitio del nombre, modelo, Wingest o notas.</div>';
  }
  // Filas = longitudes, columnas = categorías (son pocas): así cada celda tiene
  // sitio de sobra para listar todas las ubicaciones.
  const longs = FIBRA_LONGITUDES.filter(l=> filas.some(cat=> (porCategoria[cat][l]||[]).length));
  const headCat = filas.map(cat=> `<th style="text-align:center;background:${CABLE_RED_COLOR};color:#fff;">${esc(cat)}</th>`).join('');
  const filasHtml = longs.map(l=>{
    const celdas = filas.map(cat=>{
      const arr = porCategoria[cat][l] || [];
      const { html: val, tooltip } = _formatCeldaConStock(arr, ' · ');
      return `<td style="text-align:center;${val?'':'color:#CBD5E1;'}" ${tooltip?`title="${esc(tooltip)}"`:''}>${val || '—'}</td>`;
    }).join('');
    return `<tr><td style="font-weight:700;white-space:nowrap;">${_labelLong(l)}</td>${celdas}</tr>`;
  }).join('');
  const estantes = _recogerEstantes(porCategoria);
  const leyenda = estantes.length ? `<div style="font-size:12px;color:var(--text-dim);margin:0 0 8px;">${estantes.map(esc).join(' y ')} = estante</div>` : '';
  return leyenda + `
    <div class="fibra-matriz-wrap" style="border-radius:8px;">
      <table class="fibra-matriz-table">
        <thead><tr><th style="background:${CABLE_RED_COLOR};color:#fff;">LONGITUD</th>${headCat}</tr></thead>
        <tbody>${filasHtml}</tbody>
      </table>
    </div>`;
}
async function renderCablesRedMatrizContenido(){
  const { porCategoria, sinClasificar } = await _construirMatrizCablesRed();
  const aviso = sinClasificar.length ? `
    <div class="empty-note" style="margin-bottom:16px;border-color:#D97706;">
      <div style="margin-bottom:8px;">⚠️ Hay ${sinClasificar.length} producto${sinClasificar.length===1?'':'s'} de cable de red que no se ${sinClasificar.length===1?'ha':'han'} podido clasificar del todo (falta la categoría Cat5e/Cat6/Cat6A/Cat7/Cat8, o la longitud en metros, en el texto):</div>
      <div style="display:flex;flex-wrap:wrap;gap:6px;">
        ${sinClasificar.slice(0,12).map(p=>`
          <button class="icon-btn" data-arreglar-clasif="${esc(p.id)}" data-arreglar-modulo="${_inventarioKeyFromTipo(p._inv)}" style="width:auto;padding:2px 10px;height:auto;font-size:11.5px;gap:5px;">
            🔧 ${esc(p.nombre||p.codigo||'—')}${p._motivo?` <span style="color:#B45309;font-weight:400;">— ${esc(p._motivo)}</span>`:''}
          </button>`).join('')}
        ${sinClasificar.length>12 ? `<span style="color:var(--text-dim);font-size:11.5px;align-self:center;">y ${sinClasificar.length-12} más…</span>` : ''}
      </div>
    </div>` : '';
  return aviso + _renderMatrizCablesRedHtml(porCategoria);
}
async function _listaPlanaCablesRed(){
  const invADTI = (await getList('inventario')).map(p=>({...p, _modulo:'inventario'}));
  const invISP = (await getList('inventario_isp')).map(p=>({...p, _modulo:'inventario_isp'}));
  const invANX = (await getList('inventario_anxanet')).map(p=>({...p, _modulo:'inventario_anxanet'}));
  const todos = [...invADTI, ...invISP, ...invANX];
  const filas = [];
  todos.forEach(p=>{
    if(!_esCableRed(_textoProd(p))) return;
    const r = _parsearCableRed(p);
    filas.push({ producto:p, modulo:p._modulo, clasificado: !!r, categoria: r?r.categoria:null, longitud: r?r.longitud:null });
  });
  filas.sort((a,b)=>{
    const ca = a.categoria || 'zzz', cb = b.categoria || 'zzz';
    if(ca !== cb) return ca.localeCompare(cb);
    return String(a.producto.nombre||'').localeCompare(String(b.producto.nombre||''), 'es');
  });
  return filas;
}
async function renderListaCablesRedContenido(){
  const filas = await _listaPlanaCablesRed();
  if(!filas.length){
    return '<div class="empty-note">No se ha encontrado ningún cable de red en Inventario ADTI/ISP todavía.</div>';
  }
  const filasHtml = filas.map(f=>{
    const p = f.producto;
    const badgeClasif = f.clasificado
      ? `<span class="cat-tag" style="background:#05966933;color:#059669;">${esc(f.categoria)} · ${f.longitud}m</span>`
      : `<span class="cat-tag" style="background:#D9770633;color:#D97706;">⚠️ Sin clasificar del todo</span>`;
    return `<tr data-search="${esc(((p.nombre||'')+' '+(p.ubicacion||'')).toLowerCase())}">
      <td>${renderThumb(p.imagen)}</td>
      <td><span style="white-space:normal;word-break:break-word;display:inline-block;width:100%;box-sizing:border-box;">${esc(p.nombre||'—')}</span></td>
      <td>${badgeClasif}</td>
      <td><span style="white-space:normal;word-break:break-word;display:inline-block;width:100%;box-sizing:border-box;">${esc(p.ubicacion||'—')}</span></td>
      <td>${Number(p.stock)||0}</td>
      <td><span class="cat-tag" style="background:#64748B33;color:#94A3B8;">${_tipoFromInventarioKey(f.modulo)}</span></td>
      <td><div class="row-actions">
        <button class="icon-btn" data-cablered-ver="${esc(p.id)}" data-cablered-modulo="${f.modulo}" data-cablered-buscar="${esc(p.codigo || p.nombre || '')}" title="Ver en Inventario">👁️</button>
        <button class="icon-btn" data-cablered-editar="${esc(p.id)}" data-cablered-modulo="${f.modulo}" title="Editar en Inventario">✏️</button>
        <button class="icon-btn" data-cablered-3d="${esc(p.id)}" data-cablered-modulo="${f.modulo}" title="Localizar en Almacén 3D">🧊</button>
      </div></td>
    </tr>`;
  }).join('');
  return `
    <div class="table-wrap">
      <table style="min-width:1050px;">
        <thead><tr>
          <th>Foto</th><th>Producto</th><th>Clasificación</th><th>Ubicación</th><th>Stock</th><th>Inventario</th><th style="text-align:right;">Acciones</th>
        </tr></thead>
        <tbody>${filasHtml}</tbody>
      </table>
    </div>`;
}
function wireCablesRedListaBotones(){
  document.querySelectorAll('[data-cablered-ver]').forEach(b=>{
    b.addEventListener('click', ()=> mostrarProductoEnVentana(b.dataset.cableredModulo, b.dataset.cableredBuscar));
  });
  document.querySelectorAll('[data-cablered-editar]').forEach(b=>{
    b.addEventListener('click', ()=> openForm(b.dataset.cableredModulo, b.dataset.cableredEditar, { skipRender: true, onSaved: ()=>{ if(currentPage==='cablesred') renderModulePage('cablesred'); } }));
  });
  document.querySelectorAll('[data-cablered-3d]').forEach(b=>{
    b.addEventListener('click', ()=> localizarProductoEn3D(b.getAttribute('data-cablered-3d'), b.dataset.cableredModulo));
  });
}
/* Exporta cualquiera de las 3 listas (Latiguillos/Pigtails/Cable de Red) a
   Excel — misma tabla que se ve en pantalla (nombre, clasificación,
   ubicación, stock, inventario), función genérica reutilizada por las 3. */
function _exportListaAExcel(filas, columnaClasif, nombreArchivo){
  if(typeof XLSX === 'undefined'){ toast('No se pudo cargar el generador de Excel (revisa tu conexión a internet)', '⚠️'); return; }
  if(!filas.length){ toast('No hay nada que exportar todavía.', '⚠️'); return; }
  const aoa = [['Producto','Clasificación','Ubicación','Stock','Inventario']];
  filas.forEach(f=>{
    const p = f.producto;
    aoa.push([
      p.nombre || '—',
      f.clasificado ? columnaClasif(f) : 'Sin clasificar del todo',
      p.ubicacion || '—',
      Number(p.stock)||0,
      _tipoFromInventarioKey(f.modulo),
    ]);
  });
  const ws = XLSX.utils.aoa_to_sheet(aoa);
  ws['!cols'] = [{wch:45},{wch:32},{wch:22},{wch:8},{wch:10}];
  const wb = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(wb, ws, 'Lista');
  XLSX.writeFile(wb, nombreArchivo);
  toast('Excel exportado (' + filas.length + ' registro' + (filas.length===1?'':'s') + ')');
}
async function exportListaFibraExcel(){
  const filas = await _listaPlanaLatiguillos();
  _exportListaAExcel(filas, f=> `${f.categoria} · ${f.conectorPar} · ${f.longitud}m · ${f.tipoCable}`, 'lista_latiguillos.xlsx');
}
async function exportListaPigtailsExcel(){
  const filas = await _listaPlanaPigtails();
  _exportListaAExcel(filas, f=> `${f.tipo} · ${f.conector} · ${f.categoria}`, 'lista_pigtails_conectores.xlsx');
}
async function exportListaCablesRedExcel(){
  const filas = await _listaPlanaCablesRed();
  _exportListaAExcel(filas, f=> `${f.categoria} · ${f.longitud}m`, 'lista_cable_de_red.xlsx');
}
/* Exporta la tabla de Cable de Red a PDF, mismo método de "construir y
   comprobar" — al ser una sola tabla (sin secciones por tipo ni
   simplex/duplex) casi siempre entra sobrada en una página. */
async function exportCablesRedMatrizPDF(){
  if(typeof window.jspdf === 'undefined'){ toast('No se pudo cargar el generador de PDF (revisa tu conexión a internet)', '⚠️'); return; }
  const { porCategoria } = await _construirMatrizCablesRed();
  const filas = CABLE_RED_CATEGORIAS.filter(cat => porCategoria[cat] && Object.keys(porCategoria[cat]).length);
  if(!filas.length){ toast('No hay ningún cable de red clasificado que exportar todavía.', '⚠️'); return; }
  const longs = FIBRA_LONGITUDES.filter(l=> filas.some(cat=> (porCategoria[cat][l]||[]).length));
  const body = longs.map(l=> [_labelLong(l), ...filas.map(cat=> _formatCeldaConStockPDF(porCategoria[cat][l] || [], ', '))]);
  await _pdfMatrizCompacta({ titulo:'Tabla de Cable de Red', archivo:'tabla_cable_de_red.pdf', estantes:_recogerEstantes(porCategoria),
    secciones:[{ key:'CABLE DE RED', color:CABLE_RED_COLOR, head:[['LONGITUD', ...filas]], body, nCols:1 + filas.length }] });
}
/* Informe combinado con Latiguillos + Pigtails/Conectores/Atenuadores +
   Cable de Red juntos en un solo archivo, para cuando hace falta un
   informe de "toda la Fibra Óptica" de una vez en vez de descargar las 3
   tablas por separado. A diferencia de las exportaciones individuales, aquí
   NO se fuerza que quepa en una sola página — cada sección va en su propia
   página, con letra de tamaño normal y legible. */
async function exportFibraOpticaCombinadoPDF(){
  if(typeof window.jspdf === 'undefined'){ toast('No se pudo cargar el generador de PDF (revisa tu conexión a internet)', '⚠️'); return; }
  const { jsPDF } = window.jspdf;
  const [{ porCategoria: porCatFibra }, { porTipo }, { porCategoria: porCatCable }] = await Promise.all([
    _construirMatrizFibra(), _construirMatrizPigtails(), _construirMatrizCablesRed(),
  ]);
  const seccionesFibra = FIBRA_CATEGORIAS_LATIGUILLO.filter(c => porCatFibra[c.key] && Object.keys(porCatFibra[c.key]).length);
  const seccionesPigtail = PIGTAIL_TIPOS.filter(t => porTipo[t.key] && Object.keys(porTipo[t.key]).length);
  const seccionesCable = CABLE_RED_CATEGORIAS.filter(cat => porCatCable[cat] && Object.keys(porCatCable[cat]).length);
  if(!seccionesFibra.length && !seccionesPigtail.length && !seccionesCable.length){
    toast('No hay nada clasificado todavía en ninguna de las tres tablas.', '⚠️');
    return;
  }
  const doc = new jsPDF({orientation:'landscape', unit:'pt', format:'a4'});
  let primeraPagina = true;
  function nuevaPagina(){ if(!primeraPagina) doc.addPage(); primeraPagina = false; }
  function cabeceraPagina(titulo){
    doc.setFontSize(14); doc.setTextColor(30);
    doc.text('Informe de Fibra Óptica — ' + titulo, 30, 26);
    doc.setFontSize(7.5); doc.setTextColor(120);
    doc.text('Generado el ' + new Date().toLocaleDateString('es-ES') + ' · leído de Inventario ADTI + ISP', 30, 38);
  }
  // Latiguillos: una sección por categoría de fibra
  seccionesFibra.forEach(({key:cat, color})=>{
    nuevaPagina();
    cabeceraPagina('Latiguillos — ' + cat);
    const rgb = _hexARgb(color);
    const filas = Object.keys(porCatFibra[cat]).sort((a,b)=> a.localeCompare(b));
    const head1 = [{content:'CONECTOR', rowSpan:2, styles:{valign:'middle', halign:'center'}}];
    FIBRA_LONGITUDES.forEach(l=>{
      const label = l < 1 ? (String(l).replace('.',',') + ' Metros') : (l===1 ? '1 Metro' : l + ' Metros');
      head1.push({content:label, colSpan:2, styles:{halign:'center'}});
    });
    const head2 = [];
    FIBRA_LONGITUDES.forEach(()=> head2.push('SIMPLEX','DUPLEX'));
    const body = filas.map(conectorPar=>{
      const fila = [conectorPar];
      FIBRA_LONGITUDES.forEach(l=> ['SIMPLEX','DUPLEX'].forEach(tipo=> fila.push(_formatCeldaConStockPDF(porCatFibra[cat][conectorPar][l+'|'+tipo] || []))));
      return fila;
    });
    doc.autoTable({ startY:48, head:[head1,head2], body, styles:{fontSize:7, cellPadding:3, halign:'center', textColor:[30,41,59], lineColor:[226,232,240], lineWidth:0.35}, headStyles:{fillColor:rgb, textColor:255, fontSize:7.5}, columnStyles:{0:{halign:'left', fontStyle:'bold', cellWidth:90}}, alternateRowStyles:{fillColor:[248,250,252]}, margin:{left:24,right:24}, tableWidth:'auto' });
  });
  // Pigtails/Conectores/Atenuadores: una sección por tipo
  seccionesPigtail.forEach(({key:tipo, color})=>{
    nuevaPagina();
    cabeceraPagina('Pigtails/Conectores/Atenuadores — ' + tipo);
    const rgb = _hexARgb(color);
    const filas = Object.keys(porTipo[tipo]).sort((a,b)=> a.localeCompare(b));
    const head = ['CONECTOR', ...FIBRA_CATEGORIAS.map(c=>c.key)];
    const body = filas.map(conector=>{
      const fila = [conector];
      FIBRA_CATEGORIAS.forEach(({key:cat})=> fila.push(_formatCeldaConStockPDF(porTipo[tipo][conector][cat] || [])));
      return fila;
    });
    doc.autoTable({ startY:48, head:[head], body, styles:{fontSize:7, cellPadding:3, halign:'center', textColor:[30,41,59], lineColor:[226,232,240], lineWidth:0.35}, headStyles:{fillColor:rgb, textColor:255, fontSize:7.5}, columnStyles:{0:{halign:'left', fontStyle:'bold', cellWidth:100}}, alternateRowStyles:{fillColor:[248,250,252]}, margin:{left:24,right:24}, tableWidth:'auto' });
  });
  // Cable de Red: una sola tabla con todas las categorías
  if(seccionesCable.length){
    nuevaPagina();
    cabeceraPagina('Cable de Red');
    const rgb = _hexARgb(CABLE_RED_COLOR);
    const head = ['CATEGORÍA', ...FIBRA_LONGITUDES.map(l=> l < 1 ? (String(l).replace('.',',') + ' Metros') : (l===1 ? '1 Metro' : l + ' Metros'))];
    const body = seccionesCable.map(cat=>{
      const fila = [cat];
      FIBRA_LONGITUDES.forEach(l=> fila.push(_formatCeldaConStockPDF(porCatCable[cat][l] || [])));
      return fila;
    });
    doc.autoTable({ startY:48, head:[head], body, styles:{fontSize:7, cellPadding:3, halign:'center', textColor:[30,41,59], lineColor:[226,232,240], lineWidth:0.35}, headStyles:{fillColor:rgb, textColor:255, fontSize:7.5}, columnStyles:{0:{halign:'left', fontStyle:'bold', cellWidth:90}}, alternateRowStyles:{fillColor:[248,250,252]}, margin:{left:24,right:24}, tableWidth:'auto' });
  }
  doc.save('informe_fibra_optica_completo.pdf');
  toast('Informe combinado exportado');
}
/* Igual que el de arriba, pero a Excel — una hoja por cada uno de los tres
   (Latiguillos, Pigtails/Conectores/Atenuadores, Cable de Red), con el
   mismo listado plano (Producto, Clasificación, Ubicación, Stock,
   Inventario) que ya usa cada exportación individual. */
async function exportFibraOpticaCombinadoExcel(){
  if(typeof XLSX === 'undefined'){ toast('No se pudo cargar el generador de Excel (revisa tu conexión a internet)', '⚠️'); return; }
  const [filasFibra, filasPigtail, filasCable] = await Promise.all([
    _listaPlanaLatiguillos(), _listaPlanaPigtails(), _listaPlanaCablesRed(),
  ]);
  if(!filasFibra.length && !filasPigtail.length && !filasCable.length){
    toast('No hay nada que exportar en ninguna de las tres tablas.', '⚠️');
    return;
  }
  function _hoja(filas, columnaClasif){
    const aoa = [['Producto','Clasificación','Ubicación','Stock','Inventario']];
    filas.forEach(f=>{
      const p = f.producto;
      aoa.push([ p.nombre || '—', f.clasificado ? columnaClasif(f) : 'Sin clasificar del todo', p.ubicacion || '—', Number(p.stock)||0, _tipoFromInventarioKey(f.modulo) ]);
    });
    const ws = XLSX.utils.aoa_to_sheet(aoa);
    ws['!cols'] = [{wch:45},{wch:32},{wch:22},{wch:8},{wch:10}];
    return ws;
  }
  const wb = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(wb, _hoja(filasFibra, f=> `${f.categoria} · ${f.conectorPar} · ${f.longitud}m · ${f.tipoCable}`), 'Latiguillos');
  XLSX.utils.book_append_sheet(wb, _hoja(filasPigtail, f=> `${f.tipo} · ${f.conector} · ${f.categoria}`), 'Pigtails-Conectores');
  XLSX.utils.book_append_sheet(wb, _hoja(filasCable, f=> `${f.categoria} · ${f.longitud}m`), 'Cable de Red');
  XLSX.writeFile(wb, 'informe_fibra_optica_completo.xlsx');
  toast('Informe combinado exportado (3 hojas)');
}
/* Exportación a PDF claro y genérica para CUALQUIER módulo (Inventario,
   Vehículos, Almacén...), no solo Fibra Óptica — mismo estilo claro
   pensado para imprimir, pero construida a partir de las columnas que ya
   tiene definidas cada módulo (m.columns), así vale para todos sin tener
   que escribir una versión distinta para cada uno. Exporta SIEMPRE todos
   los registros del módulo (no solo los que se ven tras un filtro/búsqueda
   en pantalla), para que la copia impresa esté completa. Al ser listas más
   largas que la tabla de fibra, aquí sí puede ocupar varias páginas — no
   se fuerza a que quepa en una sola, se deja que autotable las reparta
   solo, con la cabecera repetida en cada una.
   Si el módulo tiene columna de Foto, se incluye como una miniatura de
   verdad dentro de la celda (no solo texto), manteniendo la fila compacta
   — igual de denso que la tabla de Fibra Óptica. Solo se pueden dibujar
   las fotos guardadas como imagen propia (data:image/...); las que son un
   enlace a una URL externa se dejan en blanco (el PDF no puede "ir a
   buscarlas" sin arriesgarse a fallos de red o de permisos). */
async function exportModuloPDFClaro(key){
  if(typeof window.jspdf === 'undefined'){ toast('No se pudo cargar el generador de PDF (revisa tu conexión a internet)', '⚠️'); return; }
  const { jsPDF } = window.jspdf;
  const m = MODULES[key];
  const list = await getList(key);
  if(!list.length){ toast('No hay ningún registro que exportar en este módulo.', '⚠️'); return; }
  const columnas = m.columns;
  const indiceImagen = columnas.findIndex(c=> c[0]==='imagen');
  function _valorPlano(v){
    if(v === null || v === undefined) return '';
    if(typeof v === 'boolean') return v ? 'Sí' : 'No';
    if(Array.isArray(v)) return v.join(', ');
    if(typeof v === 'object') return '';
    return String(v);
  }
  const doc = new jsPDF({orientation:'landscape', unit:'pt', format:'a4'});
  doc.setFontSize(14);
  doc.setTextColor(30);
  doc.text(m.label, 30, 26);
  doc.setFontSize(8);
  doc.setTextColor(120);
  doc.text('Generado el ' + new Date().toLocaleDateString('es-ES') + ' · ' + list.length + ' registro' + (list.length===1?'':'s'), 30, 38);
  const FOTO_PX = 16; // la miniatura en sí se queda pequeña a propósito, para que la fila no se dispare de alto
  const FOTO_COL_WIDTH = Math.max(FOTO_PX+8, 42); // pero la COLUMNA necesita más ancho que la propia miniatura, para que quepa la palabra "Foto" de la cabecera sin partirse en dos líneas
  doc.autoTable({
    startY: 48,
    head: [columnas.map(c=> c[1])],
    body: list.map(item=> columnas.map(([fk])=> fk==='imagen' ? '' : _valorPlano(item[fk]))),
    styles:{ fontSize:8, cellPadding:4, textColor:[30,41,59], lineColor:[226,232,240], lineWidth:0.35, overflow:'linebreak', minCellHeight: indiceImagen>=0 ? FOTO_PX+6 : 0 },
    headStyles:{ fillColor:[37,99,235], textColor:255, fontSize:8.5 },
    alternateRowStyles:{ fillColor:[248,250,252] },
    margin:{ left:24, right:24, top:40 },
    tableWidth:'auto',
    columnStyles: indiceImagen>=0 ? { [indiceImagen]: { cellWidth: FOTO_COL_WIDTH } } : {},
    didDrawCell: (data)=>{
      if(indiceImagen < 0 || data.section !== 'body' || data.column.index !== indiceImagen) return;
      const item = list[data.row.index];
      const img = item && item.imagen;
      if(!img || typeof img !== 'string' || !img.startsWith('data:image')) return;
      try{
        const formato = img.includes('image/png') ? 'PNG' : 'JPEG';
        const cx = data.cell.x + (data.cell.width - FOTO_PX)/2;
        const cy = data.cell.y + (data.cell.height - FOTO_PX)/2;
        doc.addImage(img, formato, cx, cy, FOTO_PX, FOTO_PX);
      }catch(e){ /* si la imagen viene en un formato que no se puede dibujar, se deja en blanco */ }
    },
  });
  doc.save(key + '.pdf');
  toast('PDF exportado (' + list.length + ' registro' + (list.length===1?'':'s') + ')');
}
/* Igual que la de arriba pero a Excel — mismas columnas y mismos datos que
   el PDF. La foto NO se puede incluir aquí: incrustar imágenes de verdad
   en cada celda de un Excel no lo soporta la librería gratuita que usa
   esta app (solo la versión de pago), así que esa columna se deja vacía en
   vez de fingir que sí se ha puesto. */
async function exportModuloExcelClaro(key){
  if(typeof XLSX === 'undefined'){ toast('No se pudo cargar el generador de Excel (revisa tu conexión a internet)', '⚠️'); return; }
  const m = MODULES[key];
  const list = await getList(key);
  if(!list.length){ toast('No hay ningún registro que exportar en este módulo.', '⚠️'); return; }
  const columnas = m.columns.filter(c=> c[0] !== 'imagen');
  function _valorPlano(v){
    if(v === null || v === undefined) return '';
    if(typeof v === 'boolean') return v ? 'Sí' : 'No';
    if(Array.isArray(v)) return v.join(', ');
    if(typeof v === 'object') return '';
    return String(v);
  }
  const aoa = [columnas.map(c=> c[1])];
  list.forEach(item=> aoa.push(columnas.map(([fk])=> _valorPlano(item[fk]))));
  const ws = XLSX.utils.aoa_to_sheet(aoa);
  ws['!cols'] = columnas.map(()=> ({wch:18}));
  const wb = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(wb, ws, m.label.length>31 ? m.label.slice(0,31) : m.label);
  XLSX.writeFile(wb, key + '.xlsx');
  toast('Excel exportado (' + list.length + ' registro' + (list.length===1?'':'s') + ')');
}
let readOnlyMode = false;
let ciclovidaHorizonteFilter = '';
let ciclovidaEstadoFilter = '';
let inventarioRecepcionFilter = {inventario:false, inventario_isp:false, inventario_anxanet:false, inventario_ext:false, inventario_ext_base:false};
let almacenSinEnlazarFilter = {almacen:false, transportista:false};
let moduleSortState = {};
/* Paginación: cuántas filas se pintan por módulo (con miles de productos, pintarlas todas hacía lenta la tabla). */
const PAGINA_FILAS = 200;
let moduleLimit = {};
let _dashSinStock = [];
let _dashStockBajo = [];

/* Construye solo la tabla (o el estado vacío) de un módulo, según el texto
   de búsqueda actual. No toca la barra de herramientas ni el campo de
   búsqueda, para poder refrescar la tabla sin recrear el <input> y así no
   perder el foco/cursor mientras se escribe. */
/* Esta app es 100% local (sin servidor propio detrás) y las búsquedas del
   navegador no se pueden traer "hacia dentro" sin una API de pago — así que
   en vez de intentar mostrar resultados en la propia app, este botón abre
   una pestaña nueva con la búsqueda ya escrita, lista para entrar al manual
   o vídeo de instalación que corresponda. */
async function _marcaModeloDeManual(item){
  // Si esta ficha está enlazada a un producto real de Inventario (ADTI o
  // ISP), se prioriza el nombre/modelo tal cual están ahí — suele ser más
  // preciso que lo que se haya escrito a mano aquí. Si no hay nada
  // enlazado (o el producto ya no existe), se usa Marca/Modelo escritos
  // directamente en esta ficha, como ya funcionaba.
  let marca = item.marca, modelo = item.modelo;
  if(item.productoRef){
    const invList = await getList(_inventarioKeyFromTipo(item.inventarioTipo));
    const prod = invList.find(p=>p.id===item.productoRef);
    if(prod){
      modelo = prod.modelo || prod.nombre || modelo;
      marca = prod.proveedor || marca;
    }
  }
  return { marca, modelo };
}
async function buscarManualMontaje(id){
  const list = await getList('manuales');
  const item = list.find(x=>x.id===id);
  if(!item) return;
  const { marca, modelo } = await _marcaModeloDeManual(item);
  const partes = [marca, modelo, 'manual instalación pdf'].filter(Boolean);
  const url = 'https://www.google.com/search?q=' + encodeURIComponent(partes.join(' '));
  window.open(url, '_blank', 'noopener');
}
async function buscarVideoInstalacion(id){
  const list = await getList('manuales');
  const item = list.find(x=>x.id===id);
  if(!item) return;
  const { marca, modelo } = await _marcaModeloDeManual(item);
  const partes = [marca, modelo, 'instalación montaje'].filter(Boolean);
  const url = 'https://www.youtube.com/results?search_query=' + encodeURIComponent(partes.join(' '));
  window.open(url, '_blank', 'noopener');
}

async function buildModuleTableHtml(key){
  const m = MODULES[key];
  const q = (moduleSearch[key]||'').toLowerCase();
  let list = await getList(key);

  const refKeys = [...new Set(m.fields.filter(f=>f.type==='ref').map(f=>f.ref))];
  // Almacén Salida/Entradas pueden enlazar con Inventario ADTI o ISP según
  // el selector "Inventario" del propio formulario — se precargan los dos,
  // aunque el campo solo declare "inventario" de forma estática.
  if((key === 'almacen' || key === 'transportista') && !refKeys.includes('inventario_isp')) refKeys.push('inventario_isp', 'inventario_anxanet');
  // Manuales de Instalación también puede enlazar con ADTI o ISP según su
  // propio selector "Inventario" — se precargan los dos igual que arriba.
  if(key === 'manuales' && !refKeys.includes('inventario_isp')) refKeys.push('inventario_isp', 'inventario_anxanet');
  // Ciclo de Vida Hardware necesita los dos inventarios para comprobar si
  // cada modelo ya está disponible en stock (verde) o no (rojo).
  if(key === 'ciclovida'){ refKeys.push('inventario', 'inventario_isp'); }
  const refCache = {};
  await Promise.all(refKeys.map(async rk=>{ refCache[rk] = await getList(rk); }));

  if(q){
    // Se busca palabra por palabra (todas deben aparecer, en cualquier
    // orden y en cualquier campo de los configurados) en vez de exigir
    // que el texto completo escrito esté seguido en un único campo — así
    // también encuentra cuando lo escrito está repartido entre dos campos
    // distintos, por ejemplo "MikroTik CCR1009-7G-1C-1S+" cuando
    // "MikroTik" está en el nombre pero la referencia exacta solo está
    // puesta en Dolibar.
    list = list.filter(item => {
      const combinado = _canonizarAbreviaturasModelo(m.search.map(f=> String(item[f]||'')).join(' ') + ' ' + _fechasTextoBusqueda(item)).toLowerCase();
      // También se prueba sin espacios ni guiones/guiones bajos, para
      // encontrar coincidencias aunque la referencia tenga un espacio o un
      // guion puesto de forma distinta (p.ej. "CCR 1072-1G-8S+" o
      // "CCR-1036" en el dato guardado frente a "CCR1072-1G-8S+" o
      // "CCR1036" en lo que se busca, o al revés).
      const combinadoSinEspacios = combinado.replace(/\s+/g, '');
      const combinadoSinSeparadores = combinado.replace(/[\s\-_]+/g, '');
      const qCanon = _canonizarAbreviaturasModelo(q);
      const palabrasCanon = qCanon.split(/\s+/).filter(Boolean);
      return palabrasCanon.every(p=>
        combinado.includes(p) ||
        combinadoSinEspacios.includes(p) ||
        combinadoSinSeparadores.includes(p.replace(/[\s\-_]+/g, ''))
      );
    });
  }
  if((esInventarioKey(key)) && inventarioCategoryFilter[key]){
    list = list.filter(item => (inventarioCategoryFilter[key] === '__sin__')
      ? !String(item.categoria||'').trim()
      : String(item.categoria||'').trim().toLowerCase() === inventarioCategoryFilter[key]);
  }
  if((esInventarioKey(key)) && inventarioRecepcionFilter[key]){
    list = list.filter(item => esUbicacionRecepcion(item.ubicacion));
  }
  if(key === 'ciclovida' && ciclovidaHorizonteFilter){
    list = list.filter(item => String(item.horizonte||'') === ciclovidaHorizonteFilter);
  }
  if(key === 'ciclovida' && ciclovidaEstadoFilter){
    list = list.filter(item => (item.estadoRenovacion || 'Pendiente') === ciclovidaEstadoFilter);
  }
  if((key === 'almacen' || key === 'transportista') && almacenSinEnlazarFilter[key]){
    list = list.filter(item => !item.productoId);
  }
  const sortState = moduleSortState[key] || { field: m.sort, dir: 'asc' };
  list = [...list].sort((a,b)=>{
    const av = a[sortState.field], bv = b[sortState.field];
    // Las filas sin nada en esta columna van siempre al final, en vez de
    // mezclarse arriba (que es donde caería un valor vacío al comparar
    // como texto) — así no hay que bajar a buscar las que sí tienen dato.
    const aVacio = av===undefined || av===null || String(av).trim()==='';
    const bVacio = bv===undefined || bv===null || String(bv).trim()==='';
    if(aVacio && !bVacio) return 1;
    if(!aVacio && bVacio) return -1;
    if(aVacio && bVacio) return 0;
    const an = Number(av), bn = Number(bv);
    const fa = _fechaComoNumero(av), fb = _fechaComoNumero(bv);
    let cmp;
    if(fa !== null && fb !== null){
      cmp = fa - fb;
    } else if(!isNaN(an) && !isNaN(bn)){
      cmp = an - bn;
    } else {
      cmp = String(av||'').localeCompare(String(bv||''), 'es');
    }
    return sortState.dir === 'asc' ? cmp : -cmp;
  });

  const _limite = moduleLimit[key] || PAGINA_FILAS;
  const listaVisible = list.length > _limite ? list.slice(0, _limite) : list;
  const rows = listaVisible.map(item=>{
    const cells = m.columns.map(([fk,label,width])=>{
      let val = item[fk];
      if(m.render && m.render[fk]) val = m.render[fk](val, item, refCache);
      else if(width) val = val ? `<span style="white-space:normal;word-break:break-word;display:inline-block;">${esc(val)}</span>` : '';
      else val = esc(val);
      return `<td>${val ?? ''}</td>`;
    }).join('');
    const revertBtn = m.stockEffect
      ? (item.reverted
          ? `<button class="icon-btn" data-reapply="${item.id}" title="Reaplicar movimiento de stock">↺</button>`
          : `<button class="icon-btn" data-revert="${item.id}" title="Revertir movimiento de stock">↩️</button>`)
      : '';
    const albaranPreviewBtn = key === 'albaranes'
      ? `<button class="icon-btn" data-albaran-preview="${item.id}" title="Vista previa / PDF">🖨️</button>`
      : '';
    const buscarMontajeBtn = key === 'manuales'
      ? `<button class="icon-btn" data-buscar-montaje="${item.id}" title="Buscar manual de instalación en rack">🔍</button>`
      : '';
    const buscarVideoBtn = key === 'manuales'
      ? `<button class="icon-btn" data-buscar-video="${item.id}" title="Buscar vídeo de instalación en YouTube">▶️</button>`
      : '';
    // Duplicar, Localizar en 3D, Etiqueta QR, Copiar al otro inventario y
    // Sacar/Meter en Recepción se usan menos que Editar/Eliminar, así que
    // van juntos en un menú "⋯" en vez de ocupar sitio siempre — con tantos
    // botones por fila la tabla se veía muy apretada. El menú se rellena al
    // vuelo según lo que aplique a cada módulo (data-row-menu-key/id llevan
    // lo necesario para saber qué opciones mostrar).
    return `<tr>
      ${cells}
      <td><div class="row-actions">
        ${revertBtn}
        ${albaranPreviewBtn}
        ${buscarMontajeBtn}
        ${buscarVideoBtn}
        <button class="icon-btn" data-row-menu-key="${key}" data-row-menu-id="${item.id}" data-row-menu-recep="${(esInventarioKey(key)) ? esUbicacionRecepcion(item.ubicacion) : ''}" title="Más acciones">⋯</button>
        <button class="icon-btn" data-edit="${item.id}" title="Editar">✏️</button>
        <button class="icon-btn danger" data-del="${item.id}" title="Eliminar">🗑️</button>
      </div></td>
    </tr>`;
  }).join('');

  // Columnas de texto libre/largo (notas, observaciones, direcciones...): si el
  // módulo no les dio ya un ancho explícito, se les asigna uno generoso por
  // defecto para que el texto se reparta a lo ancho en vez de apretarse en
  // una columna estrecha con muchas líneas cortas. Aplica a todos los módulos.
  const _anchoTextoLargoPorDefecto = (fk) => /nota|observ|contenido|descripcion|taller|direccion|comentari/i.test(fk) ? '22%' : null;
  const hasFixedCols = m.columns.some(c=>c[2] || _anchoTextoLargoPorDefecto(c[0]));
  const tableHtml = list.length ? `
    <div class="table-wrap">
      <table${hasFixedCols?' style="table-layout:fixed;"':''}>
        <thead><tr>${m.columns.map(([fk,l,width])=>{
          const active = sortState.field === fk;
          const arrow = active ? (sortState.dir === 'desc' ? ' ↓' : ' ↑') : '';
          const anchoFinal = width || _anchoTextoLargoPorDefecto(fk);
          return `<th class="sortable-th${active?' active':''}" data-sort-field="${fk}"${anchoFinal?` style="width:${anchoFinal};"`:''}>${l}${arrow}</th>`;
        }).join('')}<th style="text-align:right;">Acciones</th></tr></thead>
        <tbody>${rows}</tbody>
      </table>
    </div>${list.length > listaVisible.length ? `
    <div class="paginacion-tabla">Mostrando <b>${listaVisible.length}</b> de <b>${list.length}</b>
      <button class="btn btn-ghost btn-sm" data-mostrar-mas="${key}">Mostrar ${Math.min(300, list.length - listaVisible.length)} más</button>
      <button class="btn btn-ghost btn-sm" data-mostrar-todos="${key}">Mostrar todos</button>
    </div>` : ''}` : `
    <div class="table-wrap">
      <div class="empty-state">
        <div class="es-icon">${m.icon}</div>
        <div class="es-title">${q? 'Sin resultados' : 'Todavía no hay registros'}</div>
        <div>${q? 'Prueba con otro término de búsqueda.' : `Añade el primer ${m.singular.toLowerCase()} con el botón "Nuevo".`}</div>
      </div>
    </div>`;

  return { list, tableHtml, key };
}

/* Vuelve a pintar solo la tabla + contador (usado al escribir en el buscador),
   sin tocar el <input> de búsqueda para no perder el foco ni el cursor. */
/* Añade una barra de scroll horizontal ARRIBA de cada tabla ancha, además de
   la que el navegador ya pone abajo — así, si hay muchas filas, no hace
   falta bajar hasta el final para poder desplazarse hacia los lados. Las
   dos barras van sincronizadas entre sí. */
function wireTopScrollbars(container){
  container.querySelectorAll('.table-wrap').forEach(wrap=>{
    if(wrap.dataset.topScrollWired) return;
    const table = wrap.querySelector('table');
    if(!table) return;
    if(table.scrollWidth <= wrap.clientWidth + 4) return; // no hace falta si no hay scroll
    const topBar = document.createElement('div');
    topBar.className = 'table-scroll-top';
    const spacer = document.createElement('div');
    spacer.style.width = table.scrollWidth + 'px';
    topBar.appendChild(spacer);
    wrap.parentNode.insertBefore(topBar, wrap);
    let syncing = false;
    topBar.addEventListener('scroll', ()=>{ if(syncing) return; syncing=true; wrap.scrollLeft = topBar.scrollLeft; syncing=false; });
    wrap.addEventListener('scroll', ()=>{ if(syncing) return; syncing=true; topBar.scrollLeft = wrap.scrollLeft; syncing=false; });
    wrap.dataset.topScrollWired = '1';
  });
}

/* Buscador dentro de "Documento original" (Ciclo de Vida Hardware): resalta
   todas las coincidencias del texto escrito (p.ej. un modelo) dentro del
   documento completo, sin quitar el resto del texto — solo lo marca y
   permite saltar de una coincidencia a la siguiente/anterior. */
let _ciclovidaDocMatches = [];
let _ciclovidaDocMatchIdx = -1;
function _ciclovidaDocLimpiarResaltado(){
  const doc = document.getElementById('ciclovida-doc');
  if(!doc) return;
  doc.querySelectorAll('mark.doc-search-hit').forEach(m=>{
    const parent = m.parentNode;
    if(!parent) return;
    parent.replaceChild(document.createTextNode(m.textContent), m);
    parent.normalize();
  });
  _ciclovidaDocMatches = [];
  _ciclovidaDocMatchIdx = -1;
}
function _ciclovidaDocBuscar(termino){
  _ciclovidaDocLimpiarResaltado();
  const doc = document.getElementById('ciclovida-doc');
  if(!doc || !termino || !termino.trim()) return [];
  let t = termino.trim();
  let matches = _ciclovidaDocBuscarExacto(doc, t);
  // Si no aparece tal cual, y el texto trae una aclaración entre
  // paréntesis — p.ej. "Cambium/Motorola PTP 58600 (PTP 600 family)" — se
  // reintenta sin esa parte. Esas aclaraciones suelen añadirse al
  // registro de Ciclo de Vida para que quede más claro, pero el documento
  // original casi nunca las repite tal cual, así que buscar la frase
  // completa fallaba aunque el modelo sí estuviera en el documento.
  if(!matches.length && /\([^)]*\)/.test(t)){
    const sinParentesis = t.replace(/\s*\([^)]*\)\s*/g, ' ').replace(/\s+/g,' ').trim();
    if(sinParentesis && sinParentesis !== t){
      matches = _ciclovidaDocBuscarExacto(doc, sinParentesis);
    }
  }
  _ciclovidaDocMatches = matches;
  return matches;
}
/* Resalta todas las apariciones literales (sin distinguir mayúsculas) de
   "termino" dentro del documento y devuelve los <mark> creados. Separado
   de _ciclovidaDocBuscar para poder reintentar con un texto distinto
   (p.ej. sin paréntesis) sin duplicar la lógica de recorrido/resaltado. */
function _ciclovidaDocBuscarExacto(doc, t){
  const tLower = t.toLowerCase();
  const walker = document.createTreeWalker(doc, NodeFilter.SHOW_TEXT, null);
  const textNodes = [];
  let node;
  while((node = walker.nextNode())) textNodes.push(node);
  const matches = [];
  textNodes.forEach(textNode=>{
    const text = textNode.nodeValue;
    const lower = text.toLowerCase();
    if(lower.indexOf(tLower) === -1) return;
    const frag = document.createDocumentFragment();
    let cursor = 0, idx = lower.indexOf(tLower);
    while(idx !== -1){
      frag.appendChild(document.createTextNode(text.slice(cursor, idx)));
      const mark = document.createElement('mark');
      mark.className = 'doc-search-hit';
      mark.textContent = text.slice(idx, idx + t.length);
      frag.appendChild(mark);
      matches.push(mark);
      cursor = idx + t.length;
      idx = lower.indexOf(tLower, cursor);
    }
    frag.appendChild(document.createTextNode(text.slice(cursor)));
    textNode.parentNode.replaceChild(frag, textNode);
  });
  return matches;
}
function _ciclovidaDocIrA(i){
  if(!_ciclovidaDocMatches.length) return;
  if(_ciclovidaDocMatchIdx >= 0 && _ciclovidaDocMatches[_ciclovidaDocMatchIdx]){
    _ciclovidaDocMatches[_ciclovidaDocMatchIdx].classList.remove('active');
  }
  _ciclovidaDocMatchIdx = ((i % _ciclovidaDocMatches.length) + _ciclovidaDocMatches.length) % _ciclovidaDocMatches.length;
  const mark = _ciclovidaDocMatches[_ciclovidaDocMatchIdx];
  mark.classList.add('active');
  mark.scrollIntoView({ block: 'center', behavior: 'smooth' });
  const count = document.getElementById('ciclovida-doc-count');
  if(count) count.textContent = `${_ciclovidaDocMatchIdx+1} de ${_ciclovidaDocMatches.length}`;
}
/* Deja que el usuario suba un .docx nuevo para reemplazar el documento
   original de Ciclo de Vida Hardware, sin tener que tocar el código. Se
   convierte en el propio navegador (con la librería mammoth.js) y se
   guarda como dato normal — así viaja con el resto de la app (carpeta
   compartida, servidor, copia de seguridad...), sin quedar fijado dentro
   del .html. */
/* Recorre el HTML convertido del documento y extrae los equipos de sus
   tablas, para poder actualizar la lista automáticamente al subir un
   documento nuevo. Cada tabla puede tener las columnas en un orden
   distinto (el documento original ya las tiene así, según la sección),
   así que se detecta cada columna por su TEXTO de cabecera, no por su
   posición. La "Ubicación / Nodo" no suele venir en la tabla — se coge
   del título de sección (h1/h2) más cercano que haya justo antes.
   Devuelve una lista de objetos parecidos a un registro de Ciclo de Vida
   (sin id, sin Estado de renovación ni Prioridad — eso se decide aparte). */
function _parseCiclovidaTablesFromDoc(htmlDoc){
  const contenedor = document.createElement('div');
  contenedor.innerHTML = htmlDoc;
  const MAPA_COLUMNAS = [
    { campo:'nombre', pistas:['activo'] },
    { campo:'modelo', pistas:['modelo'] },
    { campo:'cantidad', pistas:['ud.', 'ud', 'unidades'] },
    { campo:'funcion', pistas:['función', 'funcion'] },
    { campo:'estadoLifecycle', pistas:['estado de lifecycle', 'lifecycle'] },
    { campo:'observaciones', pistas:['observación', 'observacion'] },
    { campo:'horizonte', pistas:['horizonte'] },
  ];
  function normalizaCabecera(s){ return String(s||'').trim().toLowerCase().replace(/\s+/g,' '); }
  function detectaColumnas(filaCabecera){
    const celdas = [...filaCabecera.querySelectorAll('th,td')].map(td=>normalizaCabecera(td.textContent));
    const mapa = {}; // índice de columna -> campo
    celdas.forEach((texto, idx)=>{
      const encontrado = MAPA_COLUMNAS.find(c=> c.pistas.some(p=> texto.includes(p)));
      if(encontrado) mapa[idx] = encontrado.campo;
    });
    // Solo se considera una tabla de equipos si al menos reconoce "Activo"
    // y "Modelo" — si no, es otra tabla (metadatos, criterio clave...).
    const camposReconocidos = Object.values(mapa);
    if(camposReconocidos.includes('nombre') && camposReconocidos.includes('modelo')) return mapa;
    return null;
  }
  function normalizaHorizonte(txt){
    const t = normalizaCabecera(txt);
    if(t.startsWith('reserva')) return 'Reserva de contingencia';
    if(t.startsWith('revisar')) return 'Revisar 2028-29';
    if(t.includes('/')) return txt.split('/')[0].trim();
    return txt.trim();
  }

  const equipos = [];
  let ubicacionActual = '';
  contenedor.querySelectorAll('h1, h2, table').forEach(el=>{
    if(el.tagName === 'H1' || el.tagName === 'H2'){
      // Quita numeración tipo "4.3." delante del título de sección.
      ubicacionActual = el.textContent.replace(/^\s*[\d.]+\s*/, '').trim();
      return;
    }
    // el.tagName === 'TABLE'
    const filas = [...el.querySelectorAll('tr')];
    if(!filas.length) return;
    const mapa = detectaColumnas(filas[0]);
    if(!mapa) return; // no es una tabla de equipos reconocible
    filas.slice(1).forEach(fila=>{
      const celdas = [...fila.querySelectorAll('td,th')];
      if(!celdas.length) return;
      const equipo = { ubicacion: ubicacionActual };
      Object.entries(mapa).forEach(([idx, campo])=>{
        const texto = (celdas[idx] && celdas[idx].textContent || '').trim();
        if(campo === 'cantidad') equipo.cantidad = parseInt(texto, 10) || 1;
        else if(campo === 'horizonte') equipo.horizonte = normalizaHorizonte(texto);
        else equipo[campo] = texto;
      });
      if(equipo.nombre && equipo.modelo) equipos.push(equipo);
    });
  });
  return equipos;
}
/* Combina los equipos leídos del documento nuevo con la lista de Ciclo de
   Vida que ya había: si un equipo YA existe (mismo Activo+Modelo+Ubicación,
   igual que "Eliminar duplicados"), se actualizan sus datos del documento
   pero se CONSERVA lo que ya se hubiera puesto a mano (Estado de
   renovación, Prioridad, Responsable, Fecha límite, Acción recomendada) —
   así no se pierde el seguimiento ya hecho. Los equipos nuevos se añaden
   con Prioridad calculada a partir del Horizonte, igual que en la
   importación original. */
async function actualizarListaCiclovidaDesdeDocumento(equiposDelDocumento){
  const HOR_TO_PRIO = {
    '2026-27':'Alta', '2027-28':'Media-alta', '2028-29':'Media', '2030-31':'Alta',
    'Reserva de contingencia':'Reserva de contingencia', 'Revisar 2028-29':'Seguimiento',
    'Sin urgencia':'Seguimiento', 'Sin previsión':'Sin previsión', 'Retirada':'Sin previsión',
  };
  const listaActual = await getList('ciclovida');
  const firma = e => [_normNombreProducto(e.nombre), _normNombreProducto(e.modelo), _normNombreProducto(e.ubicacion)].join('¦');
  const porFirma = {};
  listaActual.forEach(r=> porFirma[firma(r)] = r);

  let actualizados = 0, nuevos = 0;
  equiposDelDocumento.forEach(eq=>{
    const f = firma(eq);
    const existente = porFirma[f];
    if(existente){
      existente.modelo = eq.modelo || existente.modelo;
      existente.cantidad = eq.cantidad || existente.cantidad;
      existente.funcion = eq.funcion || existente.funcion;
      existente.estadoLifecycle = eq.estadoLifecycle || existente.estadoLifecycle;
      existente.horizonte = eq.horizonte || existente.horizonte;
      existente.observaciones = eq.observaciones || existente.observaciones;
      actualizados++;
    } else {
      const nuevo = {
        id: uid(),
        nombre: eq.nombre, modelo: eq.modelo, ubicacion: eq.ubicacion,
        cantidad: eq.cantidad || 1, funcion: eq.funcion || '',
        estadoLifecycle: eq.estadoLifecycle || '', horizonte: eq.horizonte || '',
        observaciones: eq.observaciones || '',
        prioridad: HOR_TO_PRIO[eq.horizonte] || '',
        estadoRenovacion: 'Pendiente',
        categoria:'', fabricante:'', fechaLimite:'', responsable:'', accionRecomendada:'',
      };
      listaActual.push(nuevo);
      porFirma[f] = nuevo;
      nuevos++;
    }
  });

  if(!actualizados && !nuevos) return { actualizados:0, nuevos:0 };
  await saveList('ciclovida', listaActual);
  return { actualizados, nuevos };
}
function wireCiclovidaDocUpload(){
  const btn = document.getElementById('ciclovida-doc-upload-btn');
  const input = document.getElementById('ciclovida-doc-upload-input');
  if(!btn || !input) return;
  btn.addEventListener('click', ()=> input.click());
  input.addEventListener('change', async ()=>{
    const file = input.files && input.files[0];
    input.value = '';
    if(!file) return;
    if(typeof mammoth === 'undefined'){
      toast('⚠️ No se pudo cargar el conversor de Word (revisa tu conexión a internet) — inténtalo de nuevo en unos segundos.', '⚠️', 7000);
      return;
    }
    const ok = await askYesNo(
      '📤 Subir documento nuevo',
      `Vas a reemplazar el documento actual por "${esc(file.name)}". El documento viejo no se recupera después (aunque queda una copia de seguridad de los datos, como siempre). ¿Continuar?`,
      'Sí, reemplazar', 'Cancelar'
    );
    if(!ok) return;
    try{
      toast('Convirtiendo el documento…');
      const arrayBuffer = await file.arrayBuffer();
      const resultado = await mammoth.convertToHtml({ arrayBuffer });
      let htmlProcesado = resultado.value.replace(/<table>[\s\S]*?<\/table>/g, m0 => `<div class="table-scroll">${m0}</div>`);
      const savedOk = await saveList('ciclovida_doc', [{ id:'doc', html: htmlProcesado, nombreArchivo: file.name, actualizado: new Date().toISOString() }]);
      if(!savedOk) return;
      toast('✓ Documento actualizado');
      _ciclovidaDocPlainTextCache = null; // para que el buscador global (Ctrl+K) recoja el documento nuevo

      // Se intenta leer también las tablas de equipos del documento nuevo,
      // para ofrecer actualizar la lista con lo que se encuentre.
      const equiposDetectados = _parseCiclovidaTablesFromDoc(resultado.value);
      if(equiposDetectados.length){
        const actualizarTambien = await askYesNo(
          '📋 Actualizar también la lista de equipos',
          `Se han detectado ${equiposDetectados.length} equipo${equiposDetectados.length===1?'':'s'} en las tablas del documento nuevo. ¿Actualizar la lista de Ciclo de Vida con estos datos? Los que ya existan se actualizarán (Modelo, Horizonte, etc.) sin tocar el Estado de renovación ni la Prioridad que ya tuvieras puestos; los que no existan se añadirán nuevos.`,
          'Sí, actualizar la lista', 'No, solo el documento'
        );
        if(actualizarTambien){
          const { actualizados, nuevos } = await actualizarListaCiclovidaDesdeDocumento(equiposDetectados);
          toast(`✓ Lista actualizada: ${actualizados} equipo${actualizados===1?'':'s'} actualizado${actualizados===1?'':'s'}, ${nuevos} nuevo${nuevos===1?'':'s'}`, '✓', 7000);
        }
      }
      renderModulePage('ciclovida');
    }catch(e){
      toast('⚠️ No se pudo convertir ese archivo — comprueba que es un .docx válido.', '⚠️', 6000);
    }
  });
}
/* Flechas fijas arriba/abajo del documento original (Ciclo de Vida) para
   no tener que ir a buscar la barra de desplazamiento en documentos largos
   — al mantener el ratón encima, el documento se desplaza solo mientras
   siga encima (más rápido cuanto más tiempo se mantiene), y se para en
   cuanto se retira el ratón. Las flechas en sí no se mueven, están fijas
   en la pantalla. */
// wireDocScrollArrows() se llama cada vez que se (re)pinta la página de Ciclo
// de Vida (cambiar de pestaña Lista/Documento, refrescar, etc.), así que los
// listeners en window NO pueden volver a registrarse en cada llamada — antes
// se acumulaban sin límite (uno nuevo por cada visita a la pestaña, nunca se
// quitaban los viejos). Ahora los 3 listeners globales se registran una única
// vez y siempre delegan en la instancia "activa" más reciente.
let _docScrollArrowsGlobalWired = false;
let _docScrollArrowsCurrentStop = null;
function wireDocScrollArrows(){
  const wrap = document.getElementById('ciclovida-doc-wrap');
  const up = document.getElementById('ciclovida-doc-scroll-up');
  const down = document.getElementById('ciclovida-doc-scroll-down');
  if(!wrap || !up || !down) return;
  let intervalo = null;
  let velocidad = 4;
  function empezar(direccion){
    parar();
    velocidad = 4;
    intervalo = setInterval(()=>{
      wrap.scrollTop += direccion * velocidad;
      if(velocidad < 22) velocidad += 0.6; // se acelera un poco cuanto más tiempo se mantiene
    }, 16);
  }
  function parar(){
    if(intervalo){ clearInterval(intervalo); intervalo = null; }
  }
  _docScrollArrowsCurrentStop = parar;
  // Se mueve manteniendo pulsado el botón izquierdo del ratón encima de la
  // flecha (no basta con pasar por encima) — y también con toque mantenido
  // en pantallas táctiles.
  [[up,-1],[down,1]].forEach(([btn,dir])=>{
    btn.addEventListener('mousedown', (e)=>{ if(e.button===0){ e.preventDefault(); empezar(dir); } });
    btn.addEventListener('touchstart', (e)=>{ e.preventDefault(); empezar(dir); }, {passive:false});
  });
  if(!_docScrollArrowsGlobalWired){
    _docScrollArrowsGlobalWired = true;
    const pararActivo = ()=>{ if(_docScrollArrowsCurrentStop) _docScrollArrowsCurrentStop(); };
    window.addEventListener('mouseup', pararActivo);
    window.addEventListener('touchend', pararActivo);
    // Si se cambia de pestaña/página mientras se mantenía pulsado, se corta el
    // scroll para que no se quede corriendo de fondo sin sentido.
    window.addEventListener('blur', pararActivo);
  }
}
/* Mismas flechas de scroll (arriba/abajo) que ya había en el Documento
   original de Ciclo de Vida, pero reutilizadas para CUALQUIER tabla de la
   app — Inventario, Vehículos, Fibra... Mueven el scroll de la propia
   página (.content), que es quien se desplaza verticalmente cuando la
   tabla tiene muchas filas. Se conectan una sola vez al arrancar. */
function wireGlobalTableScrollArrows(){
  const up = document.getElementById('table-scroll-up');
  const down = document.getElementById('table-scroll-down');
  if(!up || !down) return;
  let intervalo = null;
  let velocidad = 4;
  function empezar(direccion){
    parar();
    const wrap = document.querySelector('#content .table-wrap');
    if(!wrap) return;
    velocidad = 4;
    intervalo = setInterval(()=>{
      wrap.scrollTop += direccion * velocidad;
      if(velocidad < 22) velocidad += 0.6;
    }, 16);
  }
  function parar(){
    if(intervalo){ clearInterval(intervalo); intervalo = null; }
  }
  // Se mueve manteniendo pulsado el botón izquierdo del ratón encima de la
  // flecha (no basta con pasar por encima) — y también con toque mantenido
  // en pantallas táctiles.
  [[up,-1],[down,1]].forEach(([btn,dir])=>{
    btn.addEventListener('mousedown', (e)=>{ if(e.button===0){ e.preventDefault(); empezar(dir); } });
    btn.addEventListener('touchstart', (e)=>{ e.preventDefault(); empezar(dir); }, {passive:false});
    btn.addEventListener('click', (e)=> e.preventDefault());
  });
  window.addEventListener('mouseup', parar);
  window.addEventListener('touchend', parar);
  window.addEventListener('blur', parar);
}
/* Muestra u oculta las flechas globales según si la página actual tiene
   alguna tabla — se llama después de cada render de página/módulo. */
function actualizarVisibilidadFlechasTabla(){
  const up = document.getElementById('table-scroll-up');
  const down = document.getElementById('table-scroll-down');
  if(!up || !down) return;
  const hay = !!document.querySelector('#content .table-wrap');
  up.style.display = hay ? 'flex' : 'none';
  down.style.display = hay ? 'flex' : 'none';
}
function wireCiclovidaDocSearch(){
  const input = document.getElementById('ciclovida-doc-search');
  if(!input) return;
  const btnPrev = document.getElementById('ciclovida-doc-prev');
  const btnNext = document.getElementById('ciclovida-doc-next');
  const count = document.getElementById('ciclovida-doc-count');
  let debounce = null;
  input.addEventListener('input', ()=>{
    clearTimeout(debounce);
    debounce = setTimeout(()=>{
      const matches = _ciclovidaDocBuscar(input.value);
      btnPrev.disabled = btnNext.disabled = !matches.length;
      if(matches.length){
        count.textContent = `0 de ${matches.length}`;
        _ciclovidaDocIrA(0);
      } else {
        count.textContent = input.value.trim() ? 'Sin coincidencias' : '';
      }
    }, 200);
  });
  input.addEventListener('keydown', e=>{
    if(e.key === 'Enter'){
      e.preventDefault();
      if(_ciclovidaDocMatches.length) _ciclovidaDocIrA(_ciclovidaDocMatchIdx + (e.shiftKey ? -1 : 1));
    }
  });
  btnNext.addEventListener('click', ()=> _ciclovidaDocIrA(_ciclovidaDocMatchIdx + 1));
  btnPrev.addEventListener('click', ()=> _ciclovidaDocIrA(_ciclovidaDocMatchIdx - 1));
}
async function buildCiclovidaKpiHtml(){
  const todos = await getList('ciclovida');
  const porHorizonte = {};
  todos.forEach(it=>{
    const h = String(it.horizonte||'').trim() || 'Sin horizonte';
    porHorizonte[h] = (porHorizonte[h]||0) + 1;
  });
  const ordenHor = ['2026-27','2027-28','2028-29','2030-31'];
  const horDestacados = ordenHor.filter(h=>porHorizonte[h]).map(h=>[h, porHorizonte[h]]);
  const colorHor = {'2026-27':'#E11D48','2027-28':'#D97706','2028-29':'#4F46E5','2030-31':'#D97706'};

  const porEstado = {Pendiente:0, Presupuestado:0, 'En curso':0, Completado:0, Descartado:0};
  todos.forEach(it=>{ const e = it.estadoRenovacion || 'Pendiente'; porEstado[e] = (porEstado[e]||0) + 1; });
  const colorEstado = {Pendiente:'#E11D48', Presupuestado:'#D97706', 'En curso':'#4F46E5', Completado:'#059669', Descartado:'#9CA3AF'};

  return `<div class="kpi-strip" style="margin-bottom:14px;">
    ${horDestacados.map(([h,n])=>`
      <div class="kpi-card">
        <div class="kpi-value" style="color:${colorHor[h]||'var(--text)'};">${n}</div>
        <div class="kpi-label">Horizonte ${esc(h)}</div>
      </div>`).join('')}
    ${Object.entries(porEstado).filter(([,n])=>n>0).map(([e,n])=>`
      <div class="kpi-card">
        <div class="kpi-value" style="color:${colorEstado[e]};">${n}</div>
        <div class="kpi-label">${esc(e)}</div>
      </div>`).join('')}
  </div>`;
}
async function refreshModuleTable(key){
  const area = document.getElementById('mod-table-area');
  // Guarda dónde estaba desplazada la tabla (scroll interno de .table-wrap)
  // antes de reconstruirla, para devolver el scroll ahí después — si no,
  // al guardar una edición la tabla entera vuelve arriba y hay que bajar
  // otra vez a buscar la fila que se acaba de editar.
  const wrapAntes = area ? area.querySelector('.table-wrap') : null;
  const scrollGuardado = wrapAntes ? wrapAntes.scrollTop : 0;
  const { list, tableHtml } = await buildModuleTableHtml(key);
  if(!area) return;
  const kpiHtmlCiclo = key==='ciclovida' ? await buildCiclovidaKpiHtml() : '';
  const leyendaHtml = key==='ciclovida' ? `<div style="display:flex;gap:18px;align-items:center;font-size:12.5px;color:var(--text-dim);margin-bottom:10px;padding:8px 12px;background:var(--card-bg);border:1px solid var(--border);border-radius:8px;">
    <b style="color:var(--text);">Leyenda del modelo:</b>
    <span>🟢 <span style="color:#059669;">Ya hay stock de ese modelo en Inventario (ADTI o ISP)</span></span>
    <span>🔴 <span style="color:#E11D48;">No se ha encontrado ese modelo en ningún inventario</span></span>
  </div>` : '';
  area.innerHTML = kpiHtmlCiclo + leyendaHtml + tableHtml;
  const wrapDespues = area.querySelector('.table-wrap');
  if(wrapDespues && scrollGuardado) wrapDespues.scrollTop = scrollGuardado;
  const pill = document.getElementById('mod-count-pill');
  if(pill) pill.textContent = `${list.length} ${list.length===1?'registro':'registros'}`;
  area.querySelectorAll('[data-edit]').forEach(b=> b.addEventListener('click', ()=> openForm(key, b.dataset.edit)));
  area.querySelectorAll('[data-row-menu-key]').forEach(b=> b.addEventListener('click', (e)=>{ e.stopPropagation(); toggleRowActionsMenu(b); }));
  area.querySelectorAll('[data-goto-producto]').forEach(el=> el.addEventListener('click', e=>{
    e.stopPropagation();
    const modulo = (esInventarioKey(el.dataset.gotoProductoModulo) ? el.dataset.gotoProductoModulo : 'inventario');
    abrirAccionesProductoDesdeCiclovida(el.dataset.gotoProducto, modulo, el.dataset.gotoProductoTermino, el.dataset.gotoProductoBuscar);
  }));
  area.querySelectorAll('[data-albaran-preview]').forEach(b=> b.addEventListener('click', ()=> openAlbaranPreviewModal(b.dataset.albaranPreview)));
  area.querySelectorAll('[data-buscar-montaje]').forEach(b=> b.addEventListener('click', ()=> buscarManualMontaje(b.dataset.buscarMontaje)));
  area.querySelectorAll('[data-buscar-video]').forEach(b=> b.addEventListener('click', ()=> buscarVideoInstalacion(b.dataset.buscarVideo)));
  area.querySelectorAll('[data-del]').forEach(b=> b.addEventListener('click', ()=> confirmDelete(key, b.dataset.del)));
  area.querySelectorAll('[data-revert]').forEach(b=> b.addEventListener('click', ()=> confirmToggleRevert(key, b.dataset.revert, true)));
  area.querySelectorAll('[data-reapply]').forEach(b=> b.addEventListener('click', ()=> confirmToggleRevert(key, b.dataset.reapply, false)));
  area.querySelectorAll('[data-sort-field]').forEach(th=> th.addEventListener('click', ()=> toggleModuleSort(key, th.dataset.sortField)));
  wireTopScrollbars(area);
  actualizarVisibilidadFlechasTabla();
}

/* Cambia la columna por la que se ordena la tabla al hacer clic en una
   cabecera. Un clic ordena de menor a mayor (A-Z, fecha más antigua primero);
   otro clic sobre la misma columna lo invierte (Z-A, fecha más reciente
   primero), y así sucesivamente. */
function toggleModuleSort(key, field){
  const m = MODULES[key];
  const actual = moduleSortState[key] || { field: m && m.sort, dir: 'asc' };
  const dir = (actual.field === field && actual.dir === 'asc') ? 'desc' : 'asc';
  moduleSortState[key] = { field, dir };
  delete moduleLimit[key];
  refreshModuleTable(key);
}

/* Convierte una fecha (2026-12-11, 2026-12-11T10:30 o 11/12/2026) en un número
   comparable; devuelve null si el valor no es una fecha. */
function _fechaComoNumero(v){
  if(typeof v !== 'string') return null;
  let m = v.match(/^(\d{4})-(\d{2})-(\d{2})(?:[T ](\d{2}):(\d{2}))?/);
  if(m) return Date.UTC(+m[1], +m[2]-1, +m[3], +(m[4]||0), +(m[5]||0));
  m = v.trim().match(/^(\d{1,2})[\/\-.](\d{1,2})[\/\-.](\d{4})$/);
  if(m) return Date.UTC(+m[3], +m[2]-1, +m[1]);
  return null;
}

async function getCiclovidaDocHtml(){
  try{
    const stored = await getList('ciclovida_doc');
    if(stored && stored[0] && stored[0].html) return stored[0].html;
  }catch(e){ /* si falla la lectura, se usa el documento de siempre */ }
  return CICLOVIDA_DOC_HTML;
}
async function renderModulePage(key){
  const m = MODULES[key];
  const c = document.getElementById('content');
  c.innerHTML = '<div class="empty-note">Cargando…</div>';
  const { list, tableHtml } = await buildModuleTableHtml(key);
  const ciclovidaDocHtml = (key === 'ciclovida' && ciclovidaVista === 'documento') ? await getCiclovidaDocHtml() : '';
  const fibraMatrizHtml = (key === 'fibra' && fibraVista === 'matriz') ? await renderFibraMatrizContenido() : '';
  const fibraListaHtml = (key === 'fibra' && fibraVista === 'lista') ? await renderListaLatiguillosContenido() : '';
  const pigtailsMatrizHtml = (key === 'pigtails' && pigtailsVista === 'matriz') ? await renderPigtailsMatrizContenido() : '';
  const pigtailsListaHtml = (key === 'pigtails' && pigtailsVista === 'lista') ? await renderListaPigtailsContenido() : '';
  const cablesRedMatrizHtml = (key === 'cablesred' && cablesRedVista === 'matriz') ? await renderCablesRedMatrizContenido() : '';
  const cablesRedListaHtml = (key === 'cablesred' && cablesRedVista === 'lista') ? await renderListaCablesRedContenido() : '';
  let inventarioFaltantesHtml = '';
  if(esInventarioKey(key)){
    const todosInv = await getList(key);
    const sinCategoria = todosInv.filter(p=>!String(p.categoria||'').trim()).length;
    const sinUbicacion = todosInv.filter(p=>!String(p.ubicacion||'').trim()).length;
    const sinModelo = todosInv.filter(p=>!String(p.modelo||'').trim()).length;
    if(sinCategoria || sinUbicacion || sinModelo){
      inventarioFaltantesHtml = `<div class="kpi-strip" style="margin-bottom:14px;">
        ${sinCategoria?`<div class="kpi-card"><div class="kpi-value" style="color:#D97706;">${sinCategoria}</div><div class="kpi-label">Sin categoría</div></div>`:''}
        ${sinUbicacion?`<div class="kpi-card"><div class="kpi-value" style="color:#D97706;">${sinUbicacion}</div><div class="kpi-label">Sin ubicación</div></div>`:''}
        ${sinModelo?`<div class="kpi-card"><div class="kpi-value" style="color:#D97706;">${sinModelo}</div><div class="kpi-label">Sin modelo</div></div>`:''}
      </div>`;
    }
  }
  let ciclovidaKpiHtml = key === 'ciclovida' ? await buildCiclovidaKpiHtml() : '';

  const invExportHtml = (esInventarioKey(key)) ? `
      <div style="position:relative;">
        <button class="icon-btn" id="inv-export-btn" title="Exportar a Excel / PDF" style="width:36px;height:36px;font-size:15px;" onclick="toggleInvExportMenu()">📊</button>
        <div class="dropdown-menu" id="inv-export-menu">
          <div class="dropdown-title">Excel</div>
          <button onclick="exportInventarioExcel('${key}')">📗 Inventario completo (.xlsx)</button>
          <button onclick="exportInventarioExcelPorCategoria('${key}')">📗 Por categoría (una hoja c/u)</button>
          <div class="dropdown-title">PDF</div>
          <button onclick="exportInventarioPDF('${key}')">📄 Inventario completo (.pdf)</button>
          <button onclick="exportInventarioPDFPorCategoria('${key}')">📄 Por categoría (una sección c/u)</button>
        </div>
      </div>` : (key === 'ciclovida' ? `
      <div style="position:relative;">
        <button class="icon-btn" id="inv-export-btn" title="Exportar a Excel / PDF" style="width:36px;height:36px;font-size:15px;" onclick="toggleInvExportMenu()">📊</button>
        <div class="dropdown-menu" id="inv-export-menu">
          <div class="dropdown-title">Excel</div>
          <button onclick="exportCiclovidaExcel()">📗 Lista completa (.xlsx)</button>
          <button onclick="exportCiclovidaExcelPorHorizonte()">📗 Por horizonte (una hoja c/u)</button>
          <div class="dropdown-title">PDF</div>
          <button onclick="exportCiclovidaPDF()">📄 Lista completa (.pdf)</button>
          <button onclick="exportCiclovidaPDFPorHorizonte()">📄 Por horizonte (una sección c/u)</button>
        </div>
      </div>` : (key === 'vehiculos' ? `
      <div style="position:relative;">
        <button class="icon-btn" id="inv-export-btn" title="Exportar a Excel / PDF" style="width:36px;height:36px;font-size:15px;" onclick="toggleInvExportMenu()">📊</button>
        <div class="dropdown-menu" id="inv-export-menu">
          <button onclick="exportVehiculosExcel()">📗 Excel (.xlsx)</button>
          <button onclick="exportVehiculosPDF()">📄 PDF</button>
        </div>
      </div>` : ''));

  let invCategoryFilterHtml = '';
  let invRecepcionFilterHtml = '';
  if(esInventarioKey(key)){
    const fullList = await getList(key);
    // Se agrupan las categorías sin distinguir mayúsculas/minúsculas (antes
    // "Router" y "router" salían como dos categorías distintas), se
    // muestran en minúsculas y ordenadas alfabéticamente.
    const catCounts = new Map();
    fullList.forEach(it=>{
      const raw = String(it.categoria||'').trim();
      if(!raw) return;
      const norm = raw.toLowerCase();
      catCounts.set(norm, (catCounts.get(norm)||0) + 1);
    });
    const cats = [...catCounts.keys()].sort((a,b)=>a.localeCompare(b,'es'));
    const sinCatCount = fullList.filter(it=>!String(it.categoria||'').trim()).length;
    const opts = cats.map(c=>`<option value="${esc(c)}" ${inventarioCategoryFilter[key]===c?'selected':''}>${esc(c)}</option>`).join('');
    invCategoryFilterHtml = `
      <select id="inv-cat-filter" class="count-pill" style="font-family:var(--font-body);font-weight:600;cursor:pointer;">
        <option value="">Todas las categorías</option>
        ${opts}
        ${sinCatCount ? `<option value="__sin__" ${inventarioCategoryFilter[key]==='__sin__'?'selected':''}>Sin categoría (${sinCatCount})</option>` : ''}
      </select>`;
    const recepCount = fullList.filter(it=>esUbicacionRecepcion(it.ubicacion)).length;
    if(recepCount || inventarioRecepcionFilter[key]){
      invRecepcionFilterHtml = `<button class="icon-btn${inventarioRecepcionFilter[key]?' active-filter':''}" id="inv-recep-filter" title="Ver solo Recepción" style="width:auto;padding:0 12px;height:36px;font-size:12.5px;font-weight:700;gap:6px;">📥 Recepción (${recepCount})</button>`;
    }
  }
  let ciclovidaFiltersHtml = '';
  if(key === 'ciclovida'){
    const fullList = await getList(key);
    const horizontesOrden = ['2026-27','2027-28','2028-29','2030-31','Reserva de contingencia','Revisar 2028-29','Sin urgencia','Sin previsión','Retirada'];
    const horizontesPresentes = [...new Set(fullList.map(it=>String(it.horizonte||'').trim()).filter(Boolean))];
    const horizontesOrdenados = horizontesOrden.filter(h=>horizontesPresentes.includes(h)).concat(horizontesPresentes.filter(h=>!horizontesOrden.includes(h)).sort((a,b)=>a.localeCompare(b,'es')));
    const optsHor = horizontesOrdenados.map(h=>{
      const n = fullList.filter(it=>String(it.horizonte||'')===h).length;
      return `<option value="${esc(h)}" ${ciclovidaHorizonteFilter===h?'selected':''}>${esc(h)} (${n})</option>`;
    }).join('');
    const estados = ['Pendiente','Presupuestado','En curso','Completado','Descartado'];
    const optsEstado = estados.map(e=>{
      const n = fullList.filter(it=>(it.estadoRenovacion||'Pendiente')===e).length;
      return n ? `<option value="${esc(e)}" ${ciclovidaEstadoFilter===e?'selected':''}>${esc(e)} (${n})</option>` : '';
    }).join('');
    ciclovidaFiltersHtml = `
      <select id="ciclovida-hor-filter" class="count-pill" style="font-family:var(--font-body);font-weight:600;cursor:pointer;">
        <option value="">Todos los horizontes</option>
        ${optsHor}
      </select>
      <select id="ciclovida-estado-filter" class="count-pill" style="font-family:var(--font-body);font-weight:600;cursor:pointer;">
        <option value="">Todos los estados</option>
        ${optsEstado}
      </select>`;
  }

  let sinEnlazarFilterHtml = '';
  if(key === 'almacen' || key === 'transportista'){
    const fullListMov = await getList(key);
    const sinEnlazarCount = fullListMov.filter(it=>!it.productoId).length;
    if(sinEnlazarCount || almacenSinEnlazarFilter[key]){
      sinEnlazarFilterHtml = `<button class="icon-btn${almacenSinEnlazarFilter[key]?' active-filter':''}" id="sin-enlazar-filter" title="Ver solo las líneas sin producto enlazado" style="width:auto;padding:0 12px;height:36px;font-size:12.5px;font-weight:700;gap:6px;">🔍 Sin enlazar (${sinEnlazarCount})</button>`;
    }
  }
  const relinkBtnHtml = (key === 'almacen' || key === 'transportista') ? `
      <button class="icon-btn" id="relink-productos-btn" title="Buscar y enlazar el producto de Inventario en las líneas que no lo tengan (por nombre)" style="width:auto;padding:0 12px;height:36px;font-size:12.5px;font-weight:700;gap:6px;">🔗 Vincular productos</button>
      <button class="icon-btn" id="extract-fecha-btn" title="Recuperar la fecha guardada como texto dentro de Notas en importaciones antiguas" style="width:auto;padding:0 12px;height:36px;font-size:12.5px;font-weight:700;gap:6px;">📅 Extraer fecha</button>
      <button class="icon-btn" id="dedup-btn" title="Eliminar registros duplicados (mismo producto, fecha y cantidad)" style="width:auto;padding:0 12px;height:36px;font-size:12.5px;font-weight:700;gap:6px;">🧹 Eliminar duplicados</button>` : '';

  c.innerHTML = `
    ${key==='ciclovida' ? `
    <div class="mod-tabs" style="display:flex;gap:8px;margin-bottom:14px;">
      <button class="btn ${ciclovidaVista==='lista'?'btn-primary':'btn-ghost'}" id="ciclovida-tab-lista">📋 Lista de equipos</button>
      <button class="btn ${ciclovidaVista==='documento'?'btn-primary':'btn-ghost'}" id="ciclovida-tab-doc">📄 Documento original</button>
    </div>` : ''}
    ${key==='fibra' ? `
    <div class="mod-tabs" style="display:flex;gap:8px;margin-bottom:14px;">
      <button class="btn ${fibraVista==='lista'?'btn-primary':'btn-ghost'}" id="fibra-tab-lista">📋 Lista de latiguillos</button>
      <button class="btn ${fibraVista==='matriz'?'btn-primary':'btn-ghost'}" id="fibra-tab-matriz">🔲 Tabla de Fibra Óptica</button>
    </div>` : ''}
    ${key==='pigtails' ? `
    <div class="mod-tabs" style="display:flex;gap:8px;margin-bottom:14px;">
      <button class="btn ${pigtailsVista==='lista'?'btn-primary':'btn-ghost'}" id="pigtails-tab-lista">📋 Lista</button>
      <button class="btn ${pigtailsVista==='matriz'?'btn-primary':'btn-ghost'}" id="pigtails-tab-matriz">🔲 Tabla por conector</button>
    </div>` : ''}
    ${key==='cablesred' ? `
    <div class="mod-tabs" style="display:flex;gap:8px;margin-bottom:14px;">
      <button class="btn ${cablesRedVista==='lista'?'btn-primary':'btn-ghost'}" id="cablesred-tab-lista">📋 Lista</button>
      <button class="btn ${cablesRedVista==='matriz'?'btn-primary':'btn-ghost'}" id="cablesred-tab-matriz">🔲 Tabla por categoría</button>
    </div>` : ''}
    ${(esInventarioKey(key)) ? inventarioFaltantesHtml : ''}
    <div class="mod-toolbar" style="${(key==='ciclovida' && ciclovidaVista==='documento') || key==='fibra' || key==='pigtails' || key==='cablesred' ? 'display:none;' : ''}">
      <div class="search-box">
        <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><circle cx="11" cy="11" r="8"/><path d="M21 21l-4.35-4.35"/></svg>
        <input id="mod-search" type="text" placeholder="Buscar ${m.label.toLowerCase()}…" value="${esc(moduleSearch[key]||'')}">
      </div>
      ${invCategoryFilterHtml}
      ${invRecepcionFilterHtml}
      ${ciclovidaFiltersHtml}
      ${sinEnlazarFilterHtml}
      ${relinkBtnHtml}
      <div class="count-pill" id="mod-count-pill">${list.length} ${list.length===1?'registro':'registros'}</div>
      <button class="icon-btn" id="mod-import" title="Importar desde JSON" style="width:36px;height:36px;font-size:15px;">⬆️</button>
      <button class="icon-btn" id="mod-export" title="Exportar a JSON" style="width:36px;height:36px;font-size:15px;">⬇️</button>
      <button class="icon-btn" id="mod-restore-bak" title="Restaurar copia de seguridad (la versión de justo antes del último guardado)" style="width:36px;height:36px;font-size:15px;">🕐</button>
      <button class="icon-btn" id="mod-print-pdf" title="Exportar a PDF claro para imprimir (todos los registros de este módulo, con foto si tiene)" style="width:36px;height:36px;font-size:15px;">🖨️</button>
      <button class="icon-btn" id="mod-print-excel" title="Exportar a Excel (mismas columnas que el PDF, sin foto)" style="width:36px;height:36px;font-size:15px;">📗</button>
      ${key==='inventario_ext' ? `<button class="icon-btn" id="mod-ext-a-base" title="Pasa a Ext · Stock Base los productos de origen Nuevo (los que no son de cliente)" style="width:auto;padding:0 12px;height:36px;font-size:12.5px;font-weight:700;">➡️ Pasar «Nuevo» a Stock Base</button>` : ''}
      ${(esInventarioKey(key)) ? `<button class="icon-btn" id="mod-refresh-inventario" title="Actualizar (recarga la tabla y el filtro de categorías)" style="width:36px;height:36px;font-size:15px;">🔄</button>
      <div style="position:relative;">
        <button class="icon-btn" id="inv-tools-btn" title="Herramientas de mantenimiento" style="width:auto;padding:0 12px;height:36px;font-size:12.5px;font-weight:700;gap:6px;" onclick="toggleInvToolsMenu()">🛠️ Herramientas</button>
        <div class="dropdown-menu" id="inv-tools-menu">
          <button id="mod-extract-modelo" title="Extraer &quot;Modelo: X&quot; de Productos/Wingest/Notas al campo Modelo">🔎 Extraer Modelo</button>
          <button id="inv-regen-codigos-btn" title="Vuelve a dar código a los productos de este inventario (los que faltan, repetidos o con otro formato, o todos), con el prefijo y las cifras que elijas">🔄 Regenerar códigos…</button>
          <button id="inv-autocodigo-btn" title="Pone código a los productos que no lo tienen, con el formato de este inventario y sin repetir ninguno">🔢 Dar código a los que no tienen</button>
          <button id="inv-cambiar-ubic-btn" title="Cambia la ubicación de varios productos a la vez: eliges cuáles (por ubicación actual o por texto) y la nueva ubicación">📍 Cambiar ubicación de varios…</button>
          <button id="inv-fix-ubicacion-btn" title="Detecta productos sin Código cuya Ubicación es en realidad un código colado ahí por error (típico de una importación con columnas cambiadas) y lo corrige">🩹 Reparar Código/Ubicación</button>
          <button id="inv-fix-nombre-btn" title="Detecta productos sin Nombre ni Código cuya Ubicación es en realidad el nombre del producto colado ahí por error, y lo corrige">🩹 Reparar Productos/Ubicación</button>
          <button id="inv-delete-ghosts-btn" title="Elimina los productos que sigan sin Nombre NI Código después de probar las dos reparaciones de arriba — típico de haber importado por error un archivo de otro módulo en Inventario">👻 Eliminar productos fantasma</button>
          <button id="inv-autocat-btn">🏷️ Autocompletar categoría</button>
          <button id="inv-autocat-umbral-btn">⚙️ Umbral de categoría (ahora: <span id="inv-autocat-umbral-valor"></span>)</button>
          <button id="inv-dedup-btn">🧹 Eliminar duplicados</button>
          <button id="inv-codrep-btn">🔢 Corregir códigos repetidos</button>
          ${EXT_KEYS.indexOf(key)===-1 ? '<button id="inv-dedup-cruzado-btn">🔀 Duplicados ADTI↔ISP</button>' : ''}
          <button id="inv-comparar-wingest-btn" title="Sube el PDF de stock de Wingest y compara las cantidades con este inventario">📄 Comparar con Wingest (PDF)</button>
        </div>
      </div>` : ''}
      ${key==='ciclovida' ? `<button class="icon-btn" id="mod-refresh-ciclovida" title="Actualizar (volver a comprobar contra Inventario ADTI/ISP)" style="width:36px;height:36px;font-size:15px;">🔄</button>
      <button class="icon-btn" id="ciclovida-dedup-btn" title="Eliminar equipos duplicados (mismo Activo, Modelo y Ubicación)" style="width:auto;padding:0 12px;height:36px;font-size:12.5px;font-weight:700;gap:6px;">🧹 Eliminar duplicados</button>` : ''}
      ${invExportHtml}
      <button class="btn btn-primary" id="mod-new">＋ Nuevo ${m.singular}</button>
    </div>
    ${(key==='ciclovida' && ciclovidaVista==='documento') ? `
    <div style="display:flex;align-items:center;gap:8px;margin-bottom:12px;flex-wrap:wrap;">
      <div class="search-box" style="flex:1;max-width:420px;">
        <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><circle cx="11" cy="11" r="8"/><path d="M21 21l-4.35-4.35"/></svg>
        <input id="ciclovida-doc-search" type="text" placeholder="Buscar un modelo dentro del documento…">
      </div>
      <button class="icon-btn" id="ciclovida-doc-prev" title="Coincidencia anterior" style="width:32px;height:32px;font-size:13px;" disabled>▲</button>
      <button class="icon-btn" id="ciclovida-doc-next" title="Siguiente coincidencia" style="width:32px;height:32px;font-size:13px;" disabled>▼</button>
      <span id="ciclovida-doc-count" style="font-size:12.5px;color:var(--text-dim);min-width:70px;"></span>
      <button class="icon-btn" id="ciclovida-doc-upload-btn" title="Subir un .docx nuevo para reemplazar este documento" style="width:auto;padding:0 12px;height:36px;font-size:12.5px;font-weight:700;gap:6px;margin-left:auto;">📤 Subir documento nuevo (.docx)</button>
      <input type="file" id="ciclovida-doc-upload-input" accept=".docx" style="display:none;">
    </div>
    <div id="ciclovida-doc-wrap">
      <div id="ciclovida-doc">${ciclovidaDocHtml}</div>
    </div>
    <button id="ciclovida-doc-scroll-up" class="doc-scroll-arrow" style="right:20px;top:calc(50% - 46px);" title="Mantén pulsado para subir">
      <svg viewBox="0 0 24 24" width="24" height="24" fill="none" style="transform:rotate(-90deg);">
        <defs><linearGradient id="cgradUp" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#0284C7"/><stop offset="1" stop-color="#3B82F6"/></linearGradient></defs>
        <path d="M2 4 L9 12 L2 20" stroke="url(#cgradUp)" stroke-width="3.4" stroke-linecap="round" stroke-linejoin="round"/>
        <path d="M9 4 L16 12 L9 20" stroke="url(#cgradUp)" stroke-width="3.4" stroke-linecap="round" stroke-linejoin="round"/>
        <path d="M16 4 L23 12 L16 20" stroke="url(#cgradUp)" stroke-width="3.4" stroke-linecap="round" stroke-linejoin="round"/>
      </svg>
    </button>
    <button id="ciclovida-doc-scroll-down" class="doc-scroll-arrow" style="right:20px;top:calc(50% + 6px);" title="Mantén pulsado para bajar">
      <svg viewBox="0 0 24 24" width="24" height="24" fill="none" style="transform:rotate(90deg);">
        <defs><linearGradient id="cgradDown" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#0284C7"/><stop offset="1" stop-color="#3B82F6"/></linearGradient></defs>
        <path d="M2 4 L9 12 L2 20" stroke="url(#cgradDown)" stroke-width="3.4" stroke-linecap="round" stroke-linejoin="round"/>
        <path d="M9 4 L16 12 L9 20" stroke="url(#cgradDown)" stroke-width="3.4" stroke-linecap="round" stroke-linejoin="round"/>
        <path d="M16 4 L23 12 L16 20" stroke="url(#cgradDown)" stroke-width="3.4" stroke-linecap="round" stroke-linejoin="round"/>
      </svg>
    </button>
    ` : (key==='fibra' && fibraVista==='matriz') ? `
    <div style="display:flex;align-items:center;gap:10px;margin-bottom:14px;">
      <div style="color:var(--text-dim);font-size:12.5px;">Leída en directo de Inventario ADTI + ISP — cada celda muestra la Ubicación del producto que coincide con ese par de conectores, longitud y simplex/duplex.</div>
      <button class="icon-btn" data-informe-combinado title="Informe combinado con Latiguillos + Pigtails + Cable de Red juntos" style="width:auto;padding:0 12px;height:32px;font-size:12.5px;font-weight:700;gap:6px;margin-left:auto;flex-shrink:0;">📎 Informe combinado</button>
      <button class="icon-btn" data-ver-duplicados-fibra title="Ver posibles duplicados en Latiguillos/Pigtails/Cable de Red (misma clasificación exacta en varios productos)" style="width:auto;padding:0 12px;height:32px;font-size:12.5px;font-weight:700;gap:6px;flex-shrink:0;">🧹 Duplicados</button>
      <button class="icon-btn" data-ver-sinclasificar-todo title="Ver todo lo pendiente de clasificar (Latiguillos + Pigtails + Cable de Red)" style="width:auto;padding:0 12px;height:32px;font-size:12.5px;font-weight:700;gap:6px;flex-shrink:0;">⚠️ Ver todo pendiente</button>
      <button class="icon-btn" id="fibra-matriz-export" title="Exportar a PDF (A4 apaisado, igual que en pantalla)" style="width:auto;padding:0 12px;height:32px;font-size:12.5px;font-weight:700;gap:6px;flex-shrink:0;">📄 PDF (A4)</button>
      <button class="icon-btn" id="fibra-matriz-refresh" title="Actualizar" style="width:auto;padding:0 12px;height:32px;font-size:12.5px;font-weight:700;gap:6px;flex-shrink:0;">🔄 Actualizar</button>
    </div>
    <div id="fibra-matriz-area">${fibraMatrizHtml}</div>` : (key==='fibra' && fibraVista==='lista') ? `
    <div style="display:flex;align-items:center;gap:10px;margin-bottom:14px;flex-wrap:wrap;">
      <div class="search-box" style="flex:1;min-width:200px;max-width:340px;">
        <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><circle cx="11" cy="11" r="8"/><path d="M21 21l-4.35-4.35"/></svg>
        <input id="fibra-lista-search" type="text" placeholder="Buscar por nombre o ubicación…">
      </div>
      <div style="color:var(--text-dim);font-size:12.5px;">Listado de todos los productos con "Latiguillo" en el nombre, leído en directo de Inventario ADTI + ISP.</div>
      <button class="icon-btn" id="fibra-lista-export" title="Exportar a Excel" style="width:auto;padding:0 12px;height:32px;font-size:12.5px;font-weight:700;gap:6px;margin-left:auto;flex-shrink:0;">📗 Excel</button>
      <button class="icon-btn" id="fibra-lista-refresh" title="Actualizar" style="width:auto;padding:0 12px;height:32px;font-size:12.5px;font-weight:700;gap:6px;flex-shrink:0;">🔄 Actualizar</button>
    </div>
    <div id="fibra-lista-area">${fibraListaHtml}</div>` : (key==='pigtails' && pigtailsVista==='matriz') ? `
    <div style="display:flex;align-items:center;gap:10px;margin-bottom:14px;">
      <div style="color:var(--text-dim);font-size:12.5px;">Leída en directo de Inventario ADTI + ISP — cada celda muestra la Ubicación del producto que coincide con ese conector y tipo de fibra.</div>
      <button class="icon-btn" data-informe-combinado title="Informe combinado con Latiguillos + Pigtails + Cable de Red juntos" style="width:auto;padding:0 12px;height:32px;font-size:12.5px;font-weight:700;gap:6px;margin-left:auto;flex-shrink:0;">📎 Informe combinado</button>
      <button class="icon-btn" data-ver-duplicados-fibra title="Ver posibles duplicados en Latiguillos/Pigtails/Cable de Red (misma clasificación exacta en varios productos)" style="width:auto;padding:0 12px;height:32px;font-size:12.5px;font-weight:700;gap:6px;flex-shrink:0;">🧹 Duplicados</button>
      <button class="icon-btn" data-ver-sinclasificar-todo title="Ver todo lo pendiente de clasificar (Latiguillos + Pigtails + Cable de Red)" style="width:auto;padding:0 12px;height:32px;font-size:12.5px;font-weight:700;gap:6px;flex-shrink:0;">⚠️ Ver todo pendiente</button>
      <button class="icon-btn" id="pigtails-matriz-export" title="Exportar a PDF (A4 apaisado, igual que en pantalla)" style="width:auto;padding:0 12px;height:32px;font-size:12.5px;font-weight:700;gap:6px;flex-shrink:0;">📄 PDF (A4)</button>
      <button class="icon-btn" id="pigtails-matriz-refresh" title="Actualizar" style="width:auto;padding:0 12px;height:32px;font-size:12.5px;font-weight:700;gap:6px;flex-shrink:0;">🔄 Actualizar</button>
    </div>
    <div id="pigtails-matriz-area">${pigtailsMatrizHtml}</div>` : (key==='pigtails' && pigtailsVista==='lista') ? `
    <div style="display:flex;align-items:center;gap:10px;margin-bottom:14px;flex-wrap:wrap;">
      <div class="search-box" style="flex:1;min-width:200px;max-width:340px;">
        <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><circle cx="11" cy="11" r="8"/><path d="M21 21l-4.35-4.35"/></svg>
        <input id="pigtails-lista-search" type="text" placeholder="Buscar por nombre o ubicación…">
      </div>
      <div style="color:var(--text-dim);font-size:12.5px;">Listado de todos los Pigtails, Conectores, Adaptadores y Atenuadores, leído en directo de Inventario ADTI + ISP.</div>
      <button class="icon-btn" id="pigtails-lista-export" title="Exportar a Excel" style="width:auto;padding:0 12px;height:32px;font-size:12.5px;font-weight:700;gap:6px;margin-left:auto;flex-shrink:0;">📗 Excel</button>
      <button class="icon-btn" id="pigtails-lista-refresh" title="Actualizar" style="width:auto;padding:0 12px;height:32px;font-size:12.5px;font-weight:700;gap:6px;flex-shrink:0;">🔄 Actualizar</button>
    </div>
    <div id="pigtails-lista-area">${pigtailsListaHtml}</div>` : (key==='cablesred' && cablesRedVista==='matriz') ? `
    <div style="display:flex;align-items:center;gap:10px;margin-bottom:14px;">
      <div style="color:var(--text-dim);font-size:12.5px;">Leída en directo de Inventario ADTI + ISP — cada celda muestra la Ubicación del producto que coincide con esa categoría y longitud.</div>
      <button class="icon-btn" data-informe-combinado title="Informe combinado con Latiguillos + Pigtails + Cable de Red juntos" style="width:auto;padding:0 12px;height:32px;font-size:12.5px;font-weight:700;gap:6px;margin-left:auto;flex-shrink:0;">📎 Informe combinado</button>
      <button class="icon-btn" data-ver-duplicados-fibra title="Ver posibles duplicados en Latiguillos/Pigtails/Cable de Red (misma clasificación exacta en varios productos)" style="width:auto;padding:0 12px;height:32px;font-size:12.5px;font-weight:700;gap:6px;flex-shrink:0;">🧹 Duplicados</button>
      <button class="icon-btn" data-ver-sinclasificar-todo title="Ver todo lo pendiente de clasificar (Latiguillos + Pigtails + Cable de Red)" style="width:auto;padding:0 12px;height:32px;font-size:12.5px;font-weight:700;gap:6px;flex-shrink:0;">⚠️ Ver todo pendiente</button>
      <button class="icon-btn" id="cablesred-matriz-export" title="Exportar a PDF (A4 apaisado, igual que en pantalla)" style="width:auto;padding:0 12px;height:32px;font-size:12.5px;font-weight:700;gap:6px;flex-shrink:0;">📄 PDF (A4)</button>
      <button class="icon-btn" id="cablesred-matriz-refresh" title="Actualizar" style="width:auto;padding:0 12px;height:32px;font-size:12.5px;font-weight:700;gap:6px;flex-shrink:0;">🔄 Actualizar</button>
    </div>
    <div id="cablesred-matriz-area">${cablesRedMatrizHtml}</div>` : (key==='cablesred' && cablesRedVista==='lista') ? `
    <div style="display:flex;align-items:center;gap:10px;margin-bottom:14px;flex-wrap:wrap;">
      <div class="search-box" style="flex:1;min-width:200px;max-width:340px;">
        <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><circle cx="11" cy="11" r="8"/><path d="M21 21l-4.35-4.35"/></svg>
        <input id="cablesred-lista-search" type="text" placeholder="Buscar por nombre o ubicación…">
      </div>
      <div style="color:var(--text-dim);font-size:12.5px;">Listado de todos los cables de red, leído en directo de Inventario ADTI + ISP.</div>
      <button class="icon-btn" id="cablesred-lista-export" title="Exportar a Excel" style="width:auto;padding:0 12px;height:32px;font-size:12.5px;font-weight:700;gap:6px;margin-left:auto;flex-shrink:0;">📗 Excel</button>
      <button class="icon-btn" id="cablesred-lista-refresh" title="Actualizar" style="width:auto;padding:0 12px;height:32px;font-size:12.5px;font-weight:700;gap:6px;flex-shrink:0;">🔄 Actualizar</button>
    </div>
    <div id="cablesred-lista-area">${cablesRedListaHtml}</div>` : `
    <div id="mod-table-area">
      ${key==='ciclovida' ? ciclovidaKpiHtml : ''}
      ${key==='ciclovida' ? `<div style="display:flex;gap:18px;align-items:center;font-size:12.5px;color:var(--text-dim);margin-bottom:10px;padding:8px 12px;background:var(--card-bg);border:1px solid var(--border);border-radius:8px;">
        <b style="color:var(--text);">Leyenda del modelo:</b>
        <span>🟢 <span style="color:#059669;">Ya hay stock de ese modelo en Inventario (ADTI o ISP)</span></span>
        <span>🔴 <span style="color:#E11D48;">No se ha encontrado ese modelo en ningún inventario</span></span>
      </div>` : ''}
      ${tableHtml}
    </div>`}
  `;

  // La vista de "Documento original" de Ciclo de Vida ya gestiona su propio
  // scroll por dentro (con las flechitas), así que aquí se desactiva el
  // scroll del contenedor general — si no, se montaba un scroll doble (el
  // de la página y el del documento) sin necesidad.
  c.classList.toggle('content-no-scroll', key==='ciclovida' && ciclovidaVista==='documento');

  document.getElementById('mod-restore-bak').addEventListener('click', ()=> restoreBackup(key));
  const printPdfBtn = document.getElementById('mod-print-pdf');
  if(printPdfBtn) printPdfBtn.addEventListener('click', ()=> exportModuloPDFClaro(key));
  const printExcelBtn = document.getElementById('mod-print-excel');
  if(printExcelBtn) printExcelBtn.addEventListener('click', ()=> exportModuloExcelClaro(key));
  const extractBtn = document.getElementById('mod-extract-modelo');
  if(extractBtn) extractBtn.addEventListener('click', ()=> extraerModeloDesdeDolibarYDistancia(key));
  const regenCodBtn = document.getElementById('inv-regen-codigos-btn');
  if(regenCodBtn) regenCodBtn.addEventListener('click', ()=>{ if(typeof toggleInvToolsMenu==='function') try{ document.getElementById('inv-tools-menu').classList.remove('open'); }catch(e){} regenerarCodigosInventario(key); });
  const extABaseBtn = document.getElementById('mod-ext-a-base');
  if(extABaseBtn) extABaseBtn.addEventListener('click', ()=> pasarExtNuevoAStockBase());
  const autoCodigoBtn = document.getElementById('inv-autocodigo-btn');
  if(autoCodigoBtn) autoCodigoBtn.addEventListener('click', ()=> autocompletarCodigosFaltantes(key));
  const cambiarUbicBtn = document.getElementById('inv-cambiar-ubic-btn');
  if(cambiarUbicBtn) cambiarUbicBtn.addEventListener('click', ()=>{ try{ document.getElementById('inv-tools-menu').classList.remove('open'); }catch(e){} cambiarUbicacionMasiva(key); });
  const fixUbicacionBtn = document.getElementById('inv-fix-ubicacion-btn');
  if(fixUbicacionBtn) fixUbicacionBtn.addEventListener('click', ()=> repararUbicacionConCodigo(key));
  const fixNombreBtn = document.getElementById('inv-fix-nombre-btn');
  if(fixNombreBtn) fixNombreBtn.addEventListener('click', ()=> repararNombreConUbicacion(key));
  const deleteGhostsBtn = document.getElementById('inv-delete-ghosts-btn');
  if(deleteGhostsBtn) deleteGhostsBtn.addEventListener('click', ()=> eliminarProductosFantasma(key));
  const autoCatBtn = document.getElementById('inv-autocat-btn');
  if(autoCatBtn) autoCatBtn.addEventListener('click', ()=> autocompletarCategoriaDesdeNombre(key));
  const umbralValorSpan = document.getElementById('inv-autocat-umbral-valor');
  if(umbralValorSpan) umbralValorSpan.textContent = _umbralAutocat();
  const umbralBtn = document.getElementById('inv-autocat-umbral-btn');
  if(umbralBtn) umbralBtn.addEventListener('click', async ()=>{
    const nuevo = await askNumber('⚙️ Umbral de Autocompletar categoría', 'Una palabra del Nombre solo se usará como Categoría si se repite en ESTE número de productos O MÁS (así se evitan categorías de un solo artículo). Ahora mismo está en ' + _umbralAutocat() + '.', _umbralAutocat(), 1, 500);
    if(nuevo === null) return;
    localStorage.setItem('ui_umbralAutocat', String(nuevo));
    if(umbralValorSpan) umbralValorSpan.textContent = nuevo;
    toast('✓ Umbral actualizado a ' + nuevo);
  });
  const refreshInvBtn = document.getElementById('mod-refresh-inventario');
  if(refreshInvBtn) refreshInvBtn.addEventListener('click', async ()=>{
    refreshInvBtn.disabled = true;
    await renderModulePage(key);
    toast('✓ Actualizado');
  });
  const invDedupBtn = document.getElementById('inv-dedup-btn');
  if(invDedupBtn) invDedupBtn.addEventListener('click', ()=> eliminarDuplicadosInventario(key));
  const invCodRepBtn = document.getElementById('inv-codrep-btn');
  if(invCodRepBtn) invCodRepBtn.addEventListener('click', ()=> corregirCodigosRepetidos(key));
  const invDedupCruzadoBtn = document.getElementById('inv-dedup-cruzado-btn');
  if(invDedupCruzadoBtn) invDedupCruzadoBtn.addEventListener('click', ()=> mostrarDuplicadosCruzados());
  const compararWingestBtn = document.getElementById('inv-comparar-wingest-btn');
  if(compararWingestBtn) compararWingestBtn.addEventListener('click', ()=> abrirCompararWingestModal(key));
  const refreshCicloBtn = document.getElementById('mod-refresh-ciclovida');
  if(refreshCicloBtn) refreshCicloBtn.addEventListener('click', async ()=>{
    refreshCicloBtn.disabled = true;
    await refreshModuleTable(key);
    toast('✓ Actualizado contra Inventario ADTI/ISP');
    const btnDeNuevo = document.getElementById('mod-refresh-ciclovida');
    if(btnDeNuevo) btnDeNuevo.disabled = false;
  });
  const ciclovidaDedupBtn = document.getElementById('ciclovida-dedup-btn');
  if(ciclovidaDedupBtn) ciclovidaDedupBtn.addEventListener('click', ()=> eliminarDuplicadosCiclovida());
  const tabLista = document.getElementById('ciclovida-tab-lista');
  const tabDoc = document.getElementById('ciclovida-tab-doc');
  if(tabLista) tabLista.addEventListener('click', ()=>{ ciclovidaVista = 'lista'; renderModulePage(key); });
  if(tabDoc) tabDoc.addEventListener('click', ()=>{ ciclovidaVista = 'documento'; renderModulePage(key); });
  wireCiclovidaDocSearch();
  wireCiclovidaDocUpload();
  wireDocScrollArrows();
  const fibraTabLista = document.getElementById('fibra-tab-lista');
  const fibraTabMatriz = document.getElementById('fibra-tab-matriz');
  if(fibraTabLista) fibraTabLista.addEventListener('click', ()=>{ fibraVista = 'lista'; localStorage.setItem('ui_fibraVista','lista'); renderModulePage(key); });
  if(fibraTabMatriz) fibraTabMatriz.addEventListener('click', ()=>{ fibraVista = 'matriz'; localStorage.setItem('ui_fibraVista','matriz'); renderModulePage(key); });
  const fibraMatrizRefreshBtn = document.getElementById('fibra-matriz-refresh');
  if(fibraMatrizRefreshBtn) fibraMatrizRefreshBtn.addEventListener('click', async ()=>{
    fibraMatrizRefreshBtn.disabled = true;
    document.getElementById('fibra-matriz-area').innerHTML = await renderFibraMatrizContenido();
    wireArreglarClasificacionBotones();
    fibraMatrizRefreshBtn.disabled = false;
    toast('✓ Actualizado contra Inventario ADTI/ISP');
  });
  const fibraMatrizExportBtn = document.getElementById('fibra-matriz-export');
  if(fibraMatrizExportBtn) fibraMatrizExportBtn.addEventListener('click', ()=> exportFibraMatrizPDF());
  const fibraListaRefreshBtn = document.getElementById('fibra-lista-refresh');
  if(fibraListaRefreshBtn) fibraListaRefreshBtn.addEventListener('click', async ()=>{
    fibraListaRefreshBtn.disabled = true;
    document.getElementById('fibra-lista-area').innerHTML = await renderListaLatiguillosContenido();
    wireFibraListaBotones();
    fibraListaRefreshBtn.disabled = false;
    toast('✓ Actualizado contra Inventario ADTI/ISP');
  });
  wireFibraListaBotones();
  const pigtailsTabLista = document.getElementById('pigtails-tab-lista');
  const pigtailsTabMatriz = document.getElementById('pigtails-tab-matriz');
  if(pigtailsTabLista) pigtailsTabLista.addEventListener('click', ()=>{ pigtailsVista = 'lista'; localStorage.setItem('ui_pigtailsVista','lista'); renderModulePage(key); });
  if(pigtailsTabMatriz) pigtailsTabMatriz.addEventListener('click', ()=>{ pigtailsVista = 'matriz'; localStorage.setItem('ui_pigtailsVista','matriz'); renderModulePage(key); });
  const pigtailsMatrizRefreshBtn = document.getElementById('pigtails-matriz-refresh');
  if(pigtailsMatrizRefreshBtn) pigtailsMatrizRefreshBtn.addEventListener('click', async ()=>{
    pigtailsMatrizRefreshBtn.disabled = true;
    document.getElementById('pigtails-matriz-area').innerHTML = await renderPigtailsMatrizContenido();
    wireArreglarClasificacionBotones();
    pigtailsMatrizRefreshBtn.disabled = false;
    toast('✓ Actualizado contra Inventario ADTI/ISP');
  });
  const pigtailsMatrizExportBtn = document.getElementById('pigtails-matriz-export');
  if(pigtailsMatrizExportBtn) pigtailsMatrizExportBtn.addEventListener('click', ()=> exportPigtailsMatrizPDF());
  const pigtailsListaRefreshBtn = document.getElementById('pigtails-lista-refresh');
  if(pigtailsListaRefreshBtn) pigtailsListaRefreshBtn.addEventListener('click', async ()=>{
    pigtailsListaRefreshBtn.disabled = true;
    document.getElementById('pigtails-lista-area').innerHTML = await renderListaPigtailsContenido();
    wirePigtailsListaBotones();
    pigtailsListaRefreshBtn.disabled = false;
    toast('✓ Actualizado contra Inventario ADTI/ISP');
  });
  wirePigtailsListaBotones();
  const cablesRedTabLista = document.getElementById('cablesred-tab-lista');
  const cablesRedTabMatriz = document.getElementById('cablesred-tab-matriz');
  if(cablesRedTabLista) cablesRedTabLista.addEventListener('click', ()=>{ cablesRedVista = 'lista'; localStorage.setItem('ui_cablesRedVista','lista'); renderModulePage(key); });
  if(cablesRedTabMatriz) cablesRedTabMatriz.addEventListener('click', ()=>{ cablesRedVista = 'matriz'; localStorage.setItem('ui_cablesRedVista','matriz'); renderModulePage(key); });
  const cablesRedMatrizRefreshBtn = document.getElementById('cablesred-matriz-refresh');
  if(cablesRedMatrizRefreshBtn) cablesRedMatrizRefreshBtn.addEventListener('click', async ()=>{
    cablesRedMatrizRefreshBtn.disabled = true;
    document.getElementById('cablesred-matriz-area').innerHTML = await renderCablesRedMatrizContenido();
    wireArreglarClasificacionBotones();
    cablesRedMatrizRefreshBtn.disabled = false;
    toast('✓ Actualizado contra Inventario ADTI/ISP');
  });
  const cablesRedMatrizExportBtn = document.getElementById('cablesred-matriz-export');
  if(cablesRedMatrizExportBtn) cablesRedMatrizExportBtn.addEventListener('click', ()=> exportCablesRedMatrizPDF());
  document.querySelectorAll('[data-ver-sinclasificar-todo]').forEach(b=> b.addEventListener('click', ()=> mostrarSinClasificarTodo()));
  document.querySelectorAll('[data-ver-duplicados-fibra]').forEach(b=> b.addEventListener('click', ()=> mostrarDuplicadosFibra()));
  document.querySelectorAll('[data-informe-combinado]').forEach(b=> b.addEventListener('click', async ()=>{
    const elegido = await askChoice('📎 Informe combinado', 'Latiguillos + Pigtails/Conectores/Atenuadores + Cable de Red, todo en un solo archivo. ¿En qué formato?', [
      {value:'pdf', label:'📄 PDF (una página por sección)'},
      {value:'excel', label:'📗 Excel (una hoja por cada uno)'},
    ]);
    if(elegido === 'pdf') exportFibraOpticaCombinadoPDF();
    else if(elegido === 'excel') exportFibraOpticaCombinadoExcel();
  }));
  const cablesRedListaRefreshBtn = document.getElementById('cablesred-lista-refresh');
  if(cablesRedListaRefreshBtn) cablesRedListaRefreshBtn.addEventListener('click', async ()=>{
    cablesRedListaRefreshBtn.disabled = true;
    document.getElementById('cablesred-lista-area').innerHTML = await renderListaCablesRedContenido();
    wireCablesRedListaBotones();
    cablesRedListaRefreshBtn.disabled = false;
    toast('✓ Actualizado contra Inventario ADTI/ISP');
  });
  wireCablesRedListaBotones();
  wireArreglarClasificacionBotones();
  // Buscador en tiempo real de las 3 listas (Latiguillos, Pigtails, Cable
  // de Red) — filtra las filas ya cargadas en pantalla, sin volver a leer
  // Inventario cada vez que se teclea.
  ['fibra-lista-search','pigtails-lista-search','cablesred-lista-search'].forEach(id=>{
    const input = document.getElementById(id);
    if(!input) return;
    input.addEventListener('input', ()=>{
      const q = input.value.trim().toLowerCase();
      const areaId = id.replace('-search','-area');
      const filas = document.querySelectorAll(`#${areaId} tbody tr`);
      filas.forEach(tr=>{
        const texto = tr.dataset.search || '';
        tr.style.display = (!q || texto.includes(q)) ? '' : 'none';
      });
    });
  });
  const fibraListaExportBtn = document.getElementById('fibra-lista-export');
  if(fibraListaExportBtn) fibraListaExportBtn.addEventListener('click', ()=> exportListaFibraExcel());
  const pigtailsListaExportBtn = document.getElementById('pigtails-lista-export');
  if(pigtailsListaExportBtn) pigtailsListaExportBtn.addEventListener('click', ()=> exportListaPigtailsExcel());
  const cablesRedListaExportBtn = document.getElementById('cablesred-lista-export');
  if(cablesRedListaExportBtn) cablesRedListaExportBtn.addEventListener('click', ()=> exportListaCablesRedExcel());
  const relinkBtn = document.getElementById('relink-productos-btn');
  if(relinkBtn) relinkBtn.addEventListener('click', ()=> vincularProductosExistentes(key));
  const extractFechaBtn = document.getElementById('extract-fecha-btn');
  if(extractFechaBtn) extractFechaBtn.addEventListener('click', ()=> extraerFechaDesdeNotas(key));
  const dedupBtn = document.getElementById('dedup-btn');
  if(dedupBtn) dedupBtn.addEventListener('click', ()=> eliminarDuplicadosAlmacen(key));
  const sinEnlazarBtn = document.getElementById('sin-enlazar-filter');
  if(sinEnlazarBtn) sinEnlazarBtn.addEventListener('click', ()=>{
    almacenSinEnlazarFilter[key] = !almacenSinEnlazarFilter[key];
    renderModulePage(key);
  });

  if(esInventarioKey(key)){
    document.getElementById('inv-cat-filter').addEventListener('change', e=>{
      inventarioCategoryFilter[key] = e.target.value;
      refreshModuleTable(key);
    });
    const recepBtn = document.getElementById('inv-recep-filter');
    if(recepBtn) recepBtn.addEventListener('click', ()=>{
      inventarioRecepcionFilter[key] = !inventarioRecepcionFilter[key];
      renderModulePage(key);
    });
  }
  if(key === 'ciclovida' && ciclovidaVista==='lista'){
    const horSel = document.getElementById('ciclovida-hor-filter');
    if(horSel) horSel.addEventListener('change', e=>{
      ciclovidaHorizonteFilter = e.target.value;
      refreshModuleTable(key);
    });
    const estSel = document.getElementById('ciclovida-estado-filter');
    if(estSel) estSel.addEventListener('change', e=>{
      ciclovidaEstadoFilter = e.target.value;
      refreshModuleTable(key);
    });
  }

  let searchDebounce = null;
  document.getElementById('mod-search').addEventListener('input', e=>{
    moduleSearch[key] = e.target.value;
    delete moduleLimit[key];
    clearTimeout(searchDebounce);
    searchDebounce = setTimeout(()=> refreshModuleTable(key), 120);
  });
  document.getElementById('mod-new').addEventListener('click', async ()=>{
    if(esInventarioConCodigo(key)){
      let cod; try{ cod = (await _planCodigos(key)).siguiente(); }catch(e){ cod = generateNextProductCode(list); }
      openForm(key, null, { prefill: { codigo: cod } });
    } else {
      openForm(key);
    }
  });
  document.getElementById('mod-import').addEventListener('click', ()=> triggerImport('module', key));
  document.getElementById('mod-export').addEventListener('click', ()=> exportModuleJSON(key));
  c.querySelectorAll('[data-edit]').forEach(b=> b.addEventListener('click', ()=> openForm(key, b.dataset.edit)));
  c.querySelectorAll('[data-row-menu-key]').forEach(b=> b.addEventListener('click', (e)=>{ e.stopPropagation(); toggleRowActionsMenu(b); }));
  c.querySelectorAll('[data-goto-producto]').forEach(el=> el.addEventListener('click', e=>{
    e.stopPropagation();
    const modulo = (esInventarioKey(el.dataset.gotoProductoModulo) ? el.dataset.gotoProductoModulo : 'inventario');
    abrirAccionesProductoDesdeCiclovida(el.dataset.gotoProducto, modulo, el.dataset.gotoProductoTermino, el.dataset.gotoProductoBuscar);
  }));
  c.querySelectorAll('[data-albaran-preview]').forEach(b=> b.addEventListener('click', ()=> openAlbaranPreviewModal(b.dataset.albaranPreview)));
  c.querySelectorAll('[data-buscar-montaje]').forEach(b=> b.addEventListener('click', ()=> buscarManualMontaje(b.dataset.buscarMontaje)));
  c.querySelectorAll('[data-buscar-video]').forEach(b=> b.addEventListener('click', ()=> buscarVideoInstalacion(b.dataset.buscarVideo)));
  c.querySelectorAll('[data-del]').forEach(b=> b.addEventListener('click', ()=> confirmDelete(key, b.dataset.del)));
  c.querySelectorAll('[data-revert]').forEach(b=> b.addEventListener('click', ()=> confirmToggleRevert(key, b.dataset.revert, true)));
  c.querySelectorAll('[data-reapply]').forEach(b=> b.addEventListener('click', ()=> confirmToggleRevert(key, b.dataset.reapply, false)));
  c.querySelectorAll('[data-sort-field]').forEach(th=> th.addEventListener('click', ()=> toggleModuleSort(key, th.dataset.sortField)));
  wireTopScrollbars(c);
}

