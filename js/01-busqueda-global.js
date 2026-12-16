/* Texto de búsqueda de las FECHAS de un registro. Las fechas se guardan como
   2026-12-11 (o con hora), pero se escriben como 11/12/2026, 11-12-2026,
   11/12 o 12/2026. Aquí se generan todas esas formas para cualquier campo
   del registro que sea una fecha, estén o no en los campos de búsqueda. */
function _fechasTextoBusqueda(item){
  const out = [];
  Object.keys(item || {}).forEach(k=>{
    const v = item[k];
    if(typeof v !== 'string') return;
    const m = v.match(/^(\d{4})-(\d{2})-(\d{2})/);
    if(!m) return;
    const [, y, mo, d] = m;
    const d1 = String(parseInt(d,10)), m1 = String(parseInt(mo,10));
    out.push(`${d}/${mo}/${y}`, `${d}-${mo}-${y}`, `${d1}/${m1}/${y}`, `${d}/${mo}`, `${mo}/${y}`, `${m1}/${y}`, `${y}-${mo}-${d}`, `${d}.${mo}.${y}`);
  });
  return out.join(' ');
}

/* 01-busqueda-global.js — Modal de búsqueda global (busca a la vez en todos los módulos)
   (parte de la suite; se carga en orden junto al resto de js/*.js) */
/* ============================================================
   BÚSQUEDA GLOBAL — busca a la vez en todos los módulos
   (Clientes, Inventario, Tareas, Albaranes...), no solo en el actual.
   ============================================================ */
