/* ============================================================
   COPIAS DE SEGURIDAD
   - Copia diaria automática de todos los archivos de datos (y fotos) a una
     carpeta por día: AAAA-MM-DD. Se guardan los últimos 14 días.
   - Destino: una carpeta externa elegida por la persona (otro disco, unidad
     de red...) o, si no hay ninguna, la subcarpeta "_copias_seguridad"
     dentro de la propia carpeta compartida.
   - "Descargar copia completa" funciona en cualquier modo (navegador,
     carpeta o servidor) y baja un único archivo JSON.
   ============================================================ */
const COPIAS_RETENCION_DIAS = 14;
const COPIAS_SUBCARPETA = '_copias_seguridad';
let _copiaEnCurso = false;

function _copiaInfo(){
  try{ return JSON.parse(localStorage.getItem('suite_copia_info') || 'null') || {}; }catch(e){ return {}; }
}
function _copiaGuardarInfo(patch){
  localStorage.setItem('suite_copia_info', JSON.stringify(Object.assign(_copiaInfo(), patch)));
}

async function _copiasDestino(){
  const base = await _getSharedFolderHandle();
  if(!base) return null;
  const ext = await _idbGet('backupFolder').catch(()=>null);
  if(ext){
    try{
      if(await ext.queryPermission({mode:'readwrite'}) === 'granted') return { base, dir: ext, externo: true };
    }catch(e){ /* carpeta externa no disponible: se usa la de dentro */ }
  }
  const dir = await base.getDirectoryHandle(COPIAS_SUBCARPETA, { create: true });
  return { base, dir, externo: false, externaPerdida: !!ext };
}

/* Hace la copia del día. forzar=true la repite aunque ya exista la de hoy. */
async function hacerCopiaSeguridad(forzar){
  if(_copiaEnCurso) return { ok:false, motivo:'ya hay una copia en curso' };
  if(!folderModeActive()) return { ok:false, motivo:'solo con carpeta compartida' };
  _copiaEnCurso = true;
  try{
    const dest = await _copiasDestino();
    if(!dest) return { ok:false, motivo:'sin acceso a la carpeta' };
    const hoy = fechaLocalISO();
    if(!forzar){
      const yaHecha = await dest.dir.getDirectoryHandle(hoy, { create:false }).then(()=>true).catch(()=>false);
      // Una carpeta de hoy sin marca de "completa" es una copia a medias: se rehace.
      if(yaHecha){
        const completa = await dest.dir.getDirectoryHandle(hoy).then(d=> d.getFileHandle('_completa.txt')).then(()=>true).catch(()=>false);
        if(completa) return { ok:true, omitida:true };
      }
    }
    const carpeta = await dest.dir.getDirectoryHandle(hoy, { create:true });
    let copiados = 0, bytes = 0;
    for await (const [nombre, h] of dest.base.entries()){
      if(h.kind !== 'file' || !/\.json$/i.test(nombre) || /\.(tmp|bak)\.json$/i.test(nombre)) continue;
      const f = await h.getFile();
      const fh = await carpeta.getFileHandle(nombre, { create:true });
      const w = await fh.createWritable();
      await w.write(f);
      await w.close();
      copiados++; bytes += f.size;
    }
    if(!copiados) throw new Error('no se encontró ningún archivo de datos que copiar');
    const marca = await carpeta.getFileHandle('_completa.txt', { create:true });
    const wm = await marca.createWritable();
    await wm.write(`Copia completa ${new Date().toISOString()} — ${copiados} archivos`);
    await wm.close();
    await _copiasLimpiarAntiguas(dest.dir);
    _copiaGuardarInfo({ ultima: new Date().toISOString(), archivos: copiados, bytes, externo: dest.externo, error: null });
    return { ok:true, copiados, bytes, externo: dest.externo, externaPerdida: dest.externaPerdida };
  }catch(e){
    _copiaGuardarInfo({ error: (e && e.message) || String(e), errorFecha: new Date().toISOString() });
    return { ok:false, motivo:(e && e.message) || String(e) };
  }finally{
    _copiaEnCurso = false;
  }
}

