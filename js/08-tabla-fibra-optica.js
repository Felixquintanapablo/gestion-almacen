/* 08-tabla-fibra-optica.js — Tabla de Fibra Óptica (matriz de latiguillos, leída de Inventario)
   (parte de la suite; se carga en orden junto al resto de js/*.js) */
/* ============================================================
   TABLA DE FIBRA ÓPTICA (matriz de latiguillos, leída de Inventario)
   ============================================================
   No hay un módulo propio para esto: se interpretan los productos de
   Inventario ADTI/ISP cuyo nombre contiene "latiguillo", repartiendo la
   información (conector, longitud, simplex/duplex, tipo de fibra) entre
   Nombre + Modelo + Dolibar/Equivalencia + Notas, ya que así es como están
   cargados. El código que aparece en cada celda es la Ubicación del
   producto — si varios productos caen en la misma celda, se listan
   separados por "/" (p.ej. "B3/B4"), igual que en la tabla de referencia
   que usa el usuario fuera de esta app. */
let FIBRA_LONGITUDES = [0.5,1,2,3,5,7,10,15,20,25,30];
let _motivoLat = '';
/* Da formato a una celda de las tablas de fibra/pigtails/cable de red para
   pantalla: cada elemento es {ubicacion, stock}. Los que tienen stock 0 se
   marcan en rojo con ⚠️, para que no parezca que hay disponible cuando en
   realidad está agotado (antes se veía igual que uno con stock normal). */
/* "E2 estante B06" → posición "E2" + estante "B06". Si no lleva la palabra
   "estante" se deja tal cual. */
function _ubicEstante(u){
  // Se toma la ÚLTIMA palabra "estante" (hay datos con "estante H2 estante B06").
  const m = /^(.*)\bestante\s+(\S+)\s*$/i.exec((u||'').trim());
  if(!m) return { pos:(u||'').trim(), est:'' };
  const pos = m[1].replace(/\bestante\s*/gi,'').trim();
  // "estante CS4" (sin posición delante): CS4 ya ES la ubicación, no un estante que agrupar.
  return pos ? { pos, est:m[2].trim().toUpperCase() } : { pos:m[2].trim(), est:'' };
}
/* Reparte los productos de una celda en líneas cortas agrupadas por estante:
   [{txt:"E5,E6 B06", agotado:false}, …]. Los agotados van en su propia línea. */
function _lineasCelda(arr){
  const grupos = new Map();
  (arr||[]).forEach(it=>{
    const {pos, est} = _ubicEstante(it.ubicacion);
    const ag = (Number(it.stock)||0) <= 0;
    const k = est + '|' + (ag ? 0 : 1);
    if(!grupos.has(k)) grupos.set(k, { est, ag, pos:[] });
    if(pos && !grupos.get(k).pos.includes(pos)) grupos.get(k).pos.push(pos);
  });
  return [...grupos.values()]
    .sort((x,y)=> (x.ag - y.ag) || x.est.localeCompare(y.est))
    .flatMap(g=>{
      const ord = g.pos.sort((p,q)=> p.localeCompare(q,'es',{numeric:true}));
      // Con estante ("E5,E6 B06") se agrupan en una línea; sin estante, una ubicación por línea.
      if(!g.est) return ord.map(p=>({ txt:p, agotado:g.ag }));
      return [{ txt: (ord.join(',') + (ord.length ? ' ' : '') + g.est).trim(), agotado: g.ag }];
    });
}
/* Lista de estantes distintos que aparecen en una estructura anidada de celdas. */
function _recogerEstantes(obj, set){
  set = set || new Set();
  if(Array.isArray(obj)){ obj.forEach(it=>{ const e = _ubicEstante(it && it.ubicacion).est; if(e) set.add(e); }); }
  else if(obj && typeof obj === 'object'){ Object.values(obj).forEach(v=> _recogerEstantes(v, set)); }
  return [...set].sort((a,b)=> a.localeCompare(b,'es',{numeric:true}));
}
/* Texto de una celda en pantalla: ubicación corta (sin la palabra "estante"),
   agrupada por estante; el stock se ve en el tooltip. Agotado en rojo. */
