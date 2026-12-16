/* ══════════════════════════════════════════════════════════════════════
   COMPARAR CON WINGEST (PDF)
   ══════════════════════════════════════════════════════════════════════
   Lee el PDF de "Listado de Inventario stock" (el informe de Wingest/ADQA),
   extrae cada fila (descripción + stock) y lo compara con el inventario de
   la app, emparejando por el campo "Wingest" (equivalencia) y, si no hay,
   por el nombre del producto. Muestra:
     1) Diferencias de stock entre lo que dice Wingest y lo que hay en la app.
     2) Productos que salen en el PDF de Wingest pero no se han encontrado
        en la app (posibles faltas reales).
     3) Productos de la app con Wingest relleno que no aparecen en el PDF.
   Para las filas sin una coincidencia exacta, se busca la coincidencia más
   parecida que haya y se enseña igualmente (marcada como "revisar"), en
   vez de darla directamente por "no encontrada" — así se puede juzgar a
   ojo si es una falta real o solo una diferencia de cómo está escrito el
   nombre.
   ══════════════════════════════════════════════════════════════════════ */

if(typeof pdfjsLib !== 'undefined'){
  pdfjsLib.GlobalWorkerOptions.workerSrc = 'https://cdnjs.cloudflare.com/ajax/libs/pdf.js/3.11.174/pdf.worker.min.js';
}

/* Guarda el progreso de la comparación (filas corregidas/confirmadas) en
   el propio navegador, para poder cerrar la ventana y seguir después sin
   perder lo ya revisado. No sube nada a internet: es el mismo almacén
   (IndexedDB) que ya usa la app para guardar la carpeta conectada. */
async function _cwGuardarProgreso(key){
  const datos = window._cwUltimaComparacion;
  if(!datos) return;
  try{
    const wrap = document.querySelector('#modal-box-2 .table-wrap');
    await _idbSet('wingest_progreso_' + key, {
      guardadoEl: new Date().toISOString(),
      filasCorregidas: datos.filasCorregidas,
      faltanEnWingest: datos.faltanEnWingest.map(it=> ({ id:it.id, nombre:it.nombre, equivalencia:it.equivalencia, stock:it.stock })),
      scrollTop: wrap ? wrap.scrollTop : 0,
    });
  } catch(err){ console.error('No se pudo guardar el progreso de Wingest:', err); }
}
async function _cwCargarProgreso(key){
  try{ return await _idbGet('wingest_progreso_' + key); }
  catch(err){ return null; }
}
async function _cwBorrarProgreso(key){
  try{ await _idbDelete('wingest_progreso_' + key); } catch(err){ /* nada que borrar */ }
}

let _cwKeyActual = 'inventario';
function _cwNombreInv(){ return _cwKeyActual==='inventario_isp' ? 'ISP' : (_cwKeyActual==='inventario_anxanet' ? 'ANXANET' : 'ADTI'); }
function abrirCompararWingestModal(key){
  _cwKeyActual = key;
  const box = document.getElementById('modal-box-2');
  box.classList.add('modal-xl');
  box.innerHTML = `
    <button class="modal-x-close" id="cw-close">✕</button>
    <h2>📄 Comparar con Wingest (PDF)</h2>
    <div style="padding:4px 2px;">
      <p style="font-size:13px;color:var(--text-dim);line-height:1.5;margin:-8px 0 16px;">
        Sube el PDF de <b>"Listado de Inventario stock"</b> de Wingest. Se compara cada
        producto por el campo <b>Wingest</b> (y por el nombre si no lo tiene) y se avisa
        de las diferencias de stock y de los productos que falten en un lado o en otro.
      </p>
      <label class="cw-drop" id="cw-drop" for="cw-file-input" style="display:flex;flex-direction:column;align-items:center;justify-content:center;gap:8px;border:2px dashed var(--border);border-radius:10px;padding:28px 16px;cursor:pointer;text-align:center;">
        <span style="font-size:28px;">📄</span>
        <span id="cw-drop-label" style="font-size:13px;font-weight:600;">Haz clic para elegir el PDF de Wingest, o arrástralo aquí</span>
        <span style="font-size:11.5px;color:var(--text-dim);">Solo se lee dentro de tu navegador, no se envía a ningún sitio</span>
      </label>
      <input type="file" id="cw-file-input" accept="application/pdf,.pdf" style="display:none;">
      <div id="cw-progreso" style="display:none;margin-top:14px;font-size:13px;color:var(--text-dim);">⏳ Leyendo el PDF…</div>
      <div id="cw-resultado" style="margin-top:16px;"></div>
    </div>`;
  document.getElementById('modal-overlay-2').classList.add('active');
  document.getElementById('cw-close').addEventListener('click', ()=> closeModal('modal-overlay-2'));
  const input = document.getElementById('cw-file-input');
  input.addEventListener('change', ()=>{
    const f = input.files && input.files[0];
    if(!f) return;
    document.getElementById('cw-drop-label').textContent = '📄 ' + f.name;
    ejecutarComparacionWingest(key, f);
  });
  // Si hay una comparación sin terminar guardada de antes, ofrece
  // continuarla en vez de obligar a subir el PDF otra vez desde cero.
  _cwCargarProgreso(key).then(guardado=>{
    if(!guardado || !guardado.filasCorregidas || !guardado.filasCorregidas.length) return;
    const fecha = new Date(guardado.guardadoEl).toLocaleString('es-ES', {day:'2-digit',month:'2-digit',hour:'2-digit',minute:'2-digit'});
    const drop = document.getElementById('cw-drop');
    const banner = document.createElement('div');
    banner.style.cssText = 'display:flex;align-items:center;gap:10px;flex-wrap:wrap;background:rgba(56,189,248,.08);border:1px solid rgba(56,189,248,.3);border-radius:10px;padding:10px 14px;margin-bottom:14px;font-size:12.5px;';
    banner.innerHTML = `
      <span>💾 Tienes una comparación sin terminar, guardada el ${fecha} (${guardado.filasCorregidas.length} filas).</span>
      <button class="btn btn-primary" id="cw-continuar" style="margin-left:auto;padding:6px 14px;font-size:12.5px;">Continuar donde lo dejé</button>
      <button class="btn btn-ghost" id="cw-empezar-de-nuevo" style="padding:6px 14px;font-size:12.5px;">Empezar de nuevo</button>`;
    drop.before(banner);
    document.getElementById('cw-continuar').addEventListener('click', async ()=>{
      const items = await getList(key);
      const filas = guardado.filasCorregidas;
      window._cwUltimaComparacion = { filasCorregidas: filas, faltanEnWingest: guardado.faltanEnWingest || [], items };
      window._cwUltimaComparacionKey = key;
      const resultado = document.getElementById('cw-resultado');
      const numDiferencias = filas.filter(f=> f.tipo==='diferencia').length;
      const numFaltanApp = filas.filter(f=> f.tipo==='falta'||f.tipo==='revisar').length;
      _cwRenderVistaUnica(key, resultado, filas, guardado.faltanEnWingest || [], filas.length, numDiferencias, numFaltanApp);
      banner.remove();
      drop.style.display = 'none';
      if(guardado.scrollTop){
        const wrap = resultado.querySelector('.table-wrap');
        if(wrap) wrap.scrollTop = guardado.scrollTop;
      }
    });
    document.getElementById('cw-empezar-de-nuevo').addEventListener('click', async ()=>{
      await _cwBorrarProgreso(key);
      banner.remove();
    });
  });
}

/* Quita acentos, pasa a mayúsculas, colapsa espacios y quita signos que no
   aportan nada a la comparación (asteriscos, puntuación suelta…) — así
   "Cable Fibra SM LCU-LCU  2M DX" y "CABLE FIBRA SM LCU-LCU 2M DX*" se
   consideran el mismo producto. */