async function _copiasLimpiarAntiguas(dir){
  const limite = new Date(); limite.setDate(limite.getDate() - COPIAS_RETENCION_DIAS);
  const corte = fechaLocalISO(limite);
  const borrar = [];
  for await (const [nombre, h] of dir.entries()){
    if(h.kind === 'directory' && /^\d{4}-\d{2}-\d{2}$/.test(nombre) && nombre < corte) borrar.push(nombre);
  }
  for(const n of borrar){ try{ await dir.removeEntry(n, { recursive:true }); }catch(e){ /* si no se puede borrar, se deja */ } }
}

/* Se llama al arrancar: hace la copia del día y vuelve a comprobar cada 30
   minutos por si la app se queda abierta varios días. Avisa si falla o si
   hace más de 2 días que no hay una copia buena. */
function iniciarCopiasAutomaticas(){
  if(window._copiasIniciadas) return;
  window._copiasIniciadas = true;
  const ciclo = async ()=>{
    if(typeof redModeActive === 'function' && redModeActive()) return; // la copia diaria la hace el PC
    if(typeof almacenInternoActive === 'function' && almacenInternoActive()) return; // tablet/móvil: la copia es el archivo que se descarga a mano
    if(!folderModeActive() || window._folderPermissionLost) return;
    const r = await hacerCopiaSeguridad(false);
    if(r.ok && !r.omitida){
      toast(`💾 Copia de seguridad de hoy hecha (${r.copiados} archivos, ${_fmtMB(r.bytes)}) en ${r.externo ? 'la carpeta externa' : COPIAS_SUBCARPETA}.`, '💾', 6000);
    }
    const btnC = document.getElementById('copias-btn');
    if(btnC){ const u = _copiaInfo().ultima; btnC.title = u ? 'Última copia: ' + new Date(u).toLocaleString('es-ES') : 'Copias de seguridad'; }
    if(!r.ok && r.motivo && !/carpeta/.test(r.motivo) && !window._avisoCopiaFallo){
      window._avisoCopiaFallo = true;
      toast('⚠️ La copia de seguridad automática ha fallado: ' + r.motivo, '⚠️', 9000);
    }
    // Recordatorio (una vez por semana) de elegir una carpeta externa: una copia
    // en el mismo disco no protege de un fallo del disco.
    try{
      const ext = await _idbGet('backupFolder').catch(()=>null);
      const ultAviso = Number(localStorage.getItem('suite_aviso_copia_externa') || 0);
      if(!ext && !window._avisoExterna && (Date.now() - ultAviso) > 7*86400000){
        window._avisoExterna = true;
        localStorage.setItem('suite_aviso_copia_externa', String(Date.now()));
        setTimeout(()=> toast('💡 Las copias están en el mismo disco que los datos. Elige una carpeta en OTRO disco o equipo en 💾 Copias de seguridad.', '💡', 12000), 7000);
      }
    }catch(e){ /* el recordatorio nunca debe molestar al arrancar */ }
    const ult = _copiaInfo().ultima;
    if(!window._avisoCopiaVieja && (!ult || (Date.now() - new Date(ult).getTime()) > 2*86400000)){
      window._avisoCopiaVieja = true;
      toast('⚠️ Hace más de 2 días que no hay una copia de seguridad correcta. Revisa 💾 Copias de seguridad.', '⚠️', 9000);
    }
  };
  setTimeout(ciclo, 6000);
  setInterval(ciclo, 30*60*1000);
}