function _formatCeldaConStock(arr, sep){
  if(!arr || !arr.length) return { html:'', tooltip:'' };
  const html = _lineasCelda(arr).map(l=> l.agotado
    ? `<span style="white-space:nowrap;color:#E11D48;">⚠️ ${esc(l.txt)}</span>`
    : `<span style="white-space:nowrap;">${esc(l.txt)}</span>`
  ).join(sep || '<br>');
  const tooltip = arr.map(it=> `${it.ubicacion}: ${it.stock <= 0 ? 'AGOTADO (stock 0)' : 'stock ' + it.stock}`).join(' · ');
  return { html, tooltip };
}
/* Igual para el PDF (texto plano; agotado se marca con "(agotado)"). */
function _formatCeldaConStockPDF(arr, sep){
  if(!arr || !arr.length) return '—';
  return _lineasCelda(arr).map(l=> l.agotado ? (sep ? `${l.txt} (agotado)` : `${l.txt}\n(agotado)`) : l.txt).join(sep || '\n');
}
function _labelLong(l){ return String(l).replace('.',',') + ' m'; }
const FIBRA_CATEGORIAS = [
  { key:'MONOMODO', color:'#2563EB' },
  { key:'MULTIMODO 50-125', color:'#C2410C' },
  { key:'OM3', color:'#0F766E' },
  { key:'OM4', color:'#7C3AED' },
];
// Solo para la tabla de Latiguillos (secciones), NO para las columnas de
// Pigtails/Conectores — ahí "sin especificar" no aplica igual y añadiría
// una columna siempre vacía sin necesidad.
const FIBRA_CATEGORIAS_LATIGUILLO = [
  ...FIBRA_CATEGORIAS,
  { key:'SIN ESPECIFICAR', color:'#64748B' },
];
/* Interpreta un producto de Inventario como una fila de latiguillo, o
   devuelve null si no se puede clasificar con confianza (falta algún dato
   imprescindible: categoría de fibra, par de conectores, longitud conocida,
   o si es simplex/duplex). No arriesga a adivinar lo que no está claro. */
