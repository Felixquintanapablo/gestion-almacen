/* 09-tabla-pigtails.js — Tabla de Pigtails / Conectores (mismo patrón que Fibra Óptica)
   (parte de la suite; se carga en orden junto al resto de js/*.js) */
/* ============================================================
   TABLA DE PIGTAILS · CONECTORES (leída de Inventario, igual que Latiguillos)
   ============================================================
   Misma idea que la tabla de fibra óptica, pero la forma de la cuadrícula es
   distinta: aquí cada producto tiene un solo extremo de conector (no un
   par), así que no hay longitud ni simplex/duplex. Se organiza en una
   sección por tipo (Pigtail / Conector / Adaptador / Atenuador — se
   distinguen por esa palabra en el nombre), con el tipo de conector como
   fila y el tipo de fibra como columna. */
let pigtailsVista = localStorage.getItem('ui_pigtailsVista') || 'lista'; // 'lista' | 'matriz'
const PIGTAIL_TIPOS = [
  { key:'Pigtail', color:'#0891B2' },
  { key:'Conector', color:'#2563EB' },
  { key:'Adaptador', color:'#D97706' },
  { key:'Atenuador', color:'#DB2777' },
];
/* Texto completo de un producto (incluye Dolibar y Wingest). */
function _textoProd(p){
  return [p.nombre, p.categoria, p.modelo, p.equivalencia, p.notas, p.dolibar, p.wingest].filter(Boolean).join(' ').toLowerCase();
}
/* ¿Es un pigtail / conector / atenuador / adaptador DE FIBRA? Las palabras
   "adaptador" y "conector" valen para media informática (HDMI, USB, cargadores,
   keystone RJ45…), así que además tiene que haber algo de fibra en el texto
   (conector SC/LC/FC/ST, "fibra", "óptico", "pigtail", "atenuador"…). */