function openGlobalSearchModal(){
  const box = document.getElementById('modal-box-2');
  box.innerHTML = `
    <button class="modal-x-close" id="gsearch-close">✕</button>
    <h2>🔍 Buscar en todo</h2>
    <div class="search-box" style="margin-bottom:14px;">
      <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><circle cx="11" cy="11" r="8"/><path d="M21 21l-4.35-4.35"/></svg>
      <input id="gsearch-input" type="text" placeholder="Buscar en Clientes, Inventario, Tareas, Albaranes…" autocomplete="off">
    </div>
    <div id="gsearch-results" style="max-height:50vh;overflow-y:auto;"><div class="empty-note">Escribe para buscar en todos los módulos a la vez.</div></div>
  `;
  document.getElementById('modal-overlay-2').classList.add('active');
  box.scrollTop = 0;
  const input = document.getElementById('gsearch-input');
  setTimeout(()=> input.focus(), 30);
  document.getElementById('gsearch-close').addEventListener('click', ()=> closeModal('modal-overlay-2'));
  let gDebounce = null;
  input.addEventListener('input', ()=>{
    clearTimeout(gDebounce);
    gDebounce = setTimeout(()=> runGlobalSearch(input.value), 150);
  });
  input.addEventListener('keydown', e=>{
    if(e.key==='Escape') closeModal('modal-overlay-2');
  });
}
let _ciclovidaDocPlainTextCache = null;
async function _ciclovidaDocPlainText(){
  if(_ciclovidaDocPlainTextCache !== null) return _ciclovidaDocPlainTextCache;
  const html = await getCiclovidaDocHtml();
  const tmp = document.createElement('div');
  tmp.innerHTML = html;
  _ciclovidaDocPlainTextCache = (tmp.textContent || '').replace(/\s+/g, ' ');
  return _ciclovidaDocPlainTextCache;
}
async function runGlobalSearch(query){
  const resultsEl = document.getElementById('gsearch-results');
  if(!resultsEl) return; // la ventana se pudo cerrar mientras se buscaba
  const q = query.trim().toLowerCase();
  if(!q){ resultsEl.innerHTML = '<div class="empty-note">Escribe para buscar en todos los módulos a la vez.</div>'; return; }

  const moduleKeys = Object.keys(MODULES).filter(k=> k!=='fibra' && k!=='pigtails' && k!=='cablesred');
  const lists = await Promise.all(moduleKeys.map(k=> getList(k)));
  let totalCount = 0, html = '';
  moduleKeys.forEach((key, idx)=>{
    const m = MODULES[key];
    const matches = lists[idx].filter(item=> m.search.some(f=> String(item[f]||'').toLowerCase().includes(q)) || _fechasTextoBusqueda(item).includes(q));
    if(!matches.length) return;
    totalCount += matches.length;
    const shown = matches.slice(0,5);
    const rest = matches.length - shown.length;
    html += `<div style="font-size:11px;font-weight:800;letter-spacing:.06em;color:${m.color};text-transform:uppercase;margin:14px 0 4px;">${m.icon} ${esc(m.label)} (${matches.length})</div>`;
    html += shown.map(item=>{
      const label = item.nombre || item.descripcion || item.codigo || item.producto || item.matricula || '(sin nombre)';
      const sub = [item.codigo && item.nombre ? item.codigo : null, item.categoria, item.ubicacion].filter(Boolean).join(' · ');
      return `<div class="task-row" style="cursor:pointer;" data-gsearch-item="${key}::${item.id}">
        <span class="task-desc">${esc(label)}${sub?` <span style="color:var(--text-faint);font-size:11.5px;">— ${esc(sub)}</span>`:''}</span>
      </div>`;
    }).join('');
    if(rest>0) html += `<div class="task-row task-more" data-gsearch-more="${key}">+${rest} más en ${esc(m.label)} — ver todos</div>`;
  });

  // Latiguillos, Pigtails/Conectores/Atenuadores y Cable de Red no tienen
  // lista propia (se leen de Inventario), así que aquí se busca en esas
  // listas derivadas en vez de en un almacenamiento vacío que ya no se usa
  // — si no, siempre saldrían "sin resultados" por muy correcto que fuera
  // el texto buscado.
  const derivados = [
    { key:'fibra', m: MODULES.fibra, filas: await _listaPlanaLatiguillos() },
    { key:'pigtails', m: MODULES.pigtails, filas: await _listaPlanaPigtails() },
    { key:'cablesred', m: MODULES.cablesred, filas: await _listaPlanaCablesRed() },
  ];
  derivados.forEach(({key, m, filas})=>{
    const matches = filas.filter(f=> {
      const p = f.producto;
      return String(p.nombre||'').toLowerCase().includes(q) || String(p.ubicacion||'').toLowerCase().includes(q) || String(p.codigo||'').toLowerCase().includes(q);
    });
    if(!matches.length) return;
    totalCount += matches.length;
    const shown = matches.slice(0,5);
    const rest = matches.length - shown.length;
    html += `<div style="font-size:11px;font-weight:800;letter-spacing:.06em;color:${m.color};text-transform:uppercase;margin:14px 0 4px;">${m.icon} ${esc(m.label)} (${matches.length})</div>`;
    html += shown.map(f=>{
      const p = f.producto;
      const sub = [p.codigo, p.ubicacion].filter(Boolean).join(' · ');
      return `<div class="task-row" style="cursor:pointer;" data-gsearch-derivado="${f.modulo}::${p.id}">
        <span class="task-desc">${esc(p.nombre||'(sin nombre)')}${sub?` <span style="color:var(--text-faint);font-size:11.5px;">— ${esc(sub)}</span>`:''}</span>
      </div>`;
    }).join('');
    if(rest>0) html += `<div class="task-row task-more" data-gsearch-more="${key}">+${rest} más en ${esc(m.label)} — ver todos</div>`;
  });

  // El documento original (Ciclo de Vida Hardware) también cuenta, como un
  // resultado más — no es un registro de una lista, es texto libre.
  const docTexto = await _ciclovidaDocPlainText();
  const docTextoLower = docTexto.toLowerCase();
  let docCount = 0, pos = docTextoLower.indexOf(q);
  while(pos !== -1){ docCount++; pos = docTextoLower.indexOf(q, pos + q.length); }
  if(docCount){
    totalCount += docCount;
    // Fragmento de contexto alrededor de la primera coincidencia, para dar una pista de dónde aparece.
    const i0 = docTextoLower.indexOf(q);
    const desde = Math.max(0, i0 - 40);
    const contexto = (desde>0?'…':'') + docTexto.slice(desde, i0 + q.length + 60).trim() + '…';
    html += `<div style="font-size:11px;font-weight:800;letter-spacing:.06em;color:#B0004B;text-transform:uppercase;margin:14px 0 4px;">📄 Documento original — Ciclo de Vida Hardware (${docCount})</div>`;
    html += `<div class="task-row" style="cursor:pointer;" data-gsearch-doc="1">
      <span class="task-desc">${esc(contexto)}</span>
    </div>`;
  }

  if(query.trim().toLowerCase() !== (document.getElementById('gsearch-input')?.value||'').trim().toLowerCase()) return; // respuesta obsoleta, ya se escribió algo distinto

  resultsEl.innerHTML = totalCount ? html : '<div class="empty-note">Sin resultados en ningún módulo.</div>';
  resultsEl.querySelectorAll('[data-gsearch-item]').forEach(row=>{
    row.addEventListener('click', async ()=>{
      const [key, id] = row.dataset.gsearchItem.split('::');
      closeModal('modal-overlay-2');
      await navigateTo(key);
      openForm(key, id);
    });
  });
  resultsEl.querySelectorAll('[data-gsearch-derivado]').forEach(row=>{
    row.addEventListener('click', async ()=>{
      // Latiguillos/Pigtails/Cable de Red no tienen ficha propia — el
      // resultado es en realidad un producto de Inventario, así que se
      // abre ahí directamente (ADTI o ISP, según toque).
      const [modulo, id] = row.dataset.gsearchDerivado.split('::');
      closeModal('modal-overlay-2');
      await navigateTo(modulo);
      openForm(modulo, id);
    });
  });
  resultsEl.querySelectorAll('[data-gsearch-more]').forEach(row=>{
    row.addEventListener('click', async ()=>{
      const key = row.dataset.gsearchMore;
      const q2 = document.getElementById('gsearch-input').value;
      closeModal('modal-overlay-2');
      moduleSearch[key] = q2;
      await navigateTo(key);
    });
  });
  const docRow = resultsEl.querySelector('[data-gsearch-doc]');
  if(docRow) docRow.addEventListener('click', async ()=>{
    const q2 = document.getElementById('gsearch-input').value;
    closeModal('modal-overlay-2');
    ciclovidaVista = 'documento';
    await navigateTo('ciclovida');
    setTimeout(()=>{
      const input = document.getElementById('ciclovida-doc-search');
      if(!input) return;
      input.value = q2;
      input.dispatchEvent(new Event('input', {bubbles:true}));
    }, 150);
  });
}