/* "Latiguillo", o un "patch cord"/"jumper" que lleva conectores de fibra. */
function _esLatiguilloFibra(texto){
  if(/\bcat[\s-]?[5-8]|\butp\b|rj[\s-]?45|cable de red/.test(texto)) return false;
  if(texto.includes('latiguillo')) return true;
  return /patch[\s-]?cord|jumper/.test(texto) && /\b(sc|lc|fc|st)\b|fibra|fiber|[oó]ptic/.test(texto);
}
function _parsearLatiguillo(p){
  // También se lee Dolibar y Wingest: a menudo el tipo de fibra (SM/MM) o
  // simplex/duplex (SX/DX) solo está escrito ahí y no en el nombre.
  const texto = [p.nombre, p.categoria, p.modelo, p.equivalencia, p.notas, p.dolibar, p.wingest].filter(Boolean).join(' ').toLowerCase();
  // "Latiguillo de datos Cat6a…" es un cable de red, no de fibra: va a su tabla.
  if(!_esLatiguilloFibra(texto)) return null;

  let categoria = null;
  if(/\bom4\b/.test(texto)) categoria = 'OM4';
  else if(/\bom3\b/.test(texto)) categoria = 'OM3';
  else if(/multim|multi[\s-]?modo|multi[\s-]?mode|\bmm\b|\bom1\b|\bom2\b|50\s*\/?\s*125|62[.,]?5\s*\/?\s*125/.test(texto)) categoria = 'MULTIMODO 50-125';
  else if(/monom|mono[\s-]?modo|single[\s-]?mode|\bsm\b|\bos1\b|\bos2\b|9\s*\/?\s*125|g[.\s-]?65[27]/.test(texto)) categoria = 'MONOMODO';
  // Si no dice el tipo de fibra en ningún sitio, no se descarta el
  // producto entero — se clasifica igualmente como "SIN ESPECIFICAR", así
  // se sigue viendo en la tabla (y se puede completar más tarde) en vez de
  // desaparecer del todo. Esto es solo para Latiguillos — Pigtails y Cable
  // de Red siguen exigiendo el tipo de fibra, aquí no se toca eso.
  if(!categoria) categoria = 'SIN ESPECIFICAR';

  // Hasta 2 tokens de conector "TIPO/PULIDO" (el pulido es opcional, como
  // pasa a menudo en multimodo: "SC-LC" sin especificar APC/UPC). Se aceptan
  // abreviaturas habituales: "SCA-SCU" = SC/APC-SC/UPC, y "SPC" (super PC)
  // se trata como UPC.
  const conRe = /\b(SC|LC|FC|ST|MTRJ|E2000)(?:\s*\/?\s*(APC|UPC|SPC|PC)\b|([AU])(?![a-z0-9])|\b)/gi;
  const encontrados = [];
  let mm;
  while((mm = conRe.exec(texto)) && encontrados.length < 2){
    const tipo = mm[1].toUpperCase();
    let polish = mm[2] ? mm[2].toUpperCase() : (mm[3] ? (mm[3].toUpperCase()==='A'?'APC':'UPC') : '');
    if(polish === 'SPC') polish = 'UPC';
    encontrados.push(polish ? `${tipo}/${polish}` : tipo);
  }
  // Si solo aparece UN tipo de conector ("Latiguillo SM SC/APC SX 15M") se
  // entiende que es el mismo en los dos extremos.
  if(encontrados.length === 1) encontrados.push(encontrados[0]);
  if(encontrados.length < 2){ _motivoLat = 'falta el par de conectores (p.ej. SC/APC - LC/UPC)'; return null; }
  const conectorPar = encontrados.join('-');
  // El pulido APC solo existe en fibra monomodo: si lleva APC y no dice el tipo de fibra, es monomodo.
  if(categoria === 'SIN ESPECIFICAR' && /APC/.test(conectorPar)) categoria = 'MONOMODO';

  // La longitud puede venir como "2m", "2 metros" o abreviada "2mt"/"2mts"
  // (esto último es habitual en los nombres reales del inventario).
  const lonMatch = texto.match(/(\d+(?:[.,]\d+)?)\s*(?:mts?|m(?:etro)?s?)\b/);
  if(!lonMatch){ _motivoLat = 'falta la longitud en metros (p.ej. 2 M)'; return null; }
  const lonNum = parseFloat(lonMatch[1].replace(',','.'));
  let longitud = FIBRA_LONGITUDES.find(l=> Math.abs(l-lonNum) < 0.01);
  if(longitud === undefined){
    // Longitud poco habitual (40 m, 50 m…): se añade como columna nueva en vez de dejar el producto sin clasificar.
    if(lonNum > 0 && lonNum <= 1000){
      longitud = lonNum;
      FIBRA_LONGITUDES = [...FIBRA_LONGITUDES, lonNum].sort((a,b)=>a-b);
    } else { _motivoLat = 'longitud no válida (' + lonMatch[1] + ')'; return null; }
  }

  // Si no dice ni "Simplex" ni "Duplex" en ningún sitio, se asume Duplex por
  // defecto (así lo hacéis vosotros a mano casi siempre) — se puede seguir
  // distinguiendo un Simplex real siempre que la palabra "Simplex" aparezca
  // en el texto en algún campo.
  let tipoCable = 'DUPLEX';
  if(/simplex|\bsx\b/.test(texto)) tipoCable = 'SIMPLEX';
  else if(/duplex|\bdx\b/.test(texto)) tipoCable = 'DUPLEX';

  return { categoria, conectorPar, longitud, tipoCable, ubicacion: (p.ubicacion||'').trim(), stock: Number(p.stock)||0, producto: p };
}
/* Reparte todos los productos de Inventario (ADTI+ISP) que parecen
   latiguillos en la estructura categoría → par de conectores → celda
   (longitud+tipo) → lista de ubicaciones. Los que llevan "latiguillo" en el
   texto pero no se han podido clasificar del todo se devuelven aparte, para
   poder avisar de cuáles conviene revisar/completar. */