/* Descarga un único archivo con TODOS los módulos — válido en cualquier modo. */
async function descargarCopiaCompleta(){
  const datos = {};
  for(const key of Object.keys(MODULES)){
    if(key==='fibra' || key==='pigtails' || key==='cablesred') continue;
    try{ const l = await getList(key); if(l && l.length) datos[key] = l; }catch(e){ /* un módulo ilegible no impide copiar el resto */ }
  }
  const blob = new Blob([JSON.stringify({ app:'gestion_almacen', fecha:new Date().toISOString(), datos })], { type:'application/json' });
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob);
  a.download = 'copia_gestion_almacen_' + fechaLocalISO() + '.json';
  document.body.appendChild(a); a.click(); a.remove();
  setTimeout(()=> URL.revokeObjectURL(a.href), 5000);
  _copiaGuardarInfo({ ultimaDescarga: new Date().toISOString() });
}

/* Guarda lo que hay AHORA de unos módulos en "_copias_seguridad/antes-de-<etiqueta>-AAAA-MM-DD_HHMM"
   (solo con carpeta compartida), para poder deshacer una operación que borra o
   fusiona datos. Devuelve { ok, carpeta, error }. Sin carpeta compartida devuelve ok:true y carpeta:null. */
async function guardarCopiaPrevia(etiqueta, claves){
  if(!folderModeActive()) return { ok:true, carpeta:null };
  try{
    const dest = await _copiasDestino();
    if(!dest) return { ok:false, carpeta:null, error:'La carpeta compartida no está conectada. Pulsa "Reconectar carpeta compartida" y vuelve a intentarlo.' };
    const d = new Date(), p2 = n=> String(n).padStart(2,'0');
    const nombre = 'antes-de-' + etiqueta + '-' + fechaLocalISO(d) + '_' + p2(d.getHours()) + p2(d.getMinutes());
    const carpeta = await dest.dir.getDirectoryHandle(nombre, { create:true });
    for(const k of claves){
      const fh = await carpeta.getFileHandle(k + '.json', { create:true });
      const w = await fh.createWritable(); await w.write(JSON.stringify(await getList(k))); await w.close();
    }
    return { ok:true, carpeta:nombre };
  }catch(e){
    return { ok:false, carpeta:null, error:'No se pudo guardar la copia previa: ' + ((e && e.message) || e) };
  }
}
/* Restaura módulos desde un archivo de "Descargar copia completa".
   Antes de cambiar nada guarda lo que hay AHORA en una carpeta
   "antes-de-restaurar-AAAA-MM-DD_HHMM" dentro de las copias (solo con carpeta
   compartida), para poder deshacer. Cada módulo se sustituye entero (no se
   mezcla: así el stock no se cuenta dos veces). */