function _cwNormalizar(s){
  return String(s||'')
    .normalize('NFD').replace(/[\u0300-\u036f]/g,'')
    .toUpperCase()
    .replace(/[*"'`]/g,'')
    .replace(/[.,](?=\s|$)/g,'')
    .replace(/\s+/g,' ')
    .trim();
}

/* Parecido entre dos textos ya normalizados, de 0 a 1, basado en cuántas
   palabras comparten (ignorando el orden) — suficiente para detectar
   "es casi seguro el mismo producto" sin necesitar una librería aparte. */
function _cwParecido(a, b){
  if(!a || !b) return 0;
  if(a === b) return 1;
  if(a.includes(b) || b.includes(a)) return 0.9;
  const wa = new Set(a.split(' ').filter(w=>w.length>1));
  const wb = new Set(b.split(' ').filter(w=>w.length>1));
  if(!wa.size || !wb.size) return 0;
  let comunes = 0;
  wa.forEach(w=>{ if(wb.has(w)) comunes++; });
  return comunes / Math.max(wa.size, wb.size);
}

/* Convierte "3.000" / "-0" / "1.876" (formato del PDF, punto de millares,
   sin decimales) a un número normal de JS. */
function _cwNumero(tok){
  const n = parseInt(String(tok).replace(/\./g,''), 10);
  return isNaN(n) ? 0 : n;
}

/* Un stock negativo no tiene sentido real (es un error de datos, tanto en
   Wingest como en la app) — se trata siempre como 0 en vez de arrastrar el
   número negativo a las comparaciones, correcciones y PDF/Excel. */
function _cwClampStock(n){
  const v = Number(n) || 0;
  return v < 0 ? 0 : v;
}

/* Extrae las líneas de texto del PDF (una por fila de la tabla), agrupando
   los fragmentos de texto de pdf.js por su posición vertical (misma "y" =
   misma línea) y ordenándolos de izquierda a derecha dentro de cada línea. */
async function _cwExtraerLineas(file){
  const buf = await file.arrayBuffer();
  const pdf = await pdfjsLib.getDocument({ data: buf }).promise;
  const lineas = [];
  for(let p=1; p<=pdf.numPages; p++){
    const page = await pdf.getPage(p);
    const contenido = await page.getTextContent();
    const porY = {};
    contenido.items.forEach(it=>{
      if(!it.str || !it.str.trim()) return;
      const y = Math.round(it.transform[5]);
      if(!porY[y]) porY[y] = [];
      porY[y].push({ x: it.transform[4], texto: it.str });
    });
    Object.keys(porY).map(Number).sort((a,b)=> b-a).forEach(y=>{
      const linea = porY[y].sort((a,b)=> a.x-b.x).map(t=>t.texto).join(' ').replace(/\s+/g,' ').trim();
      if(linea) lineas.push(linea);
    });
  }
  return lineas;
}

/* De cada línea de texto extrae los datos completos de la fila (Artículo,
   Ubicación tal cual venía en el PDF, Descripción, Entrar, Salir, Stock,
   Valor Unitario, Valor Stock) si la línea encaja con el patrón de una fila
   de artículo (termina en 5 números). Las líneas de cabecera, pie de
   página o totales no encajan y se descartan solas. Se guardan también
   Entrar/Salir/Valores tal cual, para poder reconstruir un PDF corregido
   sin perder esas columnas. */
function _cwParsearFilas(lineas){
  const filas = [];
  const esNumero = t => /^-?[\d.,]+$/.test(t);
  const esCodigo = t => /^[A-Za-z0-9./-]{1,14}$/.test(t) && !/^\d+[.,]\d+$/.test(t);
  lineas.forEach(linea=>{
    const tokens = linea.split(' ').filter(Boolean);
    if(tokens.length < 6) return;
    const ultimos5 = tokens.slice(-5);
    if(!ultimos5.every(esNumero)) return;
    let resto = tokens.slice(0, -5);
    // Separa hasta 2 tokens iniciales tipo "código" (Artículo / Ubicación),
    // solo si sigue quedando suficiente texto detrás para ser descripción.
    const codigos = [];
    while(codigos.length < 2 && resto.length > 1 && esCodigo(resto[0])){
      codigos.push(resto[0]);
      resto = resto.slice(1);
    }
    const descripcion = resto.join(' ').trim();
    if(!descripcion || descripcion.length < 3) return;
    if(/^(Almacen|Fecha|Pagina|Listado|Valor total|Articulo)\b/i.test(descripcion)) return;
    // El Artículo es siempre un código solo de dígitos y largo (9+); si el
    // único código capturado no encaja con eso, es más probable que sea
    // la Ubicación (p.ej. "EP-15", "A10") y el Artículo venga en blanco.
    let articulo = '', ubicacionOriginal = '';
    if(codigos.length === 2){ articulo = codigos[0]; ubicacionOriginal = codigos[1]; }
    else if(codigos.length === 1){
      if(/^\d{9,}$/.test(codigos[0])) articulo = codigos[0];
      else ubicacionOriginal = codigos[0];
    }
    filas.push({
      articulo, ubicacionOriginal, descripcion,
      entrar: ultimos5[0], salir: ultimos5[1],
      stock: _cwClampStock(_cwNumero(ultimos5[2])),
      valorUnitario: ultimos5[3], valorStock: ultimos5[4],
    });
  });
  return filas;
}

async function ejecutarComparacionWingest(key, file){
  _cwKeyActual = key;
  const progreso = document.getElementById('cw-progreso');
  const resultado = document.getElementById('cw-resultado');
  progreso.style.display = 'block';
  resultado.innerHTML = '';
  try{
    const lineas = await _cwExtraerLineas(file);
    const filasPdf = _cwParsearFilas(lineas);
    if(!filasPdf.length){
      progreso.style.display = 'none';
      resultado.innerHTML = `<div class="empty-state"><div class="es-icon">⚠️</div><div class="es-title">No se ha podido leer ninguna fila</div><div>Comprueba que es el PDF correcto de "Listado de Inventario stock".</div></div>`;
      return;
    }
    const items = await getList(key);
    // Aviso de productos repetidos dentro del propio PDF de Wingest (misma
    // descripción en más de una fila) — para no contar mal el stock si en
    // realidad son dos líneas del mismo artículo.
    const conteoDescripciones = {}, primeraDescPorClave = {};
    filasPdf.forEach(fila=>{
      const nd = _cwNormalizar(fila.descripcion);
      if(!(nd in primeraDescPorClave)) primeraDescPorClave[nd] = fila.descripcion;
      conteoDescripciones[nd] = (conteoDescripciones[nd] || 0) + 1;
    });
    const duplicadosPdf = Object.entries(conteoDescripciones)
      .filter(([,c])=> c > 1)
      .map(([nd,c])=> ({ descripcion: primeraDescPorClave[nd], veces: c }));
    // Índices para emparejar rápido por coincidencia exacta normalizada.
    const porWingest = {}, porNombre = {};
    items.forEach(it=>{
      const w = _cwNormalizar(it.equivalencia);
      const n = _cwNormalizar(it.nombre);
      if(w){ (porWingest[w] = porWingest[w] || []).push(it); }
      if(n){ (porNombre[n] = porNombre[n] || []).push(it); }
    });

    const usados = new Set(); // ids de items de la app ya emparejados con alguna fila del PDF
    const diferencias = [];   // emparejado, pero el stock no coincide
    const faltanEnApp = [];   // fila del PDF sin equivalente claro en la app
    const filasCorregidas = []; // TODAS las filas, con Ubicación/Stock corregidos y la opinión de cada una, para verlo todo junto en una sola tabla

    filasPdf.forEach(fila=>{
      const nd = _cwNormalizar(fila.descripcion);
      let match = (porWingest[nd] && porWingest[nd][0]) || (porNombre[nd] && porNombre[nd][0]);
      let confianza = match ? 1 : 0;
      if(!match){
        // Sin coincidencia exacta: busca la más parecida entre todo el
        // inventario, para poder distinguir "falta de verdad" de "es el
        // mismo producto pero escrito distinto".
        let mejor = null, mejorScore = 0;
        items.forEach(it=>{
          const s = Math.max(_cwParecido(nd, _cwNormalizar(it.equivalencia)), _cwParecido(nd, _cwNormalizar(it.nombre)));
          if(s > mejorScore){ mejorScore = s; mejor = it; }
        });
        if(mejorScore >= 0.72){ match = mejor; confianza = mejorScore; }
        else if(mejorScore >= 0.4){
          faltanEnApp.push({ fila, sugerencia: mejor, score: mejorScore });
          filasCorregidas.push({ ...fila, ubicacionNueva: fila.ubicacionOriginal, stockNuevo: fila.stock, emparejado: false, tipo:'revisar', sugerenciaId: mejor.id, sugerenciaNombre: mejor.nombre, sugerenciaUbicacion: mejor.ubicacion||'', sugerenciaStock: _cwClampStock(mejor.stock), score: mejorScore });
          return;
        } else {
          faltanEnApp.push({ fila, sugerencia: null, score: 0 });
          filasCorregidas.push({ ...fila, ubicacionNueva: fila.ubicacionOriginal, stockNuevo: fila.stock, emparejado: false, tipo:'falta', sugerenciaNombre: null, score: 0 });
          return;
        }
      }
      usados.add(match.id);
      const stockAppClamp = _cwClampStock(match.stock);
      const hayDiferencia = stockAppClamp !== fila.stock;
      if(hayDiferencia){
        diferencias.push({ item: match, stockApp: stockAppClamp, stockPdf: fila.stock, confianza });
      }
      // Corrección: la Ubicación y el Stock se toman siempre de la app
      // (fuente de verdad), no del PDF de Wingest.
      filasCorregidas.push({ ...fila, ubicacionNueva: match.ubicacion || fila.ubicacionOriginal, stockNuevo: stockAppClamp, emparejado: true, item: match, tipo: hayDiferencia?'diferencia':'ok', confianza });
    });

    const faltanEnWingest = items.filter(it => it.equivalencia && !usados.has(it.id));

    window._cwUltimaComparacion = { filasCorregidas, faltanEnWingest, items };
    window._cwUltimaComparacionKey = key;
    _cwGuardarProgreso(key);
    progreso.style.display = 'none';
    _cwRenderVistaUnica(key, resultado, filasCorregidas, faltanEnWingest, filasPdf.length, diferencias.length, faltanEnApp.length, duplicadosPdf);
  } catch(err){
    console.error(err);
    progreso.style.display = 'none';
    resultado.innerHTML = `<div class="empty-state"><div class="es-icon">⚠️</div><div class="es-title">No se ha podido leer el PDF</div><div>${esc(err.message||'Error desconocido')}</div></div>`;
  }
}

/* Texto/insignia de la "opinión" de cada fila: si coincide, si hay una
   diferencia de stock, si parece la misma pero con otro nombre (revisar) o
   si no se ha encontrado nada parecido (falta real probable). Se usa tanto
   en la tabla en pantalla como en la columna "Observación" del PDF. */
function _cwOpinionTexto(f){
  if(f.tipo === 'ok') return 'Coincide';
  if(f.tipo === 'diferencia') return 'Modificación de stock';
  if(f.tipo === 'revisar') return 'Revisar';
  return 'No encontrado en inventario';
}
function _cwOpinionBadge(f){
  const color = f.tipo==='ok' ? '#3DD68C' : f.tipo==='diferencia' ? '#F0C64C' : f.tipo==='revisar' ? '#F0A83E' : '#EF5A5F';
  return `<span style="color:${color};font-weight:700;font-size:11.5px;">${esc(_cwOpinionTexto(f))}</span>`;
}

/* Pantalla única: resumen + buscador + tabla editable con la opinión de
   cada fila, todo junto (sin tener que saltar entre una vista de
   resultados y otra de edición, para no perderse). */
function _cwRenderVistaUnica(key, resultado, filas, faltanEnWingest, totalPdf, numDiferencias, numFaltanApp, duplicadosPdf){
  const filaHtml = (f, i) => {
    const cambiado = f.tipo === 'diferencia';
    const igual = f.tipo === 'ok';
    const busqueda = _cwNormalizar(f.articulo + ' ' + f.ubicacionNueva + ' ' + f.descripcion);
    return `
    <tr data-idx="${i}" data-busqueda="${esc(busqueda)}" data-tipo="${f.tipo}" style="${f.tipo==='falta'?'background:rgba(239,90,95,.12);':''}">
      <td style="white-space:nowrap;color:var(--text-dim);">${esc(f.articulo||'')}</td>
      <td>
        <span class="cw-view cw-view-ubic">${esc(f.ubicacionNueva||'—')}</span>
        <input class="cw-edit cw-edit-ubic" style="display:none;width:80px;padding:4px 6px;font-size:12px;background:var(--card-bg-2);color:var(--text);border:1px solid var(--border);border-radius:6px;" value="${esc(f.ubicacionNueva||'')}">
      </td>
      <td style="min-width:240px;">
        <span class="cw-view cw-view-desc">${esc(f.descripcion||'')}</span>
        <input class="cw-edit cw-edit-desc" style="display:none;width:100%;padding:4px 6px;font-size:12px;background:var(--card-bg-2);color:var(--text);border:1px solid var(--border);border-radius:6px;" value="${esc(f.descripcion||'')}">
        ${(f.item || f.sugerenciaId) ? `<div class="cw-edit cw-ref-inventario" style="display:none;margin-top:6px;font-size:11px;color:#38BDF8;background:rgba(56,189,248,.08);border:1px solid rgba(56,189,248,.3);border-radius:6px;padding:5px 8px;">
          📋 En el inventario ${_cwNombreInv()}: <b>${esc(f.item ? f.item.nombre : f.sugerenciaNombre)}</b><br>
          Ubicación: <b>${esc((f.item?f.item.ubicacion:f.sugerenciaUbicacion) || '—')}</b> · Stock: <b>${f.item?f.item.stock:f.sugerenciaStock}</b>
        </div>` : ''}
      </td>
      <td style="text-align:center;color:var(--text-dim);">${esc(f.entrar)}</td>
      <td style="text-align:center;color:var(--text-dim);">${esc(f.salir)}</td>
      <td style="text-align:center;color:var(--text-dim);">${f.stock}</td>
      <td style="text-align:center;${cambiado?'background:#DCFCE7;':''}">
        <span class="cw-view cw-view-stock" style="display:inline-block;font-weight:700;${igual?'border:2px solid #2563EB;border-radius:50%;width:26px;height:26px;line-height:22px;':''}${cambiado?'color:#15803D;':''}">${f.stockNuevo}</span>
        <input class="cw-edit cw-edit-stock" type="number" style="display:none;width:56px;padding:4px 6px;font-size:12px;text-align:center;background:var(--card-bg-2);color:var(--text);border:1px solid var(--border);border-radius:6px;" value="${f.stockNuevo}">
      </td>
      <td style="text-align:right;color:var(--text-dim);">${esc(f.valorUnitario)}</td>
      <td style="text-align:right;color:var(--text-dim);">${esc(f.valorStock)}</td>
      <td style="min-width:170px;">${_cwOpinionBadge(f)}</td>
      <td style="text-align:center;white-space:nowrap;">
        <button class="icon-btn cw-modificar" data-idx="${i}" title="Modificar esta fila a mano" style="width:30px;height:30px;font-size:13px;">✏️</button>
        ${(f.item || f.sugerenciaId) ? `<button class="icon-btn cw-igualar" data-idx="${i}" title="Poner el Stock y la Ubicación exactos del inventario ${_cwNombreInv()} (${f.item?esc(f.item.nombre):esc(f.sugerenciaNombre)})" style="width:30px;height:30px;font-size:13px;">🔄</button>` : ''}
        ${(f.tipo==='revisar'||f.tipo==='falta') ? `<button class="icon-btn cw-verificar" data-idx="${i}" title="Abrir el inventario para comprobar si realmente coincide con la descripción" style="width:30px;height:30px;font-size:13px;">🔍</button>` : ''}
      </td>
    </tr>`;
  };
  const filaFaltaWingest = it => `
    <tr>
      <td>${esc(it.nombre)}</td>
      <td>${esc(it.equivalencia)}</td>
      <td style="text-align:center;">${it.stock||0}</td>
    </tr>`;

  resultado.innerHTML = `
    ${duplicadosPdf && duplicadosPdf.length ? `
    <div style="display:flex;align-items:flex-start;gap:10px;background:rgba(240,168,62,.1);border:1px solid rgba(240,168,62,.35);border-radius:10px;padding:10px 14px;margin-bottom:12px;font-size:12.5px;">
      <span>⚠️</span>
      <div>
        <b>${duplicadosPdf.length} producto${duplicadosPdf.length>1?'s':''} aparece${duplicadosPdf.length>1?'n':''} repetido${duplicadosPdf.length>1?'s':''} en el PDF de Wingest</b> — puede que el stock esté contado dos veces en vez de una:
        <ul style="margin:6px 0 0;padding-left:18px;">
          ${duplicadosPdf.slice(0,8).map(d=> `<li>${esc(d.descripcion)} — aparece ${d.veces} veces</li>`).join('')}
          ${duplicadosPdf.length>8 ? `<li>… y ${duplicadosPdf.length-8} más</li>` : ''}
        </ul>
      </div>
    </div>` : ''}
    <div style="display:flex;gap:10px;margin-bottom:12px;flex-wrap:wrap;">
      <div class="kpi-card"><div class="kpi-value">${totalPdf}</div><div class="kpi-label">Filas del PDF</div></div>
      <div class="kpi-card cw-kpi-clic" id="cw-kpi-card-diferencias" title="Ver solo estas filas" style="cursor:pointer;"><div class="kpi-value" id="cw-kpi-diferencias" style="color:#F0C64C;">${numDiferencias}</div><div class="kpi-label">Diferencias de stock</div></div>
      <div class="kpi-card cw-kpi-clic" id="cw-kpi-card-faltan" title="Ver solo estas filas" style="cursor:pointer;"><div class="kpi-value" id="cw-kpi-faltan" style="color:#EF5A5F;">${numFaltanApp}</div><div class="kpi-label">Sin encontrar en la app</div></div>
      <button id="cw-quitar-filtro" style="display:none;align-self:center;background:none;border:1px dashed var(--border);border-radius:8px;padding:6px 12px;color:var(--text-dim);font-size:12px;cursor:pointer;">✕ Quitar filtro</button>
    </div>
    <div style="margin-bottom:12px;">
      <div style="display:flex;justify-content:space-between;font-size:11.5px;color:var(--text-dim);margin-bottom:4px;">
        <span id="cw-progreso-texto">0/0 revisadas</span>
        <span id="cw-progreso-pct">0%</span>
      </div>
      <div style="height:7px;border-radius:4px;background:var(--card-bg-2);overflow:hidden;">
        <div id="cw-progreso-barra" style="height:100%;width:0%;background:linear-gradient(90deg,#3DD68C,#2563EB);transition:width .25s;"></div>
      </div>
    </div>
    <div style="display:flex;align-items:center;gap:10px;margin-bottom:10px;flex-wrap:wrap;">
      <div class="search-box" style="flex:1;min-width:220px;max-width:380px;">
        <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><circle cx="11" cy="11" r="8"/><path d="M21 21l-4.35-4.35"/></svg>
        <input id="cw-buscar" type="text" placeholder="Buscar producto, código o ubicación…">
      </div>
      <span id="cw-buscar-contador" style="font-size:12px;color:var(--text-dim);"></span>
      <button class="btn btn-ghost" id="cw-actualizar-inventario" title="Vuelve a comprobar las filas naranjas y rojas contra el inventario de ahora mismo (por si has añadido el Wingest a algún producto después de comparar), sin tocar lo que ya hayas confirmado a mano" style="color:#38BDF8;border-color:#38BDF8;">🔄 Actualizar con el inventario actual</button>
      <button class="btn btn-ghost" id="cw-aceptar-fiables" title="Aplica automáticamente la sugerencia a las filas naranjas con parecido de 60% o más" style="color:#F0A83E;border-color:#F0A83E;">✓✓ Aceptar sugerencias fiables (≥60%)</button>
      <span style="font-size:11.5px;color:var(--text-dim);">💾 Se guarda solo</span>
      <button class="btn btn-ghost" id="cw-descartar-progreso" title="Borrar el progreso guardado de esta comparación" style="padding:6px 10px;font-size:12px;">🗑️</button>
      <button class="btn btn-ghost" id="cw-descargar-excel" style="margin-left:auto;">📗 Descargar Excel</button>
      <button class="btn btn-primary" id="cw-descargar-pdf">⬇️ Descargar PDF corregido</button>
    </div>
    <p style="font-size:12px;color:var(--text-dim);margin:-4px 0 10px;">Pulsa ✏️ para corregir una fila a mano. Círculo azul = el stock ya coincidía. Fondo verde = stock corregido. "Opinión" dice si coincide, se corrigió, o probablemente falta de verdad.</p>
    <div class="table-wrap" style="max-height:60vh;">
      <table><thead><tr><th>Artículo</th><th>Ubicación</th><th>Descripción</th><th>Entrar</th><th>Salir</th><th>Stock Wingest</th><th>Stock corregido</th><th>Valor Unitario</th><th>Valor Stock</th><th>Opinión</th><th></th></tr></thead>
      <tbody>${filas.map(filaHtml).join('')}</tbody></table>
    </div>
    ${faltanEnWingest.length ? `
    <h4 style="margin:16px 0 8px;">📦 En la app (con Wingest relleno) pero no aparecen en este PDF (${faltanEnWingest.length})</h4>
    <p style="font-size:12px;color:var(--text-dim);margin:0 0 8px;">Puede ser normal si están en otro almacén de Wingest distinto al de este PDF, o que ya no existan en Wingest.</p>
    <div class="table-wrap" style="max-height:220px;">
      <table><thead><tr><th>Producto</th><th>Wingest</th><th>Stock app</th></tr></thead>
      <tbody>${faltanEnWingest.map(filaFaltaWingest).join('')}</tbody></table>
    </div>` : ''}`;

  const filasDom = resultado.querySelectorAll('tbody tr[data-idx]');
  const buscarInput = document.getElementById('cw-buscar');
  const contador = document.getElementById('cw-buscar-contador');
  const chipQuitarFiltro = document.getElementById('cw-quitar-filtro');
  let filtroTipo = null; // null = todas, o 'diferencia' / ['falta','revisar']
  const aplicarFiltros = ()=>{
    const q = _cwNormalizar(buscarInput.value);
    filasDom.forEach(tr=>{
      const pasaTexto = !q || tr.dataset.busqueda.includes(q);
      const pasaTipo = !filtroTipo || filtroTipo.includes(tr.dataset.tipo);
      tr.style.display = (pasaTexto && pasaTipo) ? '' : 'none';
    });
    actualizarContador();
  };
  const actualizarContador = ()=>{
    const visibles = Array.from(filasDom).filter(tr=> tr.style.display !== 'none').length;
    contador.textContent = visibles + ' / ' + filasDom.length;
  };
  buscarInput.addEventListener('input', aplicarFiltros);
  document.getElementById('cw-kpi-card-diferencias').addEventListener('click', ()=>{
    filtroTipo = ['diferencia'];
    chipQuitarFiltro.style.display = '';
    aplicarFiltros();
  });
  document.getElementById('cw-kpi-card-faltan').addEventListener('click', ()=>{
    filtroTipo = ['falta','revisar'];
    chipQuitarFiltro.style.display = '';
    aplicarFiltros();
  });
  chipQuitarFiltro.addEventListener('click', ()=>{
    filtroTipo = null;
    chipQuitarFiltro.style.display = 'none';
    aplicarFiltros();
  });
  actualizarContador();
  _cwActualizarKpis(filas);
  // Guarda la posición de scroll de la tabla (con un pequeño retraso, para
  // no escribir en el disco en cada píxel) — así, si sales a mirar algo en
  // Inventario y vuelves, "Continuar donde lo dejé" te deja en la misma
  // fila en vez de empezar otra vez desde arriba.
  const tableWrap = resultado.querySelector('.table-wrap');
  if(tableWrap){
    let scrollGuardarTimeout = null;
    tableWrap.addEventListener('scroll', ()=>{
      clearTimeout(scrollGuardarTimeout);
      scrollGuardarTimeout = setTimeout(()=> _cwGuardarProgreso(key), 400);
    });
  }
  const btnActualizarInv = document.getElementById('cw-actualizar-inventario');
  if(btnActualizarInv) btnActualizarInv.addEventListener('click', ()=> _cwActualizarConInventario(key, resultado, filas));
  const btnAceptarFiables = document.getElementById('cw-aceptar-fiables');
  if(btnAceptarFiables) btnAceptarFiables.addEventListener('click', ()=>{
    const UMBRAL = 0.6;
    let aplicadas = 0;
    const snapshots = [];
    filas.forEach((f, i)=>{
      if(f.tipo !== 'revisar' || !f.sugerenciaId || f.score < UMBRAL) return;
      snapshots.push({ i, anterior: { tipo:f.tipo, ubicacionNueva:f.ubicacionNueva, stockNuevo:f.stockNuevo, emparejado:f.emparejado, item:f.item, revisadoManualmente:f.revisadoManualmente } });
      f.ubicacionNueva = f.sugerenciaUbicacion || f.ubicacionNueva;
      f.stockNuevo = _cwClampStock(f.sugerenciaStock);
      f.emparejado = true;
      f.item = { id: f.sugerenciaId, nombre: f.sugerenciaNombre, ubicacion: f.sugerenciaUbicacion, stock: f.sugerenciaStock };
      f.tipo = (f.stockNuevo === f.stock) ? 'ok' : 'diferencia';
      f.revisadoManualmente = true;
      const tr = resultado.querySelector(`tr[data-idx="${i}"]`);
      if(tr) _cwRepintarFila(tr, f);
      aplicadas++;
    });
    if(aplicadas){
      toastWithUndo(`✓ ${aplicadas} sugerencias aceptadas`, ()=>{
        snapshots.forEach(({i, anterior})=>{
          Object.assign(filas[i], anterior);
          const tr = resultado.querySelector(`tr[data-idx="${i}"]`);
          if(tr) _cwRepintarFila(tr, filas[i]);
        });
        toast('↩️ Deshecho');
      });
    } else {
      toast('No había ninguna sugerencia con parecido de 60% o más', '⚠️');
    }
  });
  resultado.querySelectorAll('.cw-modificar').forEach(btn=>{
    btn.addEventListener('click', ()=>{
      const tr = btn.closest('tr');
      const i = Number(btn.dataset.idx);
      const activando = btn.textContent.trim() === '✏️';
      tr.querySelectorAll('.cw-view').forEach(el=> el.style.display = activando ? 'none' : '');
      tr.querySelectorAll('.cw-edit').forEach(el=> el.style.display = activando ? '' : 'none');
      if(activando){
        btn.textContent = '✓';
        btn.title = 'Confirmar cambios de esta fila';
      } else {
        const nuevaUbic = tr.querySelector('.cw-edit-ubic').value;
        const nuevoStock = _cwClampStock(tr.querySelector('.cw-edit-stock').value);
        tr.querySelector('.cw-view-ubic').textContent = nuevaUbic || '—';
        tr.querySelector('.cw-view-desc').textContent = tr.querySelector('.cw-edit-desc').value;
        tr.querySelector('.cw-view-stock').textContent = nuevoStock;
        btn.textContent = '✏️';
        btn.title = 'Modificar esta fila';
        // Guarda ya el cambio en los datos (no solo en pantalla) y persiste
        // el progreso, para no depender de que luego se pulse descargar.
        filas[i].ubicacionNueva = nuevaUbic;
        filas[i].descripcion = tr.querySelector('.cw-edit-desc').value;
        filas[i].stockNuevo = nuevoStock;
        filas[i].revisadoManualmente = true;
        _cwGuardarProgreso(key);
      }
    });
  });
  resultado.querySelectorAll('.cw-igualar').forEach(btn=>{
    btn.addEventListener('click', ()=>{
      const i = Number(btn.dataset.idx);
      const f = filas[i];
      const origen = f.item || (f.sugerenciaId ? { id:f.sugerenciaId, nombre:f.sugerenciaNombre, ubicacion:f.sugerenciaUbicacion, stock:f.sugerenciaStock } : null);
      if(!origen) return;
      // Iguala esta fila al valor real del inventario ${_cwNombreInv()}: copia su
      // Ubicación y su Stock tal cual están en la app ahora mismo.
      f.ubicacionNueva = origen.ubicacion || f.ubicacionNueva;
      f.stockNuevo = _cwClampStock(origen.stock);
      f.emparejado = true;
      f.item = origen.id ? { id: origen.id, nombre: origen.nombre, ubicacion: origen.ubicacion, stock: origen.stock } : f.item;
      f.tipo = (f.stockNuevo === f.stock) ? 'ok' : 'diferencia';
      f.revisadoManualmente = true;
      _cwRepintarFila(btn.closest('tr'), f);
      toast('✓ Igualado al inventario');
    });
  });
  resultado.querySelectorAll('.cw-verificar').forEach(btn=>{
    btn.addEventListener('click', ()=> _cwToggleVerificar(btn, filas, key));
  });
  const btnDescartar = document.getElementById('cw-descartar-progreso');
  if(btnDescartar) btnDescartar.addEventListener('click', async ()=>{
    await _cwBorrarProgreso(key);
    toast('Progreso guardado borrado');
  });
  const sincronizarEdiciones = ()=>{
    resultado.querySelectorAll('tr[data-idx]').forEach(tr=>{
      const i = Number(tr.dataset.idx);
      const eUbic = tr.querySelector('.cw-edit-ubic'), eDesc = tr.querySelector('.cw-edit-desc'), eStock = tr.querySelector('.cw-edit-stock');
      if(eUbic) filas[i].ubicacionNueva = eUbic.value;
      if(eDesc) filas[i].descripcion = eDesc.value;
      if(eStock) filas[i].stockNuevo = _cwClampStock(eStock.value);
    });
  };
  document.getElementById('cw-descargar-pdf').addEventListener('click', ()=>{
    try{ sincronizarEdiciones(); _cwGenerarPdfCorregido(); }
    catch(err){ console.error(err); toast('⚠️ Error al preparar el PDF: ' + (err.message||''), '⚠️'); }
  });
  document.getElementById('cw-descargar-excel').addEventListener('click', ()=>{
    try{ sincronizarEdiciones(); _cwGenerarExcelCorregido(); }
    catch(err){ console.error(err); toast('⚠️ Error al preparar el Excel: ' + (err.message||''), '⚠️'); }
  });
}

/* Genera un PDF nuevo con el mismo formato que el de Wingest (Artículo,
   Ubicación, Descripción, Entrar, Salir, Stock, Valor Unitario, Valor
   Stock), pero con la Ubicación y el Stock corregidos desde el inventario
   de la app en las filas donde hubo un emparejamiento fiable. */
/* Recalcula los contadores de arriba (Diferencias / Sin encontrar) a partir
   del estado actual de las filas, para que se actualicen al momento cuando
   se confirma o se descarta una fila con 🔍 Verificar, en vez de quedarse
   con el número de cuando se comparó el PDF por primera vez. */
function _cwActualizarKpis(filas){
  const kpiDif = document.getElementById('cw-kpi-diferencias');
  const kpiFaltan = document.getElementById('cw-kpi-faltan');
  if(kpiDif) kpiDif.textContent = filas.filter(f=> f.tipo==='diferencia').length;
  if(kpiFaltan) kpiFaltan.textContent = filas.filter(f=> f.tipo==='falta' || f.tipo==='revisar').length;

  // Barra de progreso: se cuenta como "revisada" cualquier fila que ya no
  // esté pendiente de decisión (ok, corregida o confirmada como no
  // encontrada) — solo "revisar" (la naranja sin confirmar) cuenta como
  // pendiente de verdad.
  const barra = document.getElementById('cw-progreso-barra');
  const texto = document.getElementById('cw-progreso-texto');
  const pct = document.getElementById('cw-progreso-pct');
  if(barra && texto && pct){
    const revisadas = filas.filter(f=> f.tipo !== 'revisar').length;
    const porcentaje = filas.length ? Math.round((revisadas / filas.length) * 100) : 0;
    barra.style.width = porcentaje + '%';
    texto.textContent = revisadas + '/' + filas.length + ' revisadas';
    pct.textContent = porcentaje + '%';
  }
}

/* Panel desplegable (fila extra debajo) para verificar a mano una fila
   naranja ("revisar") o roja ("falta"): se abre el buscador del inventario
   ahí mismo para comprobar si de verdad coincide con la descripción.
   - Si se elige un producto → esta fila pasa a estar emparejada con él
     (verde/azul, igual que "🔄 Igualar").
   - Si se confirma que no está → la fila pasa a "falta" (roja) y el
     Stock se pone a 0, ya que si no está en el inventario, el stock real
     es 0 sea lo que sea lo que diga Wingest.
*/
function _cwToggleVerificar(btn, filas, key){
  const tr = btn.closest('tr');
  const siguiente = tr.nextElementSibling;
  if(siguiente && siguiente.classList.contains('cw-panel-verificar')){
    siguiente.remove();
    return;
  }
  // Cierra cualquier otro panel abierto, para no acumular varios a la vez.
  tr.closest('table').querySelectorAll('.cw-panel-verificar').forEach(p=> p.remove());

  const i = Number(btn.dataset.idx);
  const f = filas[i];
  const datos = window._cwUltimaComparacion;
  const items = (datos && datos.items) || [];
  const panel = document.createElement('tr');
  panel.className = 'cw-panel-verificar';
  panel.innerHTML = `
    <td colspan="11" style="background:var(--card-bg-2);padding:12px 16px;position:relative;">
      <button class="cw-cerrar-verificar" title="Cerrar" style="position:absolute;top:10px;right:12px;background:none;border:none;color:var(--text-dim);font-size:16px;cursor:pointer;line-height:1;">✕</button>
      <div style="font-size:12px;color:var(--text-dim);margin-bottom:8px;padding-right:24px;">
        Descripción en Wingest: <b style="color:var(--text);">${esc(f.descripcion)}</b> — busca en el inventario y comprueba si es el mismo producto.
      </div>
      <div class="search-box" style="max-width:360px;margin-bottom:10px;">
        <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><circle cx="11" cy="11" r="8"/><path d="M21 21l-4.35-4.35"/></svg>
        <input class="cw-verificar-buscar" type="text" placeholder="Buscar en el inventario ${_cwNombreInv()}…" value="${esc(f.descripcion.split(' ').slice(0,3).join(' '))}">
      </div>
      <div class="cw-verificar-resultados" style="display:flex;flex-direction:column;gap:6px;max-height:220px;overflow-y:auto;margin-bottom:10px;"></div>
      <div style="display:flex;gap:10px;flex-wrap:wrap;">
        <button class="btn btn-ghost cw-confirmar-no-esta" data-idx="${i}" style="color:#EF5A5F;border-color:#EF5A5F;">❌ No está en el inventario (Stock → 0)</button>
        <button class="btn btn-ghost cw-crear-en-inventario" data-idx="${i}" style="color:#3DD68C;border-color:#3DD68C;">➕ Añadirlo como producto nuevo en el inventario</button>
      </div>
    </td>`;
  tr.after(panel);
  panel.querySelector('.cw-cerrar-verificar').addEventListener('click', ()=> panel.remove());

  const inputBuscar = panel.querySelector('.cw-verificar-buscar');
  const zonaResultados = panel.querySelector('.cw-verificar-resultados');
  const pintarResultados = ()=>{
    const q = _cwNormalizar(inputBuscar.value);
    const coincidencias = items
      .map(it=> ({ it, score: q ? Math.max(_cwParecido(q, _cwNormalizar(it.nombre)), _cwParecido(q, _cwNormalizar(it.equivalencia))) : 0 }))
      .filter(x=> !q || x.score > 0.15)
      .sort((a,b)=> b.score - a.score)
      .slice(0, 8);
    if(!coincidencias.length){
      zonaResultados.innerHTML = `<div style="font-size:12px;color:var(--text-dim);padding:6px 0;">Sin resultados en el inventario para esa búsqueda.</div>`;
      return;
    }
    zonaResultados.innerHTML = coincidencias.map(({it})=> `
      <div style="display:flex;align-items:center;gap:10px;background:var(--card-bg);border:1px solid var(--border);border-radius:8px;padding:6px 10px;">
        <div style="flex:1;min-width:0;">
          <div style="font-size:12.5px;font-weight:600;">${esc(it.nombre)}</div>
          <div style="font-size:11px;color:var(--text-dim);">Ubicación: ${esc(it.ubicacion||'—')} · Stock: ${it.stock||0}</div>
        </div>
        <button class="btn btn-primary cw-confirmar-si-es" data-idx="${i}" data-item-id="${esc(it.id)}" style="padding:5px 12px;font-size:12px;">✓ Es este</button>
      </div>`).join('');
  };
  inputBuscar.addEventListener('input', pintarResultados);
  pintarResultados();

  panel.querySelectorAll('.cw-confirmar-si-es').forEach(b=>{
    b.addEventListener('click', ()=>{
      const it = items.find(x=> x.id === b.dataset.itemId);
      if(!it) return;
      f.ubicacionNueva = it.ubicacion || f.ubicacionNueva;
      f.stockNuevo = _cwClampStock(it.stock);
      f.emparejado = true;
      f.item = { id: it.id, nombre: it.nombre, ubicacion: it.ubicacion, stock: it.stock };
      f.tipo = (f.stockNuevo === f.stock) ? 'ok' : 'diferencia';
      f.revisadoManualmente = true;
      _cwRepintarFila(tr, f);
      panel.remove();
      toast('✓ Confirmado: es "' + it.nombre + '"');
    });
  });
  panel.querySelector('.cw-crear-en-inventario').addEventListener('click', ()=>{
    // Usa el modal PRINCIPAL (no el de Comparar con Wingest, que sigue
    // ocupando el suyo) para no perder la tabla de comparación mientras
    // se rellena el formulario de alta.
    document.getElementById('modal-overlay-2').classList.remove('active');
    openForm(key, null, {
      prefill: { nombre: f.descripcion, equivalencia: f.descripcion, ubicacion: f.ubicacionOriginal || '', stock: f.stock },
      headerNote: '📄 Producto detectado en el PDF de Wingest, sin encontrar en el inventario — revisa los datos antes de guardar.',
      onSaved: (rec)=>{
        document.getElementById('modal-overlay-2').classList.add('active');
        f.ubicacionNueva = rec.ubicacion || f.ubicacionNueva;
        f.stockNuevo = _cwClampStock(rec.stock);
        f.emparejado = true;
        f.item = { id: rec.id, nombre: rec.nombre, ubicacion: rec.ubicacion, stock: rec.stock };
        f.tipo = (f.stockNuevo === f.stock) ? 'ok' : 'diferencia';
        f.revisadoManualmente = true;
        if(window._cwUltimaComparacion && window._cwUltimaComparacion.items) window._cwUltimaComparacion.items.push(rec);
        _cwRepintarFila(tr, f);
        panel.remove();
        toast('✓ Producto creado y emparejado con esta fila');
      },
      onCancelled: ()=>{
        document.getElementById('modal-overlay-2').classList.add('active');
      },
    });
  });
  panel.querySelector('.cw-confirmar-no-esta').addEventListener('click', ()=>{
    // Guarda cómo estaba la fila antes, para poder deshacer si te
    // equivocas al pulsar (el mismo mecanismo de "Deshacer" que ya usa el
    // resto de la app en la papelera y en los formularios).
    const estadoAnterior = { tipo: f.tipo, emparejado: f.emparejado, stockNuevo: f.stockNuevo, ubicacionNueva: f.ubicacionNueva, item: f.item, sugerenciaId: f.sugerenciaId, revisadoManualmente: f.revisadoManualmente };
    // No está en el inventario de verdad → pasa al grupo de "no encontrado"
    // y el Stock real correcto es 0 (no lo que dijera Wingest).
    f.tipo = 'falta';
    f.emparejado = false;
    f.stockNuevo = 0;
    f.ubicacionNueva = '';
    f.item = null;
    f.sugerenciaId = null;
    f.revisadoManualmente = true;
    _cwRepintarFila(tr, f);
    panel.remove();
    toastWithUndo('Marcado como no encontrado — Stock puesto a 0', ()=>{
      Object.assign(f, estadoAnterior);
      _cwRepintarFila(tr, f);
      toast('↩️ Deshecho');
    });
  });
}

/* Actualiza visualmente una fila (Ubicación, Stock, Opinión y los botones
   de acción) después de confirmarla o marcarla como no encontrada, sin
   tener que recargar toda la tabla. */
function _cwRepintarFila(tr, f){
  tr.dataset.tipo = f.tipo;
  tr.style.background = f.tipo==='falta' ? 'rgba(239,90,95,.12)' : '';
  tr.querySelector('.cw-view-ubic').textContent = f.ubicacionNueva || '—';
  tr.querySelector('.cw-edit-ubic').value = f.ubicacionNueva || '';
  tr.querySelector('.cw-edit-stock').value = f.stockNuevo;
  const stockSpan = tr.querySelector('.cw-view-stock');
  stockSpan.textContent = f.stockNuevo;
  const igual = f.tipo === 'ok';
  stockSpan.style.cssText = `display:inline-block;font-weight:700;${igual?'border:2px solid #2563EB;border-radius:50%;width:26px;height:26px;line-height:22px;':''}${f.tipo==='diferencia'?'color:#15803D;':''}`;
  stockSpan.closest('td').style.background = f.tipo==='diferencia' ? '#DCFCE7' : '';
  tr.querySelector('td:nth-child(10)').innerHTML = _cwOpinionBadge(f);
  tr.querySelector('td:nth-child(11)').innerHTML = `
    <button class="icon-btn cw-modificar" data-idx="${tr.dataset.idx}" title="Modificar esta fila a mano" style="width:30px;height:30px;font-size:13px;">✏️</button>
    ${(f.item) ? `<button class="icon-btn cw-igualar" data-idx="${tr.dataset.idx}" title="Poner el Stock y la Ubicación exactos del inventario ${_cwNombreInv()} (${esc(f.item.nombre)})" style="width:30px;height:30px;font-size:13px;">🔄</button>` : ''}
    ${(f.tipo==='revisar'||f.tipo==='falta') ? `<button class="icon-btn cw-verificar" data-idx="${tr.dataset.idx}" title="Abrir el inventario para comprobar si realmente coincide con la descripción" style="width:30px;height:30px;font-size:13px;">🔍</button>` : ''}`;
  // Re-conecta los botones recién insertados (los antiguos se han perdido
  // al reescribir el innerHTML de esta celda).
  const filas = window._cwUltimaComparacion.filasCorregidas;
  const key = window._cwUltimaComparacionKey;
  _cwActualizarKpis(filas);
  _cwGuardarProgreso(key);
  const nuevoModificar = tr.querySelector('.cw-modificar');
  if(nuevoModificar) nuevoModificar.addEventListener('click', ()=>{
    const activando = nuevoModificar.textContent.trim() === '✏️';
    tr.querySelectorAll('.cw-view').forEach(el=> el.style.display = activando ? 'none' : '');
    tr.querySelectorAll('.cw-edit').forEach(el=> el.style.display = activando ? '' : 'none');
    nuevoModificar.textContent = activando ? '✓' : '✏️';
    nuevoModificar.title = activando ? 'Confirmar cambios de esta fila' : 'Modificar esta fila a mano';
    if(!activando){
      const nuevaUbic = tr.querySelector('.cw-edit-ubic').value;
      const nuevoStock = _cwClampStock(tr.querySelector('.cw-edit-stock').value);
      tr.querySelector('.cw-view-ubic').textContent = nuevaUbic || '—';
      tr.querySelector('.cw-view-desc').textContent = tr.querySelector('.cw-edit-desc').value;
      tr.querySelector('.cw-view-stock').textContent = nuevoStock;
      f.ubicacionNueva = nuevaUbic;
      f.descripcion = tr.querySelector('.cw-edit-desc').value;
      f.stockNuevo = nuevoStock;
      f.revisadoManualmente = true;
      _cwGuardarProgreso(key);
    }
  });
  const nuevoIgualar = tr.querySelector('.cw-igualar');
  if(nuevoIgualar) nuevoIgualar.addEventListener('click', ()=>{
    f.ubicacionNueva = f.item.ubicacion || f.ubicacionNueva;
    f.stockNuevo = _cwClampStock(f.item.stock);
    f.tipo = (f.stockNuevo === f.stock) ? 'ok' : 'diferencia';
    f.revisadoManualmente = true;
    _cwRepintarFila(tr, f);
  });
  const nuevoVerificar = tr.querySelector('.cw-verificar');
  if(nuevoVerificar) nuevoVerificar.addEventListener('click', ()=> _cwToggleVerificar(nuevoVerificar, filas, key));
}

/* Vuelve a comprobar contra el inventario de AHORA MISMO las filas que
   sigan pendientes (naranjas "revisar" o rojas "no encontrado") — útil
   cuando, por ejemplo, acabas de rellenar el campo Wingest de un producto
   después de haber comparado el PDF, y quieres que la comparación se
   entere sin tener que volver a subir el PDF ni perder nada de lo que ya
   tienes en pantalla. Las filas que ya hayas confirmado a mano (con
   cualquiera de los botones ✏️🔄🔍➕) no se tocan. */
async function _cwActualizarConInventario(key, resultado, filas){
  const items = await getList(key);
  if(window._cwUltimaComparacion) window._cwUltimaComparacion.items = items;
  const porWingest = {}, porNombre = {};
  items.forEach(it=>{
    const w = _cwNormalizar(it.equivalencia);
    const n = _cwNormalizar(it.nombre);
    if(w){ (porWingest[w] = porWingest[w] || []).push(it); }
    if(n){ (porNombre[n] = porNombre[n] || []).push(it); }
  });

  let actualizadas = 0;
  const snapshots = []; // {i, anterior} — para poder deshacer todo el lote de golpe
  filas.forEach((f, i)=>{
    if(f.revisadoManualmente) return; // respeta lo que ya decidiste a mano
    if(f.tipo !== 'revisar' && f.tipo !== 'falta') return; // ya estaba resuelto
    const nd = _cwNormalizar(f.descripcion);
    let match = (porWingest[nd] && porWingest[nd][0]) || (porNombre[nd] && porNombre[nd][0]);
    let confianza = match ? 1 : 0;
    if(!match){
      let mejor = null, mejorScore = 0;
      items.forEach(it=>{
        const s = Math.max(_cwParecido(nd, _cwNormalizar(it.equivalencia)), _cwParecido(nd, _cwNormalizar(it.nombre)));
        if(s > mejorScore){ mejorScore = s; mejor = it; }
      });
      if(mejorScore >= 0.72){ match = mejor; confianza = mejorScore; }
      else if(mejorScore >= 0.4){
        const cambioSugerencia = f.sugerenciaId !== mejor.id || f.score !== mejorScore;
        if(cambioSugerencia){
          snapshots.push({ i, anterior: { tipo:f.tipo, sugerenciaId:f.sugerenciaId, sugerenciaNombre:f.sugerenciaNombre, sugerenciaUbicacion:f.sugerenciaUbicacion, sugerenciaStock:f.sugerenciaStock, score:f.score } });
          f.tipo = 'revisar';
          f.sugerenciaId = mejor.id; f.sugerenciaNombre = mejor.nombre;
          f.sugerenciaUbicacion = mejor.ubicacion || ''; f.sugerenciaStock = _cwClampStock(mejor.stock);
          f.score = mejorScore;
          const tr = resultado.querySelector(`tr[data-idx="${i}"]`);
          if(tr) _cwRepintarFila(tr, f);
          actualizadas++;
        }
        return;
      } else {
        return; // sigue sin nada parecido
      }
    }
    // Se ha encontrado (o encontrado por fin) un emparejamiento de verdad.
    snapshots.push({ i, anterior: { tipo:f.tipo, emparejado:f.emparejado, ubicacionNueva:f.ubicacionNueva, stockNuevo:f.stockNuevo, item:f.item, confianza:f.confianza } });
    f.ubicacionNueva = match.ubicacion || f.ubicacionNueva;
    f.stockNuevo = _cwClampStock(match.stock);
    f.emparejado = true;
    f.item = { id: match.id, nombre: match.nombre, ubicacion: match.ubicacion, stock: match.stock };
    f.tipo = (f.stockNuevo === f.stock) ? 'ok' : 'diferencia';
    f.confianza = confianza;
    const tr = resultado.querySelector(`tr[data-idx="${i}"]`);
    if(tr) _cwRepintarFila(tr, f);
    actualizadas++;
  });

  if(actualizadas){
    toastWithUndo(`✓ ${actualizadas} fila(s) actualizadas con el inventario`, ()=>{
      snapshots.forEach(({i, anterior})=>{
        Object.assign(filas[i], anterior);
        const tr = resultado.querySelector(`tr[data-idx="${i}"]`);
        if(tr) _cwRepintarFila(tr, filas[i]);
      });
      toast('↩️ Deshecho');
    });
  }
  else toast('No había nada nuevo que actualizar', '⚠️');
}

function _cwGenerarPdfCorregido(){
  try{
    const datos = window._cwUltimaComparacion;
    if(!datos || !datos.filasCorregidas || !datos.filasCorregidas.length){ toast('No hay ninguna comparación hecha todavía', '⚠️'); return; }
    if(typeof window.jspdf === 'undefined'){ toast('No se pudo cargar el generador de PDF (revisa tu conexión a internet)', '⚠️'); return; }
    const { jsPDF } = window.jspdf;
    const doc = new jsPDF({ orientation:'portrait', unit:'pt', format:'a4' });
    const hoy = new Date().toLocaleDateString('es-ES', {day:'2-digit',month:'2-digit',year:'2-digit'});
    // "ADQA" en rojo, arriba a la izquierda, imitando el logo de la
    // empresa que lleva el PDF original.
    doc.setFont('helvetica','bold'); doc.setFontSize(16);
    doc.setTextColor(200, 30, 30);
    doc.text('ADQA', 30, 24);
    // Cabecera imitando el papel original de Wingest/ADQA: fecha y página
    // arriba a la derecha, título debajo, todo en negro sobre blanco.
    doc.setFont('helvetica','bold'); doc.setFontSize(9); doc.setTextColor(20);
    doc.text('Fecha', 430, 28); doc.text('Pagina', 430, 40);
    doc.setFont('helvetica','normal');
    doc.text(hoy + '  (corregido)', 470, 28);
    doc.text('1', 470, 40);
    doc.setFont('helvetica','bold'); doc.setFontSize(13);
    doc.text('Listado de Inventario stock — CORREGIDO', 30, 60);
    doc.setFont('helvetica','normal'); doc.setFontSize(8); doc.setTextColor(90);
    doc.text('Generado a partir del PDF de Wingest + el inventario ' + _cwNombreInv() + ' de la app', 30, 72);
    doc.autoTable({
      startY: 86,
      head: [['Artículo','Ubicación','Descripción','Entrar','Salir','Stock Wingest (PDF)','Stock corregido','Valor Unitario','Valor Stock','Observación']],
      body: datos.filasCorregidas.map(f=> [
        f.articulo || '',
        f.ubicacionNueva || '',
        f.descripcion,
        f.entrar,
        f.salir,
        String(f.stock),
        String(f.stockNuevo),
        f.valorUnitario,
        f.valorStock,
        _cwOpinionTexto(f),
      ]),
      theme: 'plain',
      styles:{ fontSize:7, cellPadding:{top:2.5,bottom:2.5,left:3,right:3}, textColor:[20,20,20], overflow:'linebreak' },
      headStyles:{ textColor:[20,20,20], fontStyle:'bold', fontSize:7.5, lineWidth:{bottom:0.8}, lineColor:[20,20,20] },
      bodyStyles:{ lineWidth:{bottom:0.3}, lineColor:[210,210,210] },
      columnStyles:{ 0:{cellWidth:42}, 1:{cellWidth:40}, 2:{cellWidth:92}, 3:{cellWidth:26,halign:'center'}, 4:{cellWidth:22,halign:'center'}, 5:{cellWidth:44,halign:'center'}, 6:{cellWidth:44,halign:'center'}, 7:{cellWidth:40,halign:'right'}, 8:{cellWidth:40,halign:'right'}, 9:{cellWidth:92} },
      margin:{ left:20, right:20, top:40 },
      didParseCell: (data)=>{
        // Resalta en verde la celda de Stock corregido cuando se ha
        // corregido respecto a lo que traía el PDF original de Wingest,
        // para verlo de un vistazo.
        if(data.section === 'body' && data.column.index === 6){
          const f = datos.filasCorregidas[data.row.index];
          if(f && f.tipo === 'diferencia') data.cell.styles.fillColor = [220, 252, 231];
        }
      },
      didDrawCell: (data)=>{
        // Cuando el stock coincidía y no ha hecho falta corregirlo, se
        // rodea el número con un círculo para verlo de un vistazo (sin tocar
        // el número en sí, que ya sale correcto en negro normal).
        if(data.section !== 'body' || data.column.index !== 6) return;
        const f = datos.filasCorregidas[data.row.index];
        if(!f || f.tipo !== 'ok') return;
        const cx = data.cell.x + data.cell.width / 2;
        const cy = data.cell.y + data.cell.height / 2;
        const radio = Math.max(data.cell.height, 11) / 2 + 1;
        doc.setDrawColor(37, 99, 235);
        doc.setLineWidth(0.7);
        doc.circle(cx, cy, radio, 'S');
      },
    });
    if(datos.faltanEnWingest && datos.faltanEnWingest.length){
      const finalY1 = (doc.lastAutoTable && doc.lastAutoTable.finalY) || 86;
      let startY2 = finalY1 + 26;
      if(startY2 > 760){ doc.addPage(); startY2 = 40; }
      doc.setFont('helvetica','bold'); doc.setFontSize(10); doc.setTextColor(20);
      doc.text('En el inventario ' + _cwNombreInv() + ', pero no aparecen en este PDF de Wingest', 20, startY2 - 10);
      doc.autoTable({
        startY: startY2,
        head: [['Producto','Ubicación (app)','Stock (app)','Observación']],
        body: datos.faltanEnWingest.map(it=> [
          it.nombre || '',
          it.ubicacion || '',
          String(it.stock || 0),
          'No aparece en este PDF de Wingest',
        ]),
        theme: 'plain',
        styles:{ fontSize:7, cellPadding:{top:2.5,bottom:2.5,left:3,right:3}, textColor:[20,20,20], overflow:'linebreak' },
        headStyles:{ textColor:[20,20,20], fontStyle:'bold', fontSize:7.5, lineWidth:{bottom:0.8}, lineColor:[20,20,20] },
        bodyStyles:{ lineWidth:{bottom:0.3}, lineColor:[210,210,210] },
        columnStyles:{ 0:{cellWidth:220}, 1:{cellWidth:80}, 2:{cellWidth:60,halign:'center'}, 3:{cellWidth:160} },
        margin:{ left:20, right:20 },
      });
    }
    // Resumen final con los totales de cada estado, para tener de un
    // vistazo cuántos productos hay en cada situación sin contar a mano.
    const conteos = { ok:0, diferencia:0, revisar:0, falta:0 };
    datos.filasCorregidas.forEach(f=> conteos[f.tipo]++);
    let finalYResumen = (doc.lastAutoTable && doc.lastAutoTable.finalY) || 86;
    if(finalYResumen > 770){ doc.addPage(); finalYResumen = 40; }
    doc.setFont('helvetica','bold'); doc.setFontSize(9); doc.setTextColor(20);
    doc.text('Resumen', 20, finalYResumen + 22);
    doc.setFont('helvetica','normal'); doc.setFontSize(8.5);
    doc.text(
      `✓ Coincide: ${conteos.ok}     ↻ Stock corregido: ${conteos.diferencia}     ? Revisar: ${conteos.revisar}     ✗ No encontrado: ${conteos.falta}     ● Solo en la app: ${(datos.faltanEnWingest||[]).length}`,
      20, finalYResumen + 36
    );
    doc.save('inventario_wingest_corregido.pdf');
    toast('✓ PDF corregido generado');
  } catch(err){
    console.error('Error generando el PDF corregido:', err);
    toast('⚠️ No se pudo generar el PDF: ' + (err.message||'error desconocido'), '⚠️');
  }
}

/* La versión gratuita de Excel que usa la app no permite colorear celdas,
   y los emojis de colores tampoco sirven porque dependen de la fuente (si
   no los soporta, salen todos como el mismo círculo gris). Así que se usan
   símbolos normales que se distinguen por su FORMA, no por el color —
   estos sí que los soporta cualquier fuente de Excel. */
function _cwEstadoTexto(tipo){
  if(tipo === 'ok') return '✓';
  if(tipo === 'diferencia') return '↻';
  if(tipo === 'revisar') return '?';
  return '✗';
}

/* Genera un Excel con las mismas columnas y datos que el PDF corregido
   (incluida la Observación con la opinión de cada fila), para quien
   prefiera trabajar la lista en una hoja de cálculo en vez de un PDF. */
function _cwGenerarExcelCorregido(){
  try{
    const datos = window._cwUltimaComparacion;
    if(!datos || !datos.filasCorregidas || !datos.filasCorregidas.length){ toast('No hay ninguna comparación hecha todavía', '⚠️'); return; }
    if(typeof XLSX === 'undefined'){ toast('No se pudo cargar el generador de Excel (revisa tu conexión a internet)', '⚠️'); return; }
    const cabecera = ['Estado','Artículo','Ubicación','Descripción','Entrar','Salir','Stock Wingest (PDF)','Stock corregido','Valor Unitario','Valor Stock','Observación'];
    const aoa = [
      ['Leyenda: ✓ Coincide · ↻ Stock corregido · ? Revisar · ✗ No encontrado en la app · ● En la app pero no en este PDF'],
      [],
      cabecera,
      ...datos.filasCorregidas.map(f=> [
      _cwEstadoTexto(f.tipo),
      f.articulo || '',
      f.ubicacionNueva || '',
      f.descripcion,
      f.entrar,
      f.salir,
      f.stock,
      f.stockNuevo,
      f.valorUnitario,
      f.valorStock,
      _cwOpinionTexto(f),
    ])];
    if(datos.faltanEnWingest && datos.faltanEnWingest.length){
      aoa.push([]);
      aoa.push(['En el inventario ' + _cwNombreInv() + ', pero no aparecen en este PDF de Wingest:']);
      aoa.push(['Estado','Artículo','Ubicación','Descripción','Entrar','Salir','Stock Wingest (PDF)','Stock corregido','Valor Unitario','Valor Stock','Observación']);
      datos.faltanEnWingest.forEach(it=>{
        aoa.push(['●', '', it.ubicacion || '', it.nombre || '', '', '', '', it.stock || 0, '', '', 'No aparece en este PDF de Wingest']);
      });
    }
    // Resumen final con los totales de cada estado.
    const conteos = { ok:0, diferencia:0, revisar:0, falta:0 };
    datos.filasCorregidas.forEach(f=> conteos[f.tipo]++);
    aoa.push([]);
    aoa.push(['Resumen']);
    aoa.push(['✓ Coincide', conteos.ok, '↻ Corregido', conteos.diferencia, '? Revisar', conteos.revisar, '✗ No encontrado', conteos.falta, '● Solo en app', (datos.faltanEnWingest||[]).length]);
    const ws = XLSX.utils.aoa_to_sheet(aoa);
    ws['!cols'] = [{wch:6},{wch:12},{wch:12},{wch:42},{wch:8},{wch:8},{wch:14},{wch:14},{wch:14},{wch:12},{wch:40}];
    const wb = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(wb, ws, 'Wingest corregido');
    XLSX.writeFile(wb, 'inventario_wingest_corregido.xlsx');
    toast('✓ Excel corregido generado');
  } catch(err){
    console.error('Error generando el Excel corregido:', err);
    toast('⚠️ No se pudo generar el Excel: ' + (err.message||'error desconocido'), '⚠️');
  }
}