async function _construirMatrizFibra(){
  const invADTI = (await getList('inventario')).map(p=>({...p, _inv:'ADTI'}));
  const invISP = (await getList('inventario_isp')).map(p=>({...p, _inv:'ISP'}));
  const invANX = (await getList('inventario_anxanet')).map(p=>({...p, _inv:'ANXANET'}));
  const todos = [...invADTI, ...invISP, ...invANX];
  const porCategoria = {};
  const sinClasificar = [];
  todos.forEach(p=>{
    const r = _parsearLatiguillo(p);
    if(!r){
      const texto = [p.nombre, p.categoria, p.modelo, p.equivalencia, p.notas, p.dolibar, p.wingest].filter(Boolean).join(' ').toLowerCase();
      // Sin ubicación no podría salir en la tabla de todos modos: no se avisa.
      if(_esLatiguilloFibra(texto) && String(p.ubicacion||'').trim()) sinClasificar.push(Object.assign({}, p, {_motivo:_motivoLat}));
      return;
    }
    if(!porCategoria[r.categoria]) porCategoria[r.categoria] = {};
    if(!porCategoria[r.categoria][r.conectorPar]) porCategoria[r.categoria][r.conectorPar] = {};
    const celdaKey = r.longitud + '|' + r.tipoCable;
    if(!porCategoria[r.categoria][r.conectorPar][celdaKey]) porCategoria[r.categoria][r.conectorPar][celdaKey] = [];
    if(r.ubicacion) porCategoria[r.categoria][r.conectorPar][celdaKey].push({ubicacion:r.ubicacion, stock:r.stock});
  });
  return { porCategoria, sinClasificar };
}
/* Orden de las secciones (las estrechas quedan emparejadas: Multimodo +
   Sin especificar, OM3 + OM4, como en el PDF de referencia). */
const FIBRA_ORDEN_SECCIONES = ['MONOMODO','MULTIMODO 50-125','SIN ESPECIFICAR','OM3','OM4'];
/* Convierte una categoría de latiguillos en columnas compactas: solo las
   longitudes que tienen algún producto, y bajo cada una solo Simplex y/o
   Duplex si hay datos de ese tipo. */