function _esPigtailFibra(texto){
  if(!/pigtail|conector|adaptador|atenuador/.test(texto)) return false;
  if(/latiguillo/.test(texto)) return false;
  if(!/\b(sc|lc|fc|st|mtrj|e2000)\b|fibra|fiber|fibre|[oó]ptic|pigtail|atenuador|monomodo|multimodo|\bom[34]\b/.test(texto)) return false;
  if(/rj[\s-]?45|keystone|\bcat[\s-]?[5-8]|\butp\b|hdmi|usb|vga|dvi|displayport|bnc|sata|\bpoe\b|cargador|keynet|netkey/.test(texto)) return false;
  return true;
}
/* Qué tipo es (para agrupar también los que no se han podido clasificar). */
function _tipoPigtailDe(texto){
  if(/pigtail/.test(texto)) return 'Pigtail';
  if(/atenuador/.test(texto)) return 'Atenuador';
  if(/adaptador/.test(texto)) return 'Adaptador';
  if(/conector/.test(texto)) return 'Conector';
  return null;
}
const FIBRA_CATEGORIAS_PIG = [ ...FIBRA_CATEGORIAS, { key:'SIN ESPECIFICAR', color:'#64748B' } ];
let pigtailsTipoFiltro = localStorage.getItem('ui_pigtailsTipo') || 'Todos';
let _motivoPig = '';
function _parsearPigtailConector(p){
  const texto = _textoProd(p);
  // "Latiguillo" manda: va SOLO a su tabla aunque también diga "conector".
  if(!_esPigtailFibra(texto)) return null;
  const tipo = _tipoPigtailDe(texto);
  if(!tipo) return null;

  let categoria = null;
  if(/\bom4\b/.test(texto)) categoria = 'OM4';
  else if(/\bom3\b/.test(texto)) categoria = 'OM3';
  else if(/multim|multi[\s-]?modo|multi[\s-]?mode|\bmm\b|\bom1\b|\bom2\b|50\s*\/?\s*125|62[.,]?5\s*\/?\s*125/.test(texto)) categoria = 'MULTIMODO 50-125';
  else if(/monom|mono[\s-]?modo|single[\s-]?mode|\bsm\b|\bos1\b|\bos2\b|9\s*\/?\s*125|g[.\s-]?65[27]/.test(texto)) categoria = 'MONOMODO';

  // Un solo extremo de conector (no un par, a diferencia de los latiguillos).
  const mm = /\b(SC|LC|FC|ST|MTRJ|E2000)(?:\s*\/?\s*(APC|UPC|SPC|PC)\b|([AU])(?![a-z0-9])|\b)/i.exec(texto);
  if(!mm){ _motivoPig = 'falta el tipo de conector (SC, LC, FC, ST…)'; return null; }
  let pulido = mm[2] ? mm[2].toUpperCase() : (mm[3] ? (mm[3].toUpperCase()==='A' ? 'APC' : 'UPC') : '');
  if(pulido === 'SPC') pulido = 'UPC';
  const conector = pulido ? `${mm[1].toUpperCase()}/${pulido}` : mm[1].toUpperCase();
  // Sin tipo de fibra: con pulido APC solo puede ser monomodo; si no, queda en "SIN ESPECIFICAR" (se ve igualmente en la tabla).
  if(!categoria) categoria = pulido === 'APC' ? 'MONOMODO' : 'SIN ESPECIFICAR';

  return { tipo, categoria, conector, ubicacion:(p.ubicacion||'').trim(), stock: Number(p.stock)||0, producto:p };
}
async function _construirMatrizPigtails(){
  const invADTI = (await getList('inventario')).map(p=>({...p, _modulo:'inventario'}));
  const invISP = (await getList('inventario_isp')).map(p=>({...p, _modulo:'inventario_isp'}));
  const invANX = (await getList('inventario_anxanet')).map(p=>({...p, _modulo:'inventario_anxanet'}));
  const todos = [...invADTI, ...invISP, ...invANX];
  const porTipo = {};
  const sinClasificar = [];
  const conteo = {};
  todos.forEach(p=>{
    const r = _parsearPigtailConector(p);
    if(!r){
      const texto = _textoProd(p);
      if(_esPigtailFibra(texto) && String(p.ubicacion||'').trim()) sinClasificar.push(Object.assign({}, p, {_motivo:_motivoPig, _tipoPig:_tipoPigtailDe(texto)}));
      return;
    }
    conteo[r.tipo] = (conteo[r.tipo]||0) + 1;
    if(!porTipo[r.tipo]) porTipo[r.tipo] = {};
    if(!porTipo[r.tipo][r.conector]) porTipo[r.tipo][r.conector] = {};
    if(!porTipo[r.tipo][r.conector][r.categoria]) porTipo[r.tipo][r.conector][r.categoria] = [];
    if(r.ubicacion) porTipo[r.tipo][r.conector][r.categoria].push({ubicacion:r.ubicacion, stock:r.stock});
  });
  return { porTipo, sinClasificar, conteo };
}
function _renderMatrizPigtailsHtml(porTipo){
  const secciones = PIGTAIL_TIPOS.filter(t => porTipo[t.key] && Object.keys(porTipo[t.key]).length && (pigtailsTipoFiltro==='Todos' || pigtailsTipoFiltro===t.key));
  if(!secciones.length){
    return '<div class="empty-note">No se ha encontrado ningún Pigtail, Conector, Adaptador o Atenuador clasificable en Inventario ADTI/ISP todavía. Revisa que el nombre incluya esa palabra y que el tipo de conector y el tipo de fibra (monomodo/multimodo/OM3/OM4) estén en algún sitio del nombre, modelo, Wingest o notas.</div>';
  }
  const estantes = _recogerEstantes(porTipo);
  const leyenda = estantes.length ? `<div style="font-size:12px;color:var(--text-dim);margin:0 0 8px;">${estantes.map(esc).join(' y ')} = estante</div>` : '';
  const bloques = secciones.map(({key:tipo, color})=>{
    const filas = Object.keys(porTipo[tipo]).sort((a,b)=> a.localeCompare(b));
    // Solo los tipos de fibra que tienen algún producto en esta sección.
    const cats = FIBRA_CATEGORIAS_PIG.filter(({key:cat})=> filas.some(c=> (porTipo[tipo][c][cat]||[]).length));
    const headCat = cats.map(({key:cat})=> `<th style="text-align:center;background:${color};color:#fff;">${esc(cat)}</th>`).join('');
    const filasHtml = filas.map(conector=>{
      const celdas = cats.map(({key:cat})=>{
        const arr = porTipo[tipo][conector][cat] || [];
        const { html: val, tooltip } = _formatCeldaConStock(arr);
        return `<td style="text-align:center;${val?'':'color:#CBD5E1;'}" ${tooltip?`title="${esc(tooltip)}"`:''}>${val || '—'}</td>`;
      }).join('');
      return `<tr><td style="font-weight:700;white-space:nowrap;">${esc(conector)}</td>${celdas}</tr>`;
    }).join('');
    return `
    <div style="flex:1 1 calc(50% - 8px);min-width:300px;">
      <div style="background:${color};color:#fff;font-weight:800;padding:6px 12px;border-radius:8px 8px 0 0;font-size:12px;">${esc(tipo)}</div>
      <div class="fibra-matriz-wrap">
        <table class="fibra-matriz-table">
          <thead><tr><th style="background:${color};color:#fff;">CONECTOR</th>${headCat}</tr></thead>
          <tbody>${filasHtml}</tbody>
        </table>
      </div>
    </div>`;
  }).join('');
  return leyenda + `<div style="display:flex;flex-wrap:wrap;gap:16px;align-items:flex-start;">${bloques}</div>`;
}
/* Botones para ver cada tipo por separado (Pigtails, Conectores, Atenuadores,
   Adaptadores) con cuántos productos hay de cada uno. */