async function restaurarCopiaDatos(datos, claves){
  const res = { ok:false, restaurados:[], seguridad:null, errores:[] };
  if(!datos || !claves || !claves.length) return res;
  if(folderModeActive()){
    try{
      const dest = await _copiasDestino();
      if(!dest){
        res.errores.push('La carpeta compartida no está conectada. Pulsa "🔄 Reconectar carpeta compartida" (menú, apartado Sistema) y vuelve a intentarlo. No se ha cambiado nada.');
        return res;
      }
      if(dest){
        const d = new Date(), p2 = n=> String(n).padStart(2,'0');
        const nombre = 'antes-de-restaurar-' + fechaLocalISO(d) + '_' + p2(d.getHours()) + p2(d.getMinutes());
        const carpeta = await dest.dir.getDirectoryHandle(nombre, { create:true });
        for(const k of claves){
          const actual = await getList(k);
          const fh = await carpeta.getFileHandle(k + '.json', { create:true });
          const w = await fh.createWritable(); await w.write(JSON.stringify(actual)); await w.close();
        }
        res.seguridad = nombre;
      }
    }catch(e){
      res.errores.push('No se pudo guardar la copia de seguridad previa: ' + ((e && e.message) || e));
      return res; // sin red de seguridad no se toca nada
    }
  }
  for(const k of claves){
    try{
      const lista = datos[k];
      if(!Array.isArray(lista)) continue;
      try{ delete _folderMtime[k]; }catch(e){}  // restaurar sustituye el módulo entero a propósito: no es un choque con otra persona
      const ok = await saveList(k, lista);
      if(ok === false) res.errores.push(k + ': no se pudo guardar' + (window._ultimoErrorGuardado ? ' (' + window._ultimoErrorGuardado + ')' : '')); else res.restaurados.push(k);
    }catch(e){ res.errores.push(k + ': ' + ((e && e.message) || e)); }
  }
  res.ok = res.restaurados.length > 0 && !res.errores.length;
  return res;
}
async function _restaurarDesdeArchivo(file, msg){
  let contenido, texto;
  const ficha = '📄 ' + esc(file.name || 'archivo') + ' · ' + (file.size/1048576).toFixed(1) + ' MB';
  msg(ficha + '<br>⏳ Leyendo el archivo…');
  if(!file.size){
    msg(ficha + '<br>⚠️ El archivo está <b>vacío</b> (0 bytes). Suele pasar cuando la tablet no ha terminado de descargarlo (Drive, correo, WhatsApp). Descárgalo entero a la tablet y elígelo desde <b>Descargas</b>.');
    return;
  }
  try{ texto = await file.text(); }
  catch(e){
    // Algunas tablets no dejan leer archivos de Drive/nube directamente: se prueba con el lector clásico.
    try{ texto = await new Promise((ok, ko)=>{ const r = new FileReader(); r.onload = ()=> ok(r.result); r.onerror = ()=> ko(r.error); r.readAsText(file); }); }
    catch(e2){ msg(ficha + '<br>⚠️ No se puede leer el archivo (' + esc((e2 && e2.message) || e2) + '). Si lo elegiste desde Drive o el correo, descárgalo antes a la tablet y elígelo desde <b>Descargas</b>.'); return; }
  }
  try{ contenido = JSON.parse(texto); }
  catch(e){ msg(ficha + '<br>⚠️ El archivo no es un JSON válido o está <b>cortado</b> (' + esc((e && e.message) || e).slice(0,120) + '). Vuelve a copiarlo a la tablet entero.'); return; }
  texto = null;
  if(!contenido || contenido.app !== 'gestion_almacen' || !contenido.datos){ msg('⚠️ Este archivo no es una copia completa de la app ("Descargar copia completa").'); return; }
  const datos = contenido.datos;
  const filas = [];
  for(const k of Object.keys(datos)){
    if(!MODULES[k] || !Array.isArray(datos[k])) continue;
    let actual = 0; try{ actual = (await getList(k)).length; }catch(e){}
    filas.push({ k, label: MODULES[k].label || k, copia: datos[k].length, actual });
  }
  if(!filas.length){ msg('⚠️ La copia no contiene ningún módulo reconocible.'); return; }
  const fecha = contenido.fecha ? new Date(contenido.fecha).toLocaleString('es-ES') : '?';
  msg(`<div style="border:1px solid var(--border,#E2E8F0);border-radius:10px;padding:12px;background:#F8FAFC;">
    <b>Copia del ${esc(fecha)}</b>
    <p style="margin:6px 0 10px;font-size:12px;color:var(--text-dim);">Marca lo que quieres restaurar. Cada módulo marcado se <b>sustituye entero</b> por el de la copia.
    Antes se guarda lo actual en una carpeta "antes-de-restaurar-…" por si quieres deshacerlo.</p>
    <table style="width:100%;font-size:13px;border-collapse:collapse;">
      <tr style="text-align:left;color:var(--text-dim);"><th></th><th>Módulo</th><th style="text-align:right;">Ahora</th><th style="text-align:right;">En la copia</th></tr>
      ${filas.map(f=>`<tr><td><input type="checkbox" class="rs-chk" data-k="${esc(f.k)}" ${f.copia > f.actual ? 'checked' : ''}></td>
        <td>${esc(f.label)}</td><td style="text-align:right;">${f.actual}</td>
        <td style="text-align:right;${f.copia !== f.actual ? 'font-weight:700;color:#4F46E5;' : ''}">${f.copia}</td></tr>`).join('')}
    </table>
    <button class="btn btn-primary" id="rs-ir" style="margin-top:12px;width:100%;">⏪ Restaurar lo marcado</button></div>`);
  const panel = document.getElementById('rs-ir').parentElement;
  document.getElementById('rs-ir').addEventListener('click', ()=>{
    const claves = [...document.querySelectorAll('.rs-chk')].filter(c=> c.checked).map(c=> c.dataset.k);
    if(!claves.length){ toast('Marca al menos un módulo.', '⚠️'); return; }
    // Confirmación dentro del propio panel (askYesNo reutiliza esta misma ventana y la borraría).
    document.getElementById('rs-ir').outerHTML = `<div id="rs-conf" style="margin-top:12px;padding:10px;border-radius:8px;background:#FEF3C7;font-size:13px;">
      ⚠️ Se van a sustituir <b>${claves.length}</b> módulo(s) por los de la copia del ${esc(fecha)}. Lo que hay ahora se guarda antes, por si quieres deshacerlo.
      <div style="display:flex;gap:8px;margin-top:10px;"><button class="btn btn-ghost" id="rs-no" style="flex:1;">Cancelar</button><button class="btn btn-primary" id="rs-si" style="flex:1;">Sí, restaurar</button></div></div>`;
    document.getElementById('rs-no').addEventListener('click', ()=> _restaurarDesdeArchivo(file, msg));
    document.getElementById('rs-si').addEventListener('click', async ()=>{
      document.getElementById('rs-si').disabled = true; document.getElementById('rs-no').disabled = true;
      // Si el navegador ha pedido volver a autorizar la carpeta, se hace AHORA, dentro de este clic
      // (es el único momento en que el navegador deja pedirlo).
      if(folderModeActive() && window._folderPermissionLost){
        try{ await reconnectSharedFolder(); }
        catch(e){ msg('⚠️ ' + esc(e.message || e)); return; }
      }
      msg('⏳ Guardando lo actual y restaurando…');
      const r = await restaurarCopiaDatos(datos, claves);
      if(r.errores.length && !r.restaurados.length){ msg('⚠️ ' + r.errores.map(esc).join('<br>')); return; }
      msg(`✅ Restaurado: ${r.restaurados.length} módulo(s).${r.seguridad ? ' Lo anterior está en <b>' + esc(r.seguridad) + '</b> (dentro de las copias).' : ''}${r.errores.length ? '<br>⚠️ ' + r.errores.map(esc).join('<br>') : ''}<br>Recargando…`);
      setTimeout(()=> location.reload(), 2500);
    });
  });
}