function _seccionFibraCompacta(cat, filasObj){
  const filas = Object.keys(filasObj).sort((a,b)=> a.localeCompare(b));
  const cols = [];
  FIBRA_LONGITUDES.forEach(l=>{
    const tipos = ['SIMPLEX','DUPLEX'].filter(t=> filas.some(f=> (filasObj[f][l+'|'+t]||[]).length));
    if(tipos.length) cols.push({ l, tipos });
  });
  return { filas, cols, nCols: 1 + cols.reduce((n,c)=> n + c.tipos.length, 0) };
}
function _renderMatrizFibraHtml(porCategoria){
  const secciones = FIBRA_ORDEN_SECCIONES
    .map(k=> FIBRA_CATEGORIAS_LATIGUILLO.find(c=>c.key===k))
    .filter(c => c && porCategoria[c.key] && Object.keys(porCategoria[c.key]).length);
  if(!secciones.length){
    return '<div class="empty-note">No se ha encontrado ningún latiguillo clasificable en Inventario ADTI/ISP todavía. Revisa que el nombre incluya la palabra "Latiguillo" y que el conector, la longitud (en metros) y si es simplex o duplex estén en algún sitio del nombre, modelo, Wingest o notas.</div>';
  }
  const estantes = _recogerEstantes(porCategoria);
  const leyenda = estantes.length ? `<div style="font-size:12px;color:var(--text-dim);margin:0 0 8px;">${estantes.map(esc).join(' y ')} = estante</div>` : '';
  const bloques = secciones.map(({key:cat, color})=>{
    const sec = _seccionFibraCompacta(cat, porCategoria[cat]);
    const ancho = sec.nCols > 10;
    const headLong = sec.cols.map(c=> `<th colspan="${c.tipos.length}" style="text-align:center;background:${color};color:#fff;">${_labelLong(c.l)}</th>`).join('');
    const headTipo = sec.cols.map(c=> c.tipos.map(t=> `<th style="text-align:center;background:${color}CC;color:#fff;font-size:10.5px;">${t}</th>`).join('')).join('');
    const filasHtml = sec.filas.map(conectorPar=>{
      const celdas = sec.cols.map(c=> c.tipos.map(tipo=>{
        const arr = porCategoria[cat][conectorPar][c.l+'|'+tipo] || [];
        const { html: val, tooltip } = _formatCeldaConStock(arr);
        return `<td style="text-align:center;${val?'':'color:#CBD5E1;'}" ${tooltip?`title="${esc(tooltip)}"`:''}>${val || '—'}</td>`;
      }).join('')).join('');
      return `<tr><td style="font-weight:700;white-space:nowrap;">${esc(conectorPar)}</td>${celdas}</tr>`;
    }).join('');
    return `
    <div style="flex:${ancho?'1 1 100%':'1 1 calc(50% - 8px)'};min-width:${ancho?'0':'360px'};">
      <div style="background:${color};color:#fff;font-weight:800;padding:6px 12px;border-radius:8px 8px 0 0;font-size:12px;">${esc(cat)}</div>
      <div class="fibra-matriz-wrap">
        <table class="fibra-matriz-table">
          <thead>
            <tr><th style="background:${color};color:#fff;" rowspan="2">CONECTOR</th>${headLong}</tr>
            <tr>${headTipo}</tr>
          </thead>
          <tbody>${filasHtml}</tbody>
        </table>
      </div>
    </div>`;
  }).join('');
  return leyenda + `<div style="display:flex;flex-wrap:wrap;gap:16px;align-items:flex-start;">${bloques}</div>`;
}
async function renderFibraMatrizContenido(){
  const { porCategoria, sinClasificar } = await _construirMatrizFibra();
  const avisoSinClasificar = sinClasificar.length ? `
    <div class="empty-note" style="margin-bottom:16px;border-color:#D97706;">
      <div style="margin-bottom:8px;">⚠️ Hay ${sinClasificar.length} producto${sinClasificar.length===1?'':'s'} con "Latiguillo" en el nombre que no se ${sinClasificar.length===1?'ha':'han'} podido clasificar del todo (falta el par de conectores o la longitud en metros en el texto — si solo faltaba el tipo de fibra, ya se ha metido en "Sin especificar"):</div>
      <div style="display:flex;flex-wrap:wrap;gap:6px;">
        ${sinClasificar.slice(0,12).map(p=>`
          <button class="icon-btn" data-arreglar-clasif="${esc(p.id)}" data-arreglar-modulo="${_inventarioKeyFromTipo(p._inv)}" style="width:auto;padding:2px 10px;height:auto;font-size:11.5px;gap:5px;">
            🔧 ${esc(p.nombre||p.codigo||'—')}${p._motivo?` <span style="color:#B45309;font-weight:400;">— ${esc(p._motivo)}</span>`:''}
          </button>`).join('')}
        ${sinClasificar.length>12 ? `<span style="color:var(--text-dim);font-size:11.5px;align-self:center;">y ${sinClasificar.length-12} más…</span>` : ''}
      </div>
    </div>` : '';
  return avisoSinClasificar + _renderMatrizFibraHtml(porCategoria);
}
/* Exporta la tabla-matriz a Excel, una hoja por tipo de fibra, con las
   columnas de longitud combinadas (igual que en pantalla) y un ancho de
   columna estrecho pensado para que cada hoja quepa en una página A4
   apaisada al imprimirla desde Excel (orientación e "ajustar a 1 página de
   ancho" ya vienen configurados en la propia hoja). */