async function _pigFiltrar(t){
  pigtailsTipoFiltro = t;
  try{ localStorage.setItem('ui_pigtailsTipo', t); }catch(e){}
  const area = document.getElementById('pigtails-matriz-area');
  if(area){ area.innerHTML = await renderPigtailsMatrizContenido(); wireArreglarClasificacionBotones(); }
}
async function renderPigtailsMatrizContenido(){
  const { porTipo, sinClasificar, conteo } = await _construirMatrizPigtails();
  const sinPorTipo = {};
  sinClasificar.forEach(p=>{ const t = p._tipoPig || 'Otros'; sinPorTipo[t] = (sinPorTipo[t]||0) + 1; });
  const tipos = PIGTAIL_TIPOS.map(t=>({ key:t.key, color:t.color, n:(conteo[t.key]||0) + (sinPorTipo[t.key]||0) })).filter(t=> t.n > 0);
  if(pigtailsTipoFiltro !== 'Todos' && !tipos.some(t=>t.key===pigtailsTipoFiltro)) pigtailsTipoFiltro = 'Todos';
  const total = tipos.reduce((n,t)=> n + t.n, 0);
  const chip = (key, label, color, n)=> {
    const act = pigtailsTipoFiltro === key;
    return `<button type="button" onclick="_pigFiltrar('${key}')" style="cursor:pointer;border:2px solid ${color};border-radius:999px;padding:5px 14px;font-size:13px;font-weight:700;font-family:inherit;background:${act?color:'#fff'};color:${act?'#fff':color};">${label} <span style="opacity:.85;font-weight:600;">· ${n}</span></button>`;
  };
  const chips = tipos.length ? `<div style="display:flex;flex-wrap:wrap;gap:8px;margin-bottom:14px;">
      ${chip('Todos','Todos','#475569',total)}
      ${tipos.map(t=> chip(t.key, t.key + ({Atenuador:'es',Conector:'es',Adaptador:'es'}[t.key]||'s'), t.color, t.n)).join('')}
    </div>` : '';
  const visibles = sinClasificar.filter(p=> pigtailsTipoFiltro==='Todos' || p._tipoPig===pigtailsTipoFiltro);
  const aviso = visibles.length ? `
    <div class="empty-note" style="margin-bottom:16px;border-color:#D97706;">
      <div style="margin-bottom:8px;">⚠️ Hay ${visibles.length} producto${visibles.length===1?'':'s'} de fibra que no se ${visibles.length===1?'ha':'han'} podido colocar en la tabla:</div>
      <div style="display:flex;flex-wrap:wrap;gap:6px;">
        ${visibles.slice(0,12).map(p=>`
          <button class="icon-btn" data-arreglar-clasif="${esc(p.id)}" data-arreglar-modulo="${p._modulo}" style="width:auto;padding:2px 10px;height:auto;font-size:11.5px;gap:5px;">
            🔧 ${esc(p.nombre||p.codigo||'—')}${p._motivo?` <span style="color:#B45309;font-weight:400;">— ${esc(p._motivo)}</span>`:''}
          </button>`).join('')}
        ${visibles.length>12 ? `<span style="color:var(--text-dim);font-size:11.5px;align-self:center;">y ${visibles.length-12} más…</span>` : ''}
      </div>
    </div>` : '';
  return chips + aviso + _renderMatrizPigtailsHtml(porTipo);
}
async function _listaPlanaPigtails(){
  const invADTI = (await getList('inventario')).map(p=>({...p, _modulo:'inventario'}));
  const invISP = (await getList('inventario_isp')).map(p=>({...p, _modulo:'inventario_isp'}));
  const invANX = (await getList('inventario_anxanet')).map(p=>({...p, _modulo:'inventario_anxanet'}));
  const todos = [...invADTI, ...invISP, ...invANX];
  const filas = [];
  todos.forEach(p=>{
    if(!_esPigtailFibra(_textoProd(p))) return;
    const r = _parsearPigtailConector(p);
    filas.push({ producto:p, modulo:p._modulo, clasificado: !!r, tipo: r?r.tipo:null, categoria: r?r.categoria:null, conector: r?r.conector:null });
  });
  filas.sort((a,b)=>{
    const ta = a.tipo || 'zzz', tb = b.tipo || 'zzz';
    if(ta !== tb) return ta.localeCompare(tb);
    return String(a.producto.nombre||'').localeCompare(String(b.producto.nombre||''), 'es');
  });
  return filas;
}
async function renderListaPigtailsContenido(){
  const filas = await _listaPlanaPigtails();
  if(!filas.length){
    return '<div class="empty-note">No se ha encontrado ningún Pigtail, Conector, Adaptador o Atenuador en Inventario ADTI/ISP todavía.</div>';
  }
  const filasHtml = filas.map(f=>{
    const p = f.producto;
    const badgeClasif = f.clasificado
      ? `<span class="cat-tag" style="background:#05966933;color:#059669;">${esc(f.tipo)} · ${esc(f.conector)} · ${esc(f.categoria)}</span>`
      : `<span class="cat-tag" style="background:#D9770633;color:#D97706;">⚠️ Sin clasificar del todo</span>`;
    return `<tr data-search="${esc(((p.nombre||'')+' '+(p.ubicacion||'')).toLowerCase())}">
      <td>${renderThumb(p.imagen)}</td>
      <td><span style="white-space:normal;word-break:break-word;display:inline-block;width:100%;box-sizing:border-box;">${esc(p.nombre||'—')}</span></td>
      <td>${badgeClasif}</td>
      <td><span style="white-space:normal;word-break:break-word;display:inline-block;width:100%;box-sizing:border-box;">${esc(p.ubicacion||'—')}</span></td>
      <td>${Number(p.stock)||0}</td>
      <td><span class="cat-tag" style="background:#64748B33;color:#94A3B8;">${_tipoFromInventarioKey(f.modulo)}</span></td>
      <td><div class="row-actions">
        <button class="icon-btn" data-pigtail-ver="${esc(p.id)}" data-pigtail-modulo="${f.modulo}" data-pigtail-buscar="${esc(p.codigo || p.nombre || '')}" title="Ver en Inventario">👁️</button>
        <button class="icon-btn" data-pigtail-editar="${esc(p.id)}" data-pigtail-modulo="${f.modulo}" title="Editar en Inventario">✏️</button>
        <button class="icon-btn" data-pigtail-3d="${esc(p.id)}" data-pigtail-modulo="${f.modulo}" title="Localizar en Almacén 3D">🧊</button>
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
function wirePigtailsListaBotones(){
  document.querySelectorAll('[data-pigtail-ver]').forEach(b=>{
    b.addEventListener('click', ()=> mostrarProductoEnVentana(b.dataset.pigtailModulo, b.dataset.pigtailBuscar));
  });
  document.querySelectorAll('[data-pigtail-editar]').forEach(b=>{
    b.addEventListener('click', ()=> openForm(b.dataset.pigtailModulo, b.dataset.pigtailEditar, { skipRender: true, onSaved: ()=>{ if(currentPage==='pigtails') renderModulePage('pigtails'); } }));
  });
  document.querySelectorAll('[data-pigtail-3d]').forEach(b=>{
    b.addEventListener('click', ()=> localizarProductoEn3D(b.getAttribute('data-pigtail-3d'), b.dataset.pigtailModulo));
  });
}
/* Botón "🔧 arreglar" de los avisos de "sin clasificar del todo" (tanto en
   la tabla de Fibra Óptica como en la de Pigtails/Conectores/Atenuadores):
   abre directamente la ficha del producto en Inventario para completar lo
   que falte, y al guardar refresca la vista de tabla que se estuviera
   viendo — sin tener que ir a buscarlo a mano en Inventario. */
/* Cuenta cuántos latiguillos, pigtails/conectores/atenuadores y cables de
   red hay clasificados (y sin clasificar) en Inventario ADTI+ISP — para la
   tarjeta-resumen del Inicio, que sustituye a las 3 tarjetas automáticas de
   estos módulos (esas mostraban "0" siempre, porque leían del
   almacenamiento propio antiguo que ya no se usa desde que todo viene de
   Inventario). */
async function _contarResumenFibraGlobal(){
  const invADTI = await getList('inventario');
  const invISP = await getList('inventario_isp');
  const invANX = await getList('inventario_anxanet');
  const todos = [...invADTI, ...invISP, ...invANX];
  let latiguillos = 0, pigtails = 0, cablesred = 0, sinClasificar = 0;
  todos.forEach(p=>{
    if(_parsearLatiguillo(p)){ latiguillos++; return; }
    if(_parsearPigtailConector(p)){ pigtails++; return; }
    if(_parsearCableRed(p)){ cablesred++; return; }
  });
  // Mismo criterio que las tres páginas y el aviso de «Sin clasificar del todo»:
  // se cuenta exactamente lo que ellas listan, ni más ni menos.
  const f = await _construirMatrizFibra(), g = await _construirMatrizPigtails(), c = await _construirMatrizCablesRed();
  sinClasificar = f.sinClasificar.length + g.sinClasificar.length + c.sinClasificar.length;
  return { latiguillos, pigtails, cablesred, sinClasificar };
}
function wireArreglarClasificacionBotones(){
  document.querySelectorAll('[data-arreglar-clasif]').forEach(b=>{
    b.addEventListener('click', ()=> openForm(b.dataset.arreglarModulo, b.dataset.arreglarClasif, {
      skipRender: true,
      onSaved: async ()=>{
        if(currentPage==='fibra' && fibraVista==='matriz'){
          const area = document.getElementById('fibra-matriz-area');
          if(area) area.innerHTML = await renderFibraMatrizContenido();
          wireArreglarClasificacionBotones();
        } else if(currentPage==='pigtails' && pigtailsVista==='matriz'){
          const area = document.getElementById('pigtails-matriz-area');
          if(area) area.innerHTML = await renderPigtailsMatrizContenido();
          wireArreglarClasificacionBotones();
        } else if(currentPage==='cablesred' && cablesRedVista==='matriz'){
          const area = document.getElementById('cablesred-matriz-area');
          if(area) area.innerHTML = await renderCablesRedMatrizContenido();
          wireArreglarClasificacionBotones();
        }
        // Si el aviso conjunto de "sin clasificar" está abierto, se
        // refresca también (puede estar abierto a la vez que cualquiera de
        // las páginas de arriba, o solo).
        const modalConjunto = document.getElementById('modal-box-2');
        if(modalConjunto && modalConjunto.dataset.vista === 'sinclasificar-todo') await mostrarSinClasificarTodo();
      }
    }));
  });
}
/* Reúne los "sin clasificar del todo" de Fibra Óptica, Pigtails/Conectores/
   Atenuadores y Cable de Red en una sola lista — para no tener que mirar
   las 3 pestañas por separado cada vez que se quiere revisar qué falta por
   completar. */
async function _recopilarSinClasificarTodo(){
  const [fibra, pigtails, cablesred] = await Promise.all([
    _construirMatrizFibra(),
    _construirMatrizPigtails(),
    _construirMatrizCablesRed(),
  ]);
  return [
    ...fibra.sinClasificar.map(p=>({ p, origen:'🧵 Latiguillo', modulo: _inventarioKeyFromTipo(p._inv) })),
    ...pigtails.sinClasificar.map(p=>({ p, origen:'🪢 Pigtail/Conector/Atenuador', modulo: p._modulo })),
    ...cablesred.sinClasificar.map(p=>({ p, origen:'🖧 Cable de Red', modulo: p._modulo })),
  ];
}
/* Ventana con todos los "sin clasificar del todo" juntos, cada uno con su
   origen (a qué tabla pertenecería) y su botón para arreglarlo directamente
   desde aquí, sin tener que ir tabla por tabla. */
async function mostrarSinClasificarTodo(){
  const todos = await _recopilarSinClasificarTodo();
  const box = document.getElementById('modal-box-2');
  box.dataset.vista = 'sinclasificar-todo';
  const filas = todos.length ? todos.map(({p, origen, modulo})=> `
    <div class="task-row" style="align-items:flex-start;gap:10px;">
      <span class="task-dot" style="background:#D97706;margin-top:6px;"></span>
      <div style="flex:1;">
        <div style="font-weight:700;margin-bottom:2px;">${esc(p.nombre||p.codigo||'—')}</div>
        <div style="font-size:12px;color:var(--text-dim);">${esc(origen)} · ${_tipoFromInventarioKey(modulo)}</div>
      </div>
      <button class="icon-btn" data-arreglar-clasif="${esc(p.id)}" data-arreglar-modulo="${modulo}" style="width:auto;padding:0 12px;height:30px;font-size:11.5px;font-weight:700;gap:5px;">🔧 Arreglar</button>
    </div>`).join('') : '<div class="empty-note">No hay ningún latiguillo, pigtail/conector/atenuador ni cable de red sin clasificar ahora mismo — todo en orden.</div>';

  box.innerHTML = `
    <button class="modal-x-close" id="sinclasificar-todo-close">✕</button>
    <h2>⚠️ Sin clasificar del todo (${todos.length})</h2>
    <p style="color:var(--text-dim);font-size:13px;margin:-8px 0 16px;">Todo lo que falta por completar en Latiguillos, Pigtails/Conectores/Atenuadores y Cable de Red, junto en un solo sitio.</p>
    <div class="tasks-panel" style="max-height:55vh;overflow-y:auto;box-shadow:none;border:none;padding:0;">${filas}</div>
  `;
  document.getElementById('modal-overlay-2').classList.add('active');
  box.scrollTop = 0;
  document.getElementById('sinclasificar-todo-close').addEventListener('click', ()=> closeModal('modal-overlay-2'));
  wireArreglarClasificacionBotones();
}
/* Exporta la tabla de Pigtails/Conectores a PDF, con el mismo método de
   "construir y comprobar" que la de Fibra Óptica: busca la letra más grande
   que quepa en una sola hoja y luego estira el aire entre filas para
   aprovechar el hueco que quede. Aquí caben muchas menos columnas (solo 4
   tipos de fibra), así que casi siempre sale grande y cómodo. */
async function exportPigtailsMatrizPDF(){
  if(typeof window.jspdf === 'undefined'){ toast('No se pudo cargar el generador de PDF (revisa tu conexión a internet)', '⚠️'); return; }
  const { porTipo } = await _construirMatrizPigtails();
  const secciones = PIGTAIL_TIPOS.filter(t => porTipo[t.key] && Object.keys(porTipo[t.key]).length);
  if(!secciones.length){ toast('No hay ningún Pigtail/Conector/Adaptador/Atenuador clasificado que exportar todavía.', '⚠️'); return; }
  const specs = secciones.map(({key:tipo, color})=>{
    const filas = Object.keys(porTipo[tipo]).sort((a,b)=> a.localeCompare(b));
    const cats = FIBRA_CATEGORIAS_PIG.filter(({key:cat})=> filas.some(c=> (porTipo[tipo][c][cat]||[]).length));
    const body = filas.map(c=> [c, ...cats.map(({key:cat})=> _formatCeldaConStockPDF(porTipo[tipo][c][cat] || []))]);
    return { key:tipo, color, head:[['CONECTOR', ...cats.map(c=>c.key)]], body, nCols:1 + cats.length };
  });
  await _pdfMatrizCompacta({ titulo:'Tabla de Pigtail, Conectores, Atenuadores', archivo:'tabla_pigtails_conectores.pdf', estantes:_recogerEstantes(porTipo), secciones:specs });
}