function _fmtMB(b){ return (b/1048576).toFixed(1) + ' MB'; }

function openCopiasModal(){
  const box = document.getElementById('modal-box-2');
  const info = _copiaInfo();
  const carpetaOk = folderModeActive() && !(typeof almacenInternoActive === 'function' && almacenInternoActive());
  const ult = info.ultima ? new Date(info.ultima).toLocaleString('es-ES') : null;
  const vieja = info.ultima && (Date.now() - new Date(info.ultima).getTime()) > 2*86400000;
  box.innerHTML = `
    <button class="modal-x-close" id="cp-close">✕</button>
    <h2>💾 Copias de seguridad</h2>
    <p style="color:var(--text-dim);font-size:13px;margin:-8px 0 14px;">
      Cada día, al abrir la app, se copian todos los datos y fotos a una carpeta con la fecha
      (se guardan los últimos ${COPIAS_RETENCION_DIAS} días). Así, si un archivo se daña o se
      sobrescribe, puedes recuperar el de otro día.
    </p>
    <div style="padding:12px 14px;border-radius:10px;margin-bottom:14px;font-size:13px;background:${!carpetaOk?'#F1F5F9':(info.error||vieja||!ult?'#FEF3C7':'#ECFDF5')};">
      ${!carpetaOk ? 'ℹ️ La copia automática solo funciona con <b>carpeta compartida</b> (menú 📁☁️). Mientras tanto, usa "Descargar copia completa".'
        : (ult ? `✅ Última copia: <b>${ult}</b> — ${info.archivos||'?'} archivos (${_fmtMB(info.bytes||0)}) en ${info.externo?'la <b>carpeta externa</b>':'<b>'+COPIAS_SUBCARPETA+'</b> (dentro de la carpeta compartida)'}.`
                 : '⚠️ Todavía no se ha hecho ninguna copia.')}
      ${info.error ? `<div style="color:#B45309;margin-top:6px;">⚠️ Último error: ${esc(info.error)}</div>` : ''}
    </div>
    <div style="display:flex;flex-direction:column;gap:10px;">
      <button class="btn btn-primary" id="cp-ahora" ${carpetaOk?'':'disabled'}>💾 Hacer copia ahora</button>
      <button class="btn btn-ghost" id="cp-externa" ${folderModeSupported()?'':'disabled'}>📂 Elegir carpeta externa de copias (otro disco o unidad)</button>
      <button class="btn btn-ghost" id="cp-descargar">⬇️ Descargar copia completa (un archivo)</button>
      <button class="btn btn-ghost" id="cp-restaurar">⏪ Restaurar desde un archivo de copia completa…</button>
      <input type="file" id="cp-restaurar-file" style="display:none;">
    </div>
    <p style="color:var(--text-faint);font-size:12px;margin:14px 0 0;">
      Recomendado: elige una carpeta en <b>otro disco o en otro equipo</b>. Si la copia está en el mismo disco que los datos,
      protege de borrados y archivos dañados, pero no de un fallo del disco.
    </p>
    <div id="cp-msg" style="font-size:13px;margin-top:10px;"></div>`;
  document.getElementById('modal-overlay-2').classList.add('active');
  const msg = t=>{ document.getElementById('cp-msg').innerHTML = t; };
  document.getElementById('cp-close').addEventListener('click', ()=> closeModal('modal-overlay-2'));
  document.getElementById('cp-ahora').addEventListener('click', async ()=>{
    msg('⏳ Copiando…');
    const r = await hacerCopiaSeguridad(true);
    if(r.ok){ msg(`✅ Copia hecha: ${r.copiados} archivos (${_fmtMB(r.bytes)}).`); setTimeout(openCopiasModal, 1200); }
    else msg('⚠️ No se pudo: ' + esc(r.motivo));
  });
  document.getElementById('cp-externa').addEventListener('click', async ()=>{
    try{
      const h = await window.showDirectoryPicker({ mode:'readwrite' });
      await _idbSet('backupFolder', h);
      msg('⏳ Copiando a la nueva carpeta…');
      const r = await hacerCopiaSeguridad(true);
      if(r.ok){ msg('✅ Carpeta externa guardada y primera copia hecha.'); setTimeout(openCopiasModal, 1200); }
      else msg('⚠️ Carpeta guardada, pero la copia falló: ' + esc(r.motivo));
    }catch(e){ if(e.name !== 'AbortError') msg('⚠️ ' + esc(e.message || e)); }
  });
  document.getElementById('cp-restaurar').addEventListener('click', ()=> document.getElementById('cp-restaurar-file').click());
  document.getElementById('cp-restaurar-file').addEventListener('change', e=>{ const f = e.target.files[0]; if(f) _restaurarDesdeArchivo(f, msg); else msg('⚠️ No se ha elegido ningún archivo.'); });
  document.getElementById('cp-descargar').addEventListener('click', async ()=>{
    msg('⏳ Preparando…'); await descargarCopiaCompleta(); msg('✅ Copia descargada.');
  });
}