/* Convierte un color hexadecimal ("#2563EB") a un array [r,g,b] para usar
   como color de relleno en jsPDF-autotable. */
function _hexARgb(hex){
  const h = hex.replace('#','');
  return [parseInt(h.slice(0,2),16), parseInt(h.slice(2,4),16), parseInt(h.slice(4,6),16)];
}
/* Generador común de PDF para las tablas de fibra (latiguillos, pigtails,
   cable de red): A4 apaisado, una sola hoja, tablas compactas con letra lo
   más grande posible. Las secciones anchas (más de 10 columnas) ocupan todo
   el ancho; las estrechas se colocan de dos en dos, una al lado de otra.
   cfg = { titulo, archivo, estantes:[...], secciones:[{key,color,head:[fila1,(fila2)],body:[[...]],nCols}] } */
async function _pdfMatrizCompacta(cfg){
  const { jsPDF } = window.jspdf;
  const W = 842, H = 595, M = 30, GAP = 14;
  const S = cfg.secciones;
  // Reparto en filas de página: ancha sola; estrechas de dos en dos.
  const layout = [];
  for(let i=0; i<S.length; ){
    if(S[i].nCols <= 10){
      if(i+1 < S.length && S[i+1].nCols <= 10){ layout.push([S[i], S[i+1]]); i += 2; }
      else { layout.push([S[i]]); i++; }
    } else { layout.push([S[i]]); i++; }
  }
  function construir(fontSize, pad){
    const doc = new jsPDF({orientation:'landscape', unit:'pt', format:'a4'});
    doc.setFont(undefined,'bold'); doc.setFontSize(15); doc.setTextColor(15,23,42);
    doc.text(cfg.titulo, M, 26);
    doc.setFont(undefined,'normal'); doc.setFontSize(7.5); doc.setTextColor(90);
    const nota = (cfg.estantes && cfg.estantes.length ? cfg.estantes.join(' y ') + ' = estante   ·   ' : '') + 'Generado el ' + new Date().toLocaleDateString('es-ES') + '   ·   leído de Inventario ADTI + ISP';
    doc.text(nota, W - M, 26, {align:'right'});
    let y = 38;
    const titH = Math.min(10, fontSize + 2);
    const half = (W - 2*M - GAP) / 2;
    layout.forEach(fila=>{
      let finMax = y;
      fila.forEach((sec, idx)=>{
        const solaAncha = fila.length === 1 && (sec.nCols > 10 || S.length === 1);
        const x = solaAncha ? M : M + idx * (half + GAP);
        const ancho = solaAncha ? (W - 2*M) : half;
        const rgb = _hexARgb(sec.color);
        doc.setFont(undefined,'bold'); doc.setFontSize(titH); doc.setTextColor(rgb[0], rgb[1], rgb[2]);
        doc.text(sec.key, x, y + titH);
        doc.setFont(undefined,'normal');
        doc.autoTable({
          startY: y + titH + 3,
          head: sec.head,
          body: sec.body,
          styles:{ fontSize, cellPadding:pad, halign:'center', valign:'middle', textColor:[30,41,59], lineColor:[203,213,225], lineWidth:0.4, minCellHeight:0 },
          headStyles:{ fillColor:rgb, textColor:255, fontSize:Math.max(3, fontSize*0.9), fontStyle:'bold', minCellHeight:0 },
          columnStyles:{ 0:{ halign:'left', fontStyle:'bold', cellWidth:'wrap' } },
          alternateRowStyles:{ fillColor:[241,245,249] },
          margin:{ left:x, right: W - x - ancho },
          tableWidth: ancho,
        });
        finMax = Math.max(finMax, doc.lastAutoTable.finalY);
      });
      y = finMax + 12;
    });
    return { doc, finalY: y, paginas: doc.internal.getNumberOfPages() };
  }
  // Letra más grande que quepa en 1 hoja (baja hasta que quepa; luego sube).
  const MAXF = 14;
  let fontSize = MAXF;
  let res = construir(fontSize, +(fontSize/4).toFixed(2));
  while(res.paginas > 1 && fontSize > 3){ fontSize = +(fontSize - 0.5).toFixed(1); res = construir(fontSize, +(fontSize/4).toFixed(2)); }
  // Si sobra hueco, se reparte como más aire entre filas.
  if(res.paginas === 1){
    const filasTot = layout.reduce((n,f)=> n + Math.max(...f.map(sc=> sc.body.length + sc.head.length)), 0);
    const hueco = H - res.finalY - 14;
    if(hueco > 6){
      const base = +(fontSize/4).toFixed(2);
      let pad = +(base + hueco / filasTot / 2).toFixed(2);
      let prueba = construir(fontSize, pad);
      while(prueba.paginas > 1 && pad > base){ pad = +(pad - 0.3).toFixed(2); prueba = construir(fontSize, pad); }
      if(prueba.paginas === 1) res = prueba;
    }
  }
  res.doc.save(cfg.archivo);
  toast(res.paginas > 1 ? 'PDF exportado (letra mínima, sigue sin caber del todo en 1 página)' : 'PDF exportado (1 página)');
}
/* Exporta los latiguillos a PDF con el formato compacto de referencia. */
async function exportFibraMatrizPDF(){
  if(typeof window.jspdf === 'undefined'){ toast('No se pudo cargar el generador de PDF (revisa tu conexión a internet)', '⚠️'); return; }
  const { porCategoria } = await _construirMatrizFibra();
  const secciones = FIBRA_ORDEN_SECCIONES
    .map(k=> FIBRA_CATEGORIAS_LATIGUILLO.find(c=>c.key===k))
    .filter(c => c && porCategoria[c.key] && Object.keys(porCategoria[c.key]).length);
  if(!secciones.length){ toast('No hay ningún latiguillo clasificado que exportar todavía.', '⚠️'); return; }
  const specs = secciones.map(({key:cat, color})=>{
    const sec = _seccionFibraCompacta(cat, porCategoria[cat]);
    const head1 = [{content:'CONECTOR', rowSpan:2, styles:{valign:'middle', halign:'center'}}, ...sec.cols.map(c=> ({content:_labelLong(c.l), colSpan:c.tipos.length, styles:{halign:'center'}}))];
    const head2 = sec.cols.flatMap(c=> c.tipos);
    const body = sec.filas.map(conectorPar=> [conectorPar, ...sec.cols.flatMap(c=> c.tipos.map(t=> _formatCeldaConStockPDF(porCategoria[cat][conectorPar][c.l+'|'+t] || [])))]);
    return { key:cat, color, head:[head1, head2], body, nCols:sec.nCols };
  });
  await _pdfMatrizCompacta({ titulo:'Tabla de Fibra Óptica', archivo:'tabla_fibra_optica.pdf', estantes:_recogerEstantes(porCategoria), secciones:specs });
}
/* Listado plano de todos los latiguillos detectados en Inventario ADTI/ISP
   (los mismos que alimentan la tabla-matriz), en vez de la lista antigua
   propia del módulo "fibra" — esa lista nunca tenía datos porque nadie
   cargaba nada ahí directamente; ahora se rellena sola desde Inventario. */
async function _listaPlanaLatiguillos(){
  const invADTI = (await getList('inventario')).map(p=>({...p, _modulo:'inventario'}));
  const invISP = (await getList('inventario_isp')).map(p=>({...p, _modulo:'inventario_isp'}));
  const invANX = (await getList('inventario_anxanet')).map(p=>({...p, _modulo:'inventario_anxanet'}));
  const todos = [...invADTI, ...invISP, ...invANX];
  const filas = [];
  todos.forEach(p=>{
    const texto = [p.nombre, p.categoria, p.modelo, p.equivalencia, p.notas, p.dolibar, p.wingest].filter(Boolean).join(' ').toLowerCase();
    if(!_esLatiguilloFibra(texto)) return;
    const r = _parsearLatiguillo(p);
    filas.push({ producto: p, modulo: p._modulo, clasificado: !!r, categoria: r?r.categoria:null, conectorPar: r?r.conectorPar:null, longitud: r?r.longitud:null, tipoCable: r?r.tipoCable:null });
  });
  filas.sort((a,b)=>{
    const ca = a.categoria || 'zzz', cb = b.categoria || 'zzz';
    if(ca !== cb) return ca.localeCompare(cb);
    return String(a.producto.nombre||'').localeCompare(String(b.producto.nombre||''), 'es');
  });
  return filas;
}
async function renderListaLatiguillosContenido(){
  const filas = await _listaPlanaLatiguillos();
  if(!filas.length){
    return '<div class="empty-note">No se ha encontrado ningún producto con "Latiguillo" en el nombre en Inventario ADTI/ISP todavía.</div>';
  }
  const filasHtml = filas.map(f=>{
    const p = f.producto;
    const badgeClasif = f.clasificado
      ? `<span class="cat-tag" style="background:#05966933;color:#059669;">${esc(f.categoria)} · ${esc(f.conectorPar)} · ${f.longitud}m · ${f.tipoCable}</span>`
      : `<span class="cat-tag" style="background:#D9770633;color:#D97706;">⚠️ Sin clasificar del todo</span>`;
    return `<tr data-search="${esc(((p.nombre||'')+' '+(p.ubicacion||'')).toLowerCase())}">
      <td>${renderThumb(p.imagen)}</td>
      <td><span style="white-space:normal;word-break:break-word;display:inline-block;width:100%;box-sizing:border-box;">${esc(p.nombre||'—')}</span></td>
      <td>${badgeClasif}</td>
      <td><span style="white-space:normal;word-break:break-word;display:inline-block;width:100%;box-sizing:border-box;">${esc(p.ubicacion||'—')}</span></td>
      <td>${Number(p.stock)||0}</td>
      <td><span class="cat-tag" style="background:#64748B33;color:#94A3B8;">${_tipoFromInventarioKey(f.modulo)}</span></td>
      <td><div class="row-actions">
        <button class="icon-btn" data-fibra-ver="${esc(p.id)}" data-fibra-modulo="${f.modulo}" data-fibra-buscar="${esc(p.codigo || p.nombre || '')}" title="Ver en Inventario">👁️</button>
        <button class="icon-btn" data-fibra-editar="${esc(p.id)}" data-fibra-modulo="${f.modulo}" title="Editar en Inventario">✏️</button>
        <button class="icon-btn" data-fibra-3d="${esc(p.id)}" data-fibra-modulo="${f.modulo}" title="Localizar en Almacén 3D">🧊</button>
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
/* Enlaza los botones de acción de la lista plana de latiguillos (ver,
   editar, localizar en 3D) — se llama tanto al render inicial como cada vez
   que se refresca esa lista, ya que su HTML se reemplaza entero. */
function wireFibraListaBotones(){
  document.querySelectorAll('[data-fibra-ver]').forEach(b=>{
    b.addEventListener('click', ()=> mostrarProductoEnVentana(b.dataset.fibraModulo, b.dataset.fibraBuscar));
  });
  document.querySelectorAll('[data-fibra-editar]').forEach(b=>{
    b.addEventListener('click', ()=> openForm(b.dataset.fibraModulo, b.dataset.fibraEditar, { skipRender: true, onSaved: ()=>{ if(currentPage==='fibra') renderModulePage('fibra'); } }));
  });
  document.querySelectorAll('[data-fibra-3d]').forEach(b=>{
    b.addEventListener('click', ()=> localizarProductoEn3D(b.getAttribute('data-fibra-3d'), b.dataset.fibraModulo));
  });
}
