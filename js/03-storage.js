/* 03-storage.js — Storage helpers: localStorage + sync opcional con servidor propio (api.php)
   (parte de la suite; se carga en orden junto al resto de js/*.js) */
/* ============================================================
   STORAGE HELPERS — datos compartidos en un servidor propio (api.php)
   Antes se guardaba todo solo en este navegador (localStorage); ahora se
   lee y se guarda en el servidor que hayas configurado, para que todos los
   que abran la app vean y guarden lo mismo (imágenes incluidas).

   También soporta un segundo modo, "carpeta compartida": si no tienes un
   servidor web de verdad (por ejemplo, solo una unidad de red tipo Z:),
   Chrome/Edge pueden leer y escribir directamente archivos dentro de esa
   carpeta, sin necesitar PHP ni ningún servidor. Solo funciona en
   navegadores basados en Chromium (Chrome, Edge); en Firefox/Safari no
   está disponible esta función del navegador.
   ============================================================ */
function getServerConfig(){
  try{ return JSON.parse(localStorage.getItem('suite_server_config')) || null; }
  catch(e){ return null; }
}
function setServerConfig(cfg){
  localStorage.setItem('suite_server_config', JSON.stringify(cfg));
}
function serverConfigured(){
  const c = getServerConfig();
  return !!(c && c.url && c.token);
}

/* ---- Modo "carpeta compartida" (File System Access API) ---- */
function folderModeSupported(){
  return typeof window.showDirectoryPicker === 'function';
}
/* Envuelve cualquier promesa con un límite de tiempo: si no responde en
   ese plazo, falla con un mensaje claro en vez de quedarse colgada para
   siempre sin avisar (le pasó en concreto a IndexedDB al abrir el archivo
   directamente desde una unidad de red, sin pasar por un servidor web). */
function _withTimeout(promise, ms, mensaje){
  return new Promise((resolve, reject)=>{
    const t = setTimeout(()=> reject(new Error(mensaje || 'La operación ha tardado demasiado.')), ms);
    promise.then(v=>{ clearTimeout(t); resolve(v); }, e=>{ clearTimeout(t); reject(e); });
  });
}
function _idb(){
  return _withTimeout(new Promise((resolve, reject)=>{
    const req = indexedDB.open('suite_folder_db', 1);
    req.onupgradeneeded = ()=> req.result.createObjectStore('handles');
    req.onsuccess = ()=> resolve(req.result);
    req.onerror = ()=> reject(req.error);
  }), 8000, 'El navegador no responde al guardar/leer la carpeta conectada (IndexedDB). Prueba a abrir la app desde un disco local en vez de directamente desde la unidad de red.');
}
async function _idbGet(key){
  const db = await _idb();
  return _withTimeout(new Promise((resolve, reject)=>{
    const tx = db.transaction('handles', 'readonly');
    const req = tx.objectStore('handles').get(key);
    req.onsuccess = ()=> resolve(req.result || null);
    req.onerror = ()=> reject(req.error);
  }), 8000, 'El navegador no responde al leer la carpeta conectada.');
}
async function _idbSet(key, value){
  const db = await _idb();
  return _withTimeout(new Promise((resolve, reject)=>{
    const tx = db.transaction('handles', 'readwrite');
    tx.objectStore('handles').put(value, key);
    tx.oncomplete = ()=> resolve();
    tx.onerror = ()=> reject(tx.error);
  }), 8000, 'El navegador no responde al guardar la carpeta conectada.');
}
async function _idbDelete(key){
  const db = await _idb();
  return new Promise((resolve, reject)=>{
    const tx = db.transaction('handles', 'readwrite');
    tx.objectStore('handles').delete(key);
    tx.oncomplete = ()=> resolve();
    tx.onerror = ()=> reject(tx.error);
  });
}
function folderModeActive(){
  if(typeof redModeActive === 'function' && redModeActive()) return true;
  if(typeof almacenInternoActive === 'function' && almacenInternoActive()) return true;
  return localStorage.getItem('suite_storage_mode') === 'folder';
}
/* Recoge todo lo que ya hay guardado SOLO en este navegador (todos los
   módulos, más la lista de usuarios) para poder copiarlo al conectar un
   servidor o carpeta compartida por primera vez — así no se pierde nada
   de lo que ya se había metido antes de compartir. */
function _collectAllLocalData(){
  const datos = {};
  Object.keys(MODULES).forEach(key=>{
    try{
      const raw = localStorage.getItem('suite_'+key);
      if(raw){ const parsed = JSON.parse(raw); if(Array.isArray(parsed) && parsed.length) datos[key] = parsed; }
    }catch(e){ /* ignora módulos corruptos, no bloquea el resto */ }
  });
  return datos;
}
async function connectSharedFolder(){
  if(!folderModeSupported()) throw new Error('Tu navegador no permite esto (usa Chrome o Edge).');
  const datosLocales = _collectAllLocalData();
  const handle = await window.showDirectoryPicker({ mode: 'readwrite' });
  // Copia lo que ya tenías en este navegador a la carpeta, SOLO si la
  // carpeta está vacía (para no pisar por accidente datos que ya haya
  // ahí, guardados por otro compañero).
  for(const [key, list] of Object.entries(datosLocales)){
    try{
      const yaExiste = await handle.getFileHandle(key+'.json', {create:false}).then(fh=>fh.getFile()).then(f=>f.text()).catch(()=>null);
      if(!yaExiste || !yaExiste.trim() || yaExiste.trim()==='[]'){
        const fh = await handle.getFileHandle(key+'.json', {create:true});
        const w = await fh.createWritable();
        await w.write(JSON.stringify(list));
        await w.close();
      }
    }catch(e){ /* si falla un módulo concreto, se sigue con los demás */ }
  }
  await _idbSet('sharedFolder', handle);
  localStorage.setItem('suite_storage_mode', 'folder');
  return handle;
}
async function disconnectSharedFolder(){
  await _idbDelete('sharedFolder');
  localStorage.removeItem('suite_storage_mode');
}
async function _getSharedFolderHandle(){
  if(typeof redModeActive === 'function' && redModeActive()) return await _redDir();
  if(typeof almacenInternoActive === 'function' && almacenInternoActive()) return await _almacenInternoDir();
  const handle = await _idbGet('sharedFolder');
  if(!handle){
    // Modo carpeta activo pero sin carpeta guardada (otra dirección/puerto o
    // datos del navegador borrados): se muestra "Reconectar", que ahora
    // permite elegir la carpeta de nuevo.
    if(folderModeActive()){
      window._folderPermissionLost = true;
      const b1 = document.getElementById('server-config-btn'); if(b1) b1.classList.add('needs-reconnect');
      const b2 = document.getElementById('folder-reconnect-navbtn'); if(b2) b2.style.display = 'flex';
    }
    return null;
  }
  // Solo se comprueba el permiso (esto sí se puede hacer solo, sin que el
  // usuario haga clic en nada). Si ya NO está concedido, no se puede volver
  // a pedir automáticamente: el navegador exige que sea justo después de un
  // clic real de la persona, si no, se queda esperando para siempre. En ese
  // caso se avisa para que pulse "Reconectar" y así sí se le puede pedir.
  const perm = await _withTimeout(
    handle.queryPermission({ mode: 'readwrite' }),
    8000,
    'El navegador no responde al comprobar el permiso de la carpeta compartida (puede pasar con unidades de red). Prueba a reconectar, o a abrir la app desde un disco local.'
  );
  if(perm === 'granted') return handle;
  window._folderPermissionLost = true;
  const btn = document.getElementById('server-config-btn');
  if(btn) btn.classList.add('needs-reconnect');
  const navBtnReconnect = document.getElementById('folder-reconnect-navbtn');
  if(navBtnReconnect) navBtnReconnect.style.display = 'flex';
  if(!window._warnedFolderPermission){
    window._warnedFolderPermission = true;
    toast('⚠️ Hay que volver a autorizar el acceso a la carpeta compartida — pulsa "🔄 Reconectar carpeta compartida" en el menú, en Sistema.', '⚠️', 8000);
  }
  return null;
}
async function reconnectSharedFolder(){
  let handle = await _idbGet('sharedFolder').catch(()=>null);
  let concedido = false;
  // Esta llamada SÍ funciona, porque se hace justo dentro del clic del botón.
  if(handle){
    try{ concedido = (await handle.requestPermission({ mode: 'readwrite' })) === 'granted'; }
    catch(e){ concedido = false; /* carpeta ya no accesible: se pide elegirla de nuevo */ }
  }
  // Si no hay carpeta guardada (p. ej. la app se abrió desde otra dirección o
  // puerto, o se borraron los datos del navegador), o el permiso no se
  // concede, se abre el selector para elegir la MISMA carpeta de nuevo. El
  // clic del botón sigue valiendo, así que el navegador lo permite.
  if(!concedido){
    if(!folderModeSupported()) throw new Error('Tu navegador no permite esto (usa Chrome o Edge).');
    let nuevo;
    try{ nuevo = await window.showDirectoryPicker({ mode: 'readwrite' }); }
    catch(e){ throw new Error(e && e.name === 'AbortError' ? 'Has cancelado: hay que elegir la carpeta compartida para reconectar.' : ('No se pudo abrir el selector de carpeta: ' + (e.message || e))); }
    await _idbSet('sharedFolder', nuevo);
    localStorage.setItem('suite_storage_mode', 'folder');
    handle = nuevo;
  }
  window._folderPermissionLost = false;
  window._warnedFolderPermission = false;
  const btn = document.getElementById('server-config-btn');
  if(btn) btn.classList.remove('needs-reconnect');
  const navBtnReconnect = document.getElementById('folder-reconnect-navbtn');
  if(navBtnReconnect) navBtnReconnect.style.display = 'none';
  return handle;
}

/* ============================================================
   FOTOS EN ARCHIVOS APARTE (fotos_0.json, fotos_1.json, ...)
   En la carpeta compartida, las fotos NO van dentro de cada producto: el
   producto solo guarda una referencia "foto:<id>" y la foto real (dataURL)
   está en los archivos fotos_N.json (lista de {i:id, d:dataURL}). Así los
   archivos de datos pesan poco. Al LEER se convierten las referencias en la
   foto real; al GUARDAR se hace al revés (las fotos nuevas se añaden a un
   fotos_N.json antes de escribir el archivo de datos).
   ============================================================ */
const FOTOS_ARCHIVOS = '0123456789abcdef'.split('');  // fotos_0.json … fotos_f.json
const _fotos = { cargado:false, mapa:new Map(), porDatos:new Map(), archivos:{}, promesa:null };
function _hashFoto(str){
  let h1 = 0x811c9dc5, h2 = 0x01000193 ^ str.length;
  for(let i=0;i<str.length;i++){
    const c = str.charCodeAt(i);
    h1 = Math.imul(h1 ^ c, 16777619) >>> 0;
    h2 = Math.imul(h2 + c, 2246822519) >>> 0;
  }
  return 'h' + h1.toString(36) + h2.toString(36);
}
async function _leerArchivoFotos(dir, nombre){
  try{
    const fh = await dir.getFileHandle(nombre, { create:false });
    const t = await (await fh.getFile()).text();
    if(!t.trim()) return null;
    const arr = JSON.parse(t);
    return Array.isArray(arr) ? arr : null;
  }catch(e){ return null; }
}
/* Indicador discreto de "cargando la carpeta" (abajo a la izquierda). */
function _pillCarga(texto){
  let el = document.getElementById('carga-carpeta-pill');
  if(!texto){ if(el) el.remove(); return; }
  if(!el){
    el = document.createElement('div'); el.id = 'carga-carpeta-pill';
    el.style.cssText = 'position:fixed;left:16px;bottom:16px;z-index:9000;background:#0F172A;color:#fff;font:600 12px system-ui,sans-serif;padding:8px 14px;border-radius:999px;box-shadow:0 6px 18px rgba(15,23,42,.35);opacity:.92;pointer-events:none;';
    document.body.appendChild(el);
  }
  el.textContent = '📁 ' + texto;
}
async function _cargarFotos(dir){
  if(_fotos.cargado) return;
  if(_fotos.promesa) return _fotos.promesa;
  _fotos.promesa = (async ()=>{
    const mapa = new Map(), porDatos = new Map(), archivos = {};
    let hechos = 0;
    const t0 = Date.now();
    // Los 16 archivos (0-9 y a-f) se leen A LA VEZ (antes eran uno tras otro,
    // y con la carpeta en red cada uno sumaba su espera). Si falta uno, se
    // sigue con el resto. Si el principal falla o está vacío, se usa la copia.
    const resultados = await Promise.all(FOTOS_ARCHIVOS.map(async n=>{
      let arr = await _leerArchivoFotos(dir, 'fotos_'+n+'.json');
      if(!arr) arr = await _leerArchivoFotos(dir, 'fotos_'+n+'.bak.json');
      if(!arr) arr = await _leerArchivoFotos(dir, 'fotos_'+n+'.tmp.json');
      hechos++;
      if(Date.now() - t0 > 1200) _pillCarga('Cargando fotos… ' + hechos + '/' + FOTOS_ARCHIVOS.length);
      return [n, arr];
    }));
    resultados.forEach(([n, arr])=>{
      if(!arr) return;
      archivos[n] = arr.length;
      arr.forEach(e=>{ if(e && e.i && e.d){ mapa.set(e.i, e.d); porDatos.set(e.d, e.i); } });
    });
    _fotos.mapa = mapa; _fotos.porDatos = porDatos; _fotos.archivos = archivos; _fotos.cargado = true;
    _pillCarga(null);
  })().finally(()=>{ _fotos.promesa = null; _pillCarga(null); });
  return _fotos.promesa;
}
/* Sustituye "foto:<id>" por la foto real (en memoria). */
async function _resolverFotos(dir, lista){
  if(!Array.isArray(lista)) return lista;
  if(!lista.some(it=> it && typeof it.imagen === 'string' && it.imagen.startsWith('foto:'))) return lista;
  await _cargarFotos(dir);
  return lista.map(it=>{
    if(it && typeof it.imagen === 'string' && it.imagen.startsWith('foto:')){
      const d = _fotos.mapa.get(it.imagen.slice(5));
      if(d) return { ...it, imagen: d };
    }
    return it;
  });
}
/* Convierte las fotos reales (dataURL) en referencias y guarda las nuevas
   en el fotos_X.json con menos fotos. Lo que no se pueda resolver se deja
   tal cual (nunca se pierde una referencia). */
async function _externalizarFotos(dir, lista){
  if(!Array.isArray(lista)) return lista;
  if(!lista.some(it=> it && typeof it.imagen === 'string' && it.imagen.startsWith('data:'))) return lista;
  await _cargarFotos(dir);
  const nuevas = [];
  const salida = lista.map(it=>{
    if(!(it && typeof it.imagen === 'string' && it.imagen.startsWith('data:'))) return it;
    let id = _fotos.porDatos.get(it.imagen);
    if(!id){
      id = _hashFoto(it.imagen);
      while(_fotos.mapa.has(id) && _fotos.mapa.get(id) !== it.imagen) id += 'x';
      _fotos.mapa.set(id, it.imagen); _fotos.porDatos.set(it.imagen, id);
      nuevas.push({ i:id, d:it.imagen });
    }
    return { ...it, imagen: 'foto:' + id };
  });
  if(nuevas.length){
    // Las nuevas van al archivo con menos fotos (así se reparten).
    let destino = FOTOS_ARCHIVOS[0], min = Infinity;
    FOTOS_ARCHIVOS.forEach(n=>{ const c = _fotos.archivos[n] || 0; if(c < min){ min = c; destino = n; } });
    const actual = (await _leerArchivoFotos(dir, 'fotos_'+destino+'.json')) || [];
    nuevas.forEach(f=> actual.push(f));
    await _escribirArchivoFotos(dir, destino, actual);
    _fotos.archivos[destino] = actual.length;
  }
  return salida;
}
async function _escribirArchivoFotos(dir, n, arr){
  const contenido = JSON.stringify(arr);
  const tmp = await dir.getFileHandle('fotos_'+n+'.tmp.json', { create:true });
  let w = await tmp.createWritable(); await w.write(contenido); await w.close();
  if((await (await tmp.getFile()).text()) !== contenido) throw new Error('No se pudieron guardar las fotos nuevas (copia temporal incorrecta) — reinténtalo.');
  const fh = await dir.getFileHandle('fotos_'+n+'.json', { create:true });
  w = await fh.createWritable(); await w.write(contenido); await w.close();
}
/* Marca de modificación de cada archivo la última vez que esta app lo leyó o
   lo guardó. Antes de guardar se compara con la actual: si no coincide, otra
   persona (u otra pestaña) lo ha cambiado entretanto. */
const _folderMtime = {};
// Texto ya leído de cada archivo, válido mientras no cambie su fecha de
// modificación ni su tamaño: así, abrir un módulo otra vez NO vuelve a
// descargar el archivo entero de la carpeta (solo se pregunta su fecha).
const _folderTexto = {};
const _FOLDER_TEXTO_MAX = 40 * 1024 * 1024;
async function _folderReadJSON(key){
  const dir = await _getSharedFolderHandle();
  if(!dir) throw new Error('Sin acceso a la carpeta compartida — vuelve a conectarla en "📁☁️".');
  try{
    const leer = (async ()=>{
      const fileHandle = await dir.getFileHandle(key + '.json', { create: false });
      const file = await fileHandle.getFile();
      _folderMtime[key] = file.lastModified;
      const cache = _folderTexto[key];
      let text;
      if(cache && cache.mtime === file.lastModified && cache.size === file.size) text = cache.text;
      else{
        text = await file.text();
        if(text.length < _FOLDER_TEXTO_MAX && file.lastModified) _folderTexto[key] = { mtime:file.lastModified, size:file.size, text };
      }
      if(!text.trim()){
        // El archivo existe pero está vacío: lo normal es que nunca haya
        // tenido datos, pero si HAY una copia de seguridad con contenido,
        // seguramente sea porque un guardado anterior se quedó a medias
        // (interrumpido, red lenta...). Se avisa en vez de mostrar la app
        // como si de verdad no hubiera ningún producto.
        try{
          const bakHandle = await dir.getFileHandle(key + '.bak.json', { create: false });
          const bakText = await (await bakHandle.getFile()).text();
          if(bakText && bakText.trim() && bakText.trim() !== '[]'){
            toast(`⚠️ "${key}.json" está vacío pero hay una copia de seguridad con datos — probablemente un guardado se quedó a medias. Pulsa 🕐 "Restaurar copia de seguridad" en ese módulo para recuperarlo.`, '⚠️', 10000);
          }
        }catch(e2){ /* tampoco hay backup: no hay nada que avisar */ }
        return [];
      }
      return await _resolverFotos(dir, JSON.parse(text));
    })();
    const resultado = await _withTimeout(leer, 60000, `La lectura de "${key}.json" desde la carpeta compartida ha tardado demasiado (¿va lenta la red, o el archivo es muy grande?).`);
    // El contenido debe ser siempre una lista. Si el JSON es válido pero no
    // es un array (por ejemplo, un objeto suelto o un archivo dañado), se
    // avisa y se trata como vacío, en vez de dejar que rompa el resto de
    // la app más adelante con un error críptico.
    if(!Array.isArray(resultado)){
      toast(`⚠️ "${key}.json" no tiene el formato esperado (no es una lista) — se está tratando como vacío. Puede que el archivo esté dañado; prueba a restaurar la copia de seguridad con 🕐.`, '⚠️', 9000);
      return [];
    }
    return resultado;
  }catch(e){
    if(e.name === 'NotFoundError') return []; // archivo aún no existe: lista vacía
    throw e;
  }
}
async function _folderWriteJSON(key, list){
  const dir = await _getSharedFolderHandle();
  if(!dir) throw new Error('Sin acceso a la carpeta compartida — vuelve a conectarla en "📁☁️".');
  // ¿Alguien ha modificado el archivo desde que lo leímos? Se pregunta ANTES
  // de empezar a escribir (y fuera del límite de tiempo del guardado).
  // En el almacén interno del navegador (tablet) no hay "otra persona": no se pregunta.
  if(_folderMtime[key] !== undefined && !(typeof almacenInternoActive === 'function' && almacenInternoActive())){
    let actualMtime = null;
    try{ actualMtime = (await (await dir.getFileHandle(key + '.json', { create:false })).getFile()).lastModified; }catch(e){ /* no existe: nada que comparar */ }
    if(actualMtime !== null && actualMtime !== _folderMtime[key]){
      const sobrescribir = await askYesNo(
        '⚠️ Otra persona ha modificado estos datos',
        'El archivo "' + key + '.json" ha cambiado desde que lo abriste (otro usuario u otra ventana ha guardado cambios). Si sigues, se sobrescribirán sus cambios con los tuyos (se guarda una copia de su versión en "' + key + '.bak.json").\n\nLo más seguro es cancelar, recargar la página (Ctrl+F5) y repetir tu cambio.',
        'Sobrescribir igualmente', 'Cancelar'
      );
      if(!sobrescribir){
        delete _folderMtime[key];
        throw new Error('Guardado cancelado: "' + key + '" lo había modificado otra persona. Recarga la página (Ctrl+F5) para ver sus cambios y repite el tuyo.');
      }
    }
  }
  let contenido;
  const escribir = (async ()=>{
    // Las fotos reales se pasan a fotos_N.json ANTES de tocar el archivo de
    // datos, para que ninguna referencia quede sin su foto si algo falla.
    contenido = JSON.stringify(await _externalizarFotos(dir, list));
    // La copia de seguridad ya NO bloquea el guardado: se lee el contenido
    // actual en paralelo con escribir el archivo temporal (en vez de una
    // cosa detrás de otra), y la propia copia se escribe en segundo plano
    // DESPUÉS de guardar lo importante — así el usuario no tiene que
    // esperar 5 operaciones de archivo seguidas para ver "Guardado", solo
    // las 3 que de verdad hacen falta para guardar de forma segura.
    const leerActualParaBackup = (async ()=>{
      try{
        const currentHandle = await dir.getFileHandle(key + '.json', { create: false });
        return await (await currentHandle.getFile()).text();
      }catch(e){ return null; } // no había archivo previo: nada que respaldar
    })();
    // Se escribe primero en un archivo TEMPORAL aparte, y se comprueba que
    // se ha escrito bien (releyéndolo) ANTES de tocar el archivo real. Así,
    // si la red se corta o tarda demasiado a mitad de escribir, el archivo
    // de siempre (key.json) se queda intacto tal como estaba, en vez de
    // quedarse vacío o a medias.
    const tmpHandle = await dir.getFileHandle(key + '.tmp.json', { create: true });
    const tmpWritable = await tmpHandle.createWritable();
    await tmpWritable.write(contenido);
    await tmpWritable.close();
    const tmpCheck = await (await tmpHandle.getFile()).text();
    if(tmpCheck !== contenido) throw new Error('La copia temporal no coincide con lo que se quería guardar — no se ha tocado el archivo real, reinténtalo.');
    // Ahora sí, el paso final: escribir el archivo real. Este último paso es
    // rápido (el contenido va desde el temporal, ya verificado), así que el
    // riesgo de que se corte justo aquí es mucho menor.
    const fileHandle = await dir.getFileHandle(key + '.json', { create: true });
    const writable = await fileHandle.createWritable();
    await writable.write(contenido);
    await writable.close();
    delete _folderTexto[key];
    try{ _folderMtime[key] = (await fileHandle.getFile()).lastModified; }catch(e){}
    // La copia de seguridad se escribe ahora, en segundo plano, sin que
    // nadie tenga que esperarla — si falla, no pasa nada grave (es una red
    // de seguridad adicional, no el guardado en sí).
    leerActualParaBackup.then(currentText=>{
      if(!currentText || !currentText.trim() || currentText.trim() === '[]') return;
      dir.getFileHandle(key + '.bak.json', { create: true })
        .then(bakHandle=> bakHandle.createWritable())
        .then(async bakWritable=>{ await bakWritable.write(currentText); await bakWritable.close(); })
        .catch(()=>{});
    });
  })();
  await _withTimeout(escribir, 40000, `El guardado de "${key}.json" en la carpeta compartida ha tardado demasiado (¿va lenta la red, o hay demasiados datos/fotos de golpe?).`);
}
/* Al abrir la app con carpeta compartida: las fotos y todos los archivos de
   datos se piden a la vez desde el primer momento (antes se pedían uno tras
   otro según se iba entrando en cada pantalla). Lo que llegue queda listo para
   cuando se abra cada módulo. */
async function precargarCarpeta(){
  if(!folderModeActive()) return;
  try{
    const dir = await _getSharedFolderHandle();
    if(!dir) return;
    const t0 = Date.now();
    const claves = new Set(['inventario','inventario_isp','inventario_anxanet','inventario_ext','vehiculos','almacen','albaranes','ciclovida','historial','trash']);
    try{ Object.keys(MODULES).forEach(k=> claves.add(k)); }catch(e){}
    const cola = [..._claves_ordenadas(claves)];
    const trabajador = async ()=>{ while(cola.length){ const k = cola.shift(); try{ await getList(k); }catch(e){} } };
    await Promise.all([ _cargarFotos(dir).catch(()=>{}), trabajador(), trabajador(), trabajador(), trabajador() ]);
    window._precargaCarpetaMs = Date.now() - t0;
  }catch(e){ /* sin acceso: lo avisa la propia app al abrir cada módulo */ }
  finally{ _pillCarga(null); }
}
function _claves_ordenadas(set){ return [...set]; }
async function _folderReadBackupJSON(key){
  const dir = await _getSharedFolderHandle();
  if(!dir) throw new Error('Sin acceso a la carpeta compartida.');
  try{
    const leer = (async ()=>{
      const fileHandle = await dir.getFileHandle(key + '.bak.json', { create: false });
      const text = await (await fileHandle.getFile()).text();
      return text.trim() ? await _resolverFotos(dir, JSON.parse(text)) : null;
    })();
    return await _withTimeout(leer, 25000, `La lectura de la copia de seguridad de "${key}" ha tardado demasiado.`);
  }catch(e){
    if(e.name === 'NotFoundError') return null;
    throw e;
  }
}

// Evita disparar dos peticiones idénticas a la vez si varias partes de la
// app piden el mismo módulo casi al mismo tiempo (muy habitual al renderizar).
const _getListInFlight = {};
// Caché breve en memoria: guardar o eliminar un registro dispara varias
// llamadas seguidas a getList/saveList del MISMO módulo en fracciones de
// segundo (comprobar el registro, aplicar el ajuste de stock, moverlo a la
// papelera, refrescar la tabla...) y, con servidor o carpeta compartida,
// cada una es un viaje de red/disco completo — de ahí la lentitud al
// guardar y eliminar. Con esta caché, esas llamadas seguidas reutilizan el
// mismo dato en vez de volver a pedirlo, y se limpia sola pasado un
// instante para no perder frescura si hay más gente editando a la vez.
const _listCache = {};
const LIST_CACHE_MS = 2000;
function _listCacheGet(key){
  const hit = _listCache[key];
  if(!hit || (Date.now() - hit.ts) > LIST_CACHE_MS) return null;
  return Array.isArray(hit.data) ? hit.data.slice() : hit.data;
}
function _listCacheSet(key, data){
  _listCache[key] = { data, ts: Date.now() };
}
async function getList(key){
  const cached = _listCacheGet(key);
  if(cached) return cached;
  if(folderModeActive()){
    if(_getListInFlight[key]) return _getListInFlight[key];
    const p = (async ()=>{
      try{
        const data = await _folderReadJSON(key);
        _listCacheSet(key, data);
        return data;
      }catch(e){
        toast('⚠️ ' + (e.message || 'No se pudo leer de la carpeta compartida'), '⚠️', 6000);
        return [];
      }finally{
        delete _getListInFlight[key];
      }
    })();
    _getListInFlight[key] = p;
    return p;
  }
  const cfg = getServerConfig();
  if(!cfg || !cfg.url || !cfg.token){
    // Sin servidor configurado todavía: se avisa una vez y se sigue
    // funcionando solo en este navegador, para no dejar la app en blanco.
    if(!window._warnedNoServer){ window._warnedNoServer = true; toast('⚠️ Sin datos compartidos configurados — usando solo este navegador. Ábrelo desde el menú "📁☁️".', '⚠️', 6000); }
    try{
      const data = JSON.parse(localStorage.getItem('suite_'+key)) || [];
      _listCacheSet(key, data);
      return data;
    }
    catch(e){ return []; }
  }
  if(_getListInFlight[key]) return _getListInFlight[key];
  const p = (async ()=>{
    const controller = new AbortController();
    const timeoutId = setTimeout(()=> controller.abort(), 25000);
    try{
      const res = await fetch(cfg.url + '?key=' + encodeURIComponent(key), {
        headers: { 'X-Auth-Token': cfg.token },
        signal: controller.signal
      });
      if(!res.ok){
        if(res.status === 401) toast('⚠️ El servidor rechazó la clave de acceso — revísala en "☁️ Servidor"', '⚠️', 6000);
        else toast('⚠️ El servidor devolvió un error al cargar "'+key+'" (código '+res.status+')', '⚠️', 6000);
        return [];
      }
      const data = await res.json();
      const list = Array.isArray(data) ? data : [];
      _listCacheSet(key, list);
      return list;
    }catch(e){
      if(e.name === 'AbortError') toast('⚠️ El servidor ha tardado demasiado en responder al cargar "'+key+'" (más de 25s) — puede que tenga demasiados datos o que la conexión vaya lenta.', '⚠️', 7000);
      else toast('⚠️ No se pudo conectar con el servidor compartido — comprueba tu conexión', '⚠️', 5000);
      return [];
    }finally{
      clearTimeout(timeoutId);
      delete _getListInFlight[key];
    }
  })();
  _getListInFlight[key] = p;
  return p;
}
async function saveList(key, list){
  _mostrarIndicadorGuardado('guardando');
  const ok = await _saveListInterno(key, list);
  if(ok){
    _registrarHistorial(key, list);
    _mostrarIndicadorGuardado('guardado');
  } else {
    _mostrarIndicadorGuardado('error');
  }
  return ok;
}
let _indicadorGuardadoTimer = null;
function _mostrarIndicadorGuardado(estado){
  const el = document.getElementById('save-indicator');
  if(!el) return;
  clearTimeout(_indicadorGuardadoTimer);
  el.style.display = 'inline-flex';
  if(estado === 'guardando'){
    el.innerHTML = '<span class="spinner-dot"></span> Guardando…';
    el.style.color = 'var(--text-dim)';
  } else if(estado === 'guardado'){
    el.innerHTML = '✓ Guardado';
    el.style.color = '#059669';
    _indicadorGuardadoTimer = setTimeout(()=>{ el.style.display = 'none'; }, 2500);
  } else {
    el.innerHTML = '⚠️ Sin guardar';
    el.style.color = '#E11D48';
    _indicadorGuardadoTimer = setTimeout(()=>{ el.style.display = 'none'; }, 5000);
  }
}
/* Apunta en el historial quién ha guardado qué módulo y cuándo, con
   cuántos registros quedaron — para saber qué se ha tocado y quién, sobre
   todo si sois varias personas usando la carpeta/servidor compartido. No
   se registra el propio historial, ni la copia del documento de Ciclo de
   Vida (son datos internos, no "registros" que interese auditar). */
function _registrarHistorial(key, list){
  if(key === 'historial' || key === 'ciclovida_doc') return;
  historialEnCola.push({
    id: uid(), fecha: new Date().toISOString(),
    usuario: currentUser || '(desconocido)', modulo: key,
    registros: Array.isArray(list) ? list.length : 0,
  });
  clearTimeout(_historialFlushTimer);
  _historialFlushTimer = setTimeout(_volcarHistorial, 1500);
}
let historialEnCola = [];
let _historialFlushTimer = null;
async function _volcarHistorial(){
  if(!historialEnCola.length) return;
  const pendientes = historialEnCola; historialEnCola = [];
  try{
    const actual = await getList('historial');
    const combinado = [...actual, ...pendientes].slice(-500); // se guardan como mucho los últimos 500
    await _saveListInterno('historial', combinado);
  }catch(e){ /* si falla, no pasa nada grave — el historial es informativo, no crítico */ }
}
async function _saveListInterno(key, list){
  if(folderModeActive()){
    try{
      await _folderWriteJSON(key, list);
      _listCacheSet(key, list);
      return true;
    }catch(e){
      delete _listCache[key]; // no dar por buena una versión que no llegó a guardarse
      window._ultimoErrorGuardado = (e && e.message) || String(e);
      toast('⚠️ ' + (e.message || 'No se pudo guardar en la carpeta compartida'), '⚠️', 7000);
      return false;
    }
  }
  const cfg = getServerConfig();
  if(!cfg || !cfg.url || !cfg.token){
    try{
      // La copia de seguridad de "lo que había antes" ya no bloquea el
      // guardado: se lee ahora (rápido, una sola lectura) pero se escribe
      // después, en segundo plano, para no doblar el tiempo de escritura
      // en cada guardado — lo importante (los datos nuevos) se escribe
      // primero y de inmediato.
      const actual = localStorage.getItem('suite_'+key);
      localStorage.setItem('suite_'+key, JSON.stringify(list));
      _listCacheSet(key, list);
      if(actual && actual.trim() && actual.trim() !== '[]'){
        setTimeout(()=>{ try{ localStorage.setItem('suite_'+key+'_bak', actual); }catch(e){} }, 0);
      }
      return true;
    }catch(e){
      delete _listCache[key];
      toast('⚠️ No se pudo guardar: el navegador se ha quedado sin espacio de almacenamiento. Con muchas fotos, conviene usar "📁☁️" (servidor o carpeta compartida) en vez de guardar solo aquí.', '⚠️', 8000);
      return false;
    }
  }
  const controller = new AbortController();
  const timeoutId = setTimeout(()=> controller.abort(), 40000);
  try{
    const res = await fetch(cfg.url + '?key=' + encodeURIComponent(key), {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'X-Auth-Token': cfg.token },
      body: JSON.stringify(list),
      signal: controller.signal
    });
    if(!res.ok){
      delete _listCache[key];
      if(res.status === 413) toast('⚠️ El servidor ha rechazado el guardado por ser demasiado grande (límite de subida del hosting). Hay que subir el límite "post_max_size" en el servidor.', '⚠️', 8000);
      else toast('⚠️ No se pudo guardar en el servidor compartido (código '+res.status+')', '⚠️', 5000);
      return false;
    }
    _listCacheSet(key, list);
    return true;
  }catch(e){
    delete _listCache[key];
    if(e.name === 'AbortError') toast('⚠️ El guardado ha tardado demasiado (más de 40s) y se ha cancelado. Con muchos productos y fotos, el envío puede ser lento — revisa tu conexión o el hosting.', '⚠️', 8000);
    else toast('⚠️ No se pudo guardar en el servidor compartido — sin conexión', '⚠️', 5000);
    return false;
  }finally{
    clearTimeout(timeoutId);
  }
}

/* Devuelve la copia de seguridad guardada de un módulo (la versión de justo
   antes del último guardado), o null si no hay ninguna. Funciona en los
   tres modos: navegador, carpeta compartida y servidor. */
async function getBackup(key){
  if(folderModeActive()){
    try{ return await _folderReadBackupJSON(key); }
    catch(e){ return null; }
  }
  const cfg = getServerConfig();
  if(cfg && cfg.url && cfg.token){
    try{
      const res = await fetch(cfg.url + '?key=' + encodeURIComponent(key) + '&backup=1', {
        headers: { 'X-Auth-Token': cfg.token }
      });
      if(!res.ok) return null;
      const data = await res.json();
      return Array.isArray(data) ? data : null;
    }catch(e){ return null; }
  }
  try{
    const raw = localStorage.getItem('suite_'+key+'_bak');
    return raw ? JSON.parse(raw) : null;
  }catch(e){ return null; }
}
/* Restaura la copia de seguridad de un módulo, sustituyendo lo que hay
   ahora mismo (previa confirmación del usuario). Como el propio guardado
   ya hace su propia copia de seguridad antes de escribir, restaurar no es
   destructivo: lo que había justo antes de restaurar queda a su vez
   guardado como backup, por si hiciera falta deshacerlo. */
async function restoreBackup(key){
  const bak = await getBackup(key);
  if(!bak){ toast('No hay ninguna copia de seguridad guardada de este módulo todavía.', '⚠️'); return; }
  const m = MODULES[key];
  const ok = await askYesNo(
    'Restaurar copia de seguridad',
    `Se sustituirán los ${(await getList(key)).length} registros actuales de "${m ? m.label : key}" por los ${bak.length} de la copia de seguridad (la versión de justo antes del último guardado). Esto no se puede deshacer directamente, aunque quedará otra copia de lo actual antes de sustituirlo. ¿Seguro?`,
    'Restaurar', 'Cancelar'
  );
  if(!ok) return;
  const saved = await saveList(key, bak);
  if(saved){
    toast(`✓ Copia de seguridad restaurada (${bak.length} registros)`);
    if(currentPage === key) renderModulePage(key);
  }
}
function uid(){
  return Date.now().toString(36) + Math.random().toString(36).slice(2,8);
}

/* Genera automáticamente el siguiente código de producto para Inventario,
   fijándose en los códigos ya existentes (los que tú ya tenías, o los que
   vinieran de un JSON importado). Detecta el prefijo + número más usado
   (p.ej. "COD-007" → sigue con "COD-008") y si no hay ningún patrón numérico
   empieza una serie propia ("PRD-0001"). */
function generateNextProductCode(list){
  const codes = (list||[]).map(x=>String(x.codigo||'').trim()).filter(Boolean);
  const parsed = codes.map(c=>{
    const m = c.match(/^(.*?)(\d+)$/);
    return m ? { prefix:m[1], num:parseInt(m[2],10), digits:m[2].length } : null;
  }).filter(Boolean);
  if(!parsed.length) return 'PRD-0001';
  const freq = {};
  parsed.forEach(p=> freq[p.prefix] = (freq[p.prefix]||0)+1);
  const bestPrefix = Object.keys(freq).sort((a,b)=>freq[b]-freq[a])[0];
  const matching = parsed.filter(p=>p.prefix===bestPrefix);
  const maxNum = Math.max(...matching.map(p=>p.num));
  const digits = matching[0].digits;
  return bestPrefix + String(maxNum+1).padStart(digits, '0');
}

/* Pregunta sí/no en la ventana secundaria y devuelve una Promise<boolean>.
   Si se cierra sin elegir (clic fuera / Escape), se resuelve como "No". */
function askYesNo(title, message, yesLabel, noLabel){
  return new Promise(resolve=>{
    let resolved = false;
    function finish(val){
      if(resolved) return;
      resolved = true;
      resolve(val);
    }
    const box = document.getElementById('modal-box-2');
    box.innerHTML = `
      <h2>${title}</h2>
      <p style="color:var(--text-dim);font-size:13.5px;">${message}</p>
      <div class="modal-actions">
        <button class="btn btn-ghost" id="ask-no">${noLabel}</button>
        <button class="btn btn-primary" id="ask-yes">${yesLabel}</button>
      </div>
    `;
    document.getElementById('modal-overlay-2').classList.add('active');
  box.scrollTop = 0; // empezar siempre arriba (tras hacerse visible), sin heredar el scroll de la ventana anterior
    pendingOverlay2Cancel = ()=> finish(false);
    document.getElementById('ask-yes').addEventListener('click', ()=>{ finish(true); closeModal('modal-overlay-2'); });
    document.getElementById('ask-no').addEventListener('click', ()=>{ finish(false); closeModal('modal-overlay-2'); });
  });
}
/* Pide un número entero al usuario, con un valor inicial ya puesto y unos
   límites razonables — usado para ajustes editables como el umbral de
   Autocompletar categoría. Devuelve null si se cancela. */
function askNumber(title, message, valorInicial, min, max){
  return new Promise(resolve=>{
    let resolved = false;
    function finish(val){ if(resolved) return; resolved = true; resolve(val); }
    const box = document.getElementById('modal-box-2');
    box.innerHTML = `
      <h2>${title}</h2>
      <p style="color:var(--text-dim);font-size:13.5px;">${message}</p>
      <input type="number" id="ask-number-input" class="form-field-input" value="${valorInicial}" min="${min}" max="${max}" step="1" style="width:100%;margin:10px 0 4px;padding:10px 12px;border-radius:8px;border:1px solid var(--border);background:var(--card-bg-2);color:var(--text);font-size:14px;">
      <div class="modal-actions">
        <button class="btn btn-ghost" id="ask-number-cancel">Cancelar</button>
        <button class="btn btn-primary" id="ask-number-ok">Guardar</button>
      </div>
    `;
    document.getElementById('modal-overlay-2').classList.add('active');
    box.scrollTop = 0;
    const input = document.getElementById('ask-number-input');
    setTimeout(()=>{ input.focus(); input.select(); }, 30);
    pendingOverlay2Cancel = ()=> finish(null);
    function confirmar(){
      let v = parseInt(input.value, 10);
      if(!Number.isFinite(v)) v = valorInicial;
      v = Math.min(max, Math.max(min, v));
      finish(v);
      closeModal('modal-overlay-2');
    }
    document.getElementById('ask-number-ok').addEventListener('click', confirmar);
    document.getElementById('ask-number-cancel').addEventListener('click', ()=>{ finish(null); closeModal('modal-overlay-2'); });
    input.addEventListener('keydown', e=>{ if(e.key==='Enter') confirmar(); });
  });
}

/* Abre el formulario completo de un módulo (p.ej. "Nuevo Artículo" en
   Inventario) en la ventana secundaria y devuelve una Promise con el
   registro creado, o null si se cancela. */
function createInNestedForm(refKey, prefill, headerNote){
  return new Promise(resolve=>{
    let done = false;
    function finish(val){
      if(done) return;
      done = true;
      resolve(val);
    }
    pendingOverlay2Cancel = ()=> finish(null);
    openForm(refKey, null, {
      overlayId: 'modal-overlay-2',
      boxId: 'modal-box-2',
      prefill,
      skipRender: true,
      headerNote,
      onSaved: (rec)=> finish(rec),
      onCancelled: ()=> finish(null)
    });
  });
}
function toast(msg, icon, duration){
  const t = document.getElementById('toast');
  // Muchos avisos incrustan nombres de producto/usuario (texto libre escrito
  // por cualquiera) dentro del mensaje — se escapa aquí, una sola vez para
  // todos los avisos de la app, en vez de tener que acordarse de escapar
  // cada mensaje suelto por separado.
  const _ic = icon||'✓';
  if(typeof msg==='string' && msg.indexOf(_ic)===0) msg = msg.slice(_ic.length).trim();
  t.innerHTML = _ic + ' ' + esc(msg);
  t.classList.add('show');
  clearTimeout(window._toastTimer);
  window._toastTimer = setTimeout(()=>t.classList.remove('show'), duration||2200);
}
function esc(s){
  if(s===undefined||s===null) return '';
  return String(s).replace(/[&<>"']/g, c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
}
/* Asigna un color estable a cada categoría (siempre el mismo color para el
   mismo nombre) a partir de una paleta fija, para poder distinguirlas de un
   vistazo en la tabla sin tener que configurar colores a mano. */
const CAT_TAG_PALETTE = ['#4F46E5','#B45309','#047857','#BE123C','#6D28D9','#0E7490','#BE185D','#4D7C0F','#C2410C','#0369A1'];
function catTagColor(name){
  let h = 0;
  const s = String(name);
  for(let i=0;i<s.length;i++){ h = (h*31 + s.charCodeAt(i)) >>> 0; }
  return CAT_TAG_PALETTE[h % CAT_TAG_PALETTE.length];
}
function catTagStyle(name){
  const c = catTagColor(name);
  return `background:${c}22;color:${c};`;
}
/* Fecha de HOY en formato YYYY-MM-DD según la zona horaria LOCAL del
   navegador — a diferencia de `new Date().toISOString()`, que da la fecha
   en UTC. En España eso hace que, durante la madrugada (de medianoche a la
   1 o 2 de la mañana según la época del año), "hoy" saliera calculado como
   AYER: una cita de hoy podía no contarse como "de hoy", o un formulario
   nuevo se rellenaba solo con la fecha de ayer. Se usa en cualquier sitio
   que necesite "la fecha de hoy" para comparar contra los campos de fecha
   de la app (que también son fechas locales, tal cual las pone el usuario
   en un campo de tipo fecha). */
function fechaLocalISO(d){
  d = d || new Date();
  const offsetMs = d.getTimezoneOffset() * 60000;
  return new Date(d.getTime() - offsetMs).toISOString().slice(0,10);
}
function fmtDate(s){
  if(!s) return '';
  const d = new Date(s+'T00:00:00');
  if(isNaN(d)) return s;
  return d.toLocaleDateString('es-ES',{day:'2-digit',month:'2-digit',year:'numeric'});
}
/* Colorea una fecha de ITV/seguro (u otra parecida) según lo cerca que
   esté de caducar: rojo si ya pasó, ámbar si queda menos de 30 días,
   normal si todavía queda tiempo de sobra. */
function _renderFechaVehiculo(s){
  if(!s) return '<span style="color:var(--text-faint)">—</span>';
  const d = new Date(s+'T00:00:00');
  if(isNaN(d)) return esc(s);
  const hoy = new Date(); hoy.setHours(0,0,0,0);
  const diasRestantes = Math.round((d - hoy) / 86400000);
  let color = 'var(--text-dim)', icono = '';
  if(diasRestantes < 0){ color = '#E11D48'; icono = '⚠️ '; }
  else if(diasRestantes <= 30){ color = '#D97706'; icono = '⏳ '; }
  return `<span style="color:${color};">${icono}${fmtDate(s)}</span>`;
}
function refLabelLookup(list, id, labelField){
  if(!id) return '<span style="color:var(--text-faint)">—</span>';
  const item = (list||[]).find(x=>x.id===id);
  return item ? esc(item[labelField]) : '<span style="color:var(--text-faint)">—</span>';
}
function refImageLookup(list, id){
  if(!id) return '';
  const item = (list||[]).find(x=>x.id===id);
  return item ? (item.imagen || '') : '';
}
function renderThumb(v){
  if(!v) return '<div class="thumb-ph">🖼️</div>';
  return `<img class="thumb-img" src="${esc(v)}" alt="" onerror="this.parentElement.innerHTML='<div class=&quot;thumb-ph&quot;>⚠️</div>'">`;
}
/* Rellena directamente un campo tipo imagen del formulario (usado para
   autorrellenar la foto de un producto elegido en un buscador). */
function setImageFieldValue(box, fkey, url){
  const hidden = box.querySelector(`.form-field input[type="hidden"][data-field="${fkey}"]`);
  const preview = box.querySelector(`#preview-${fkey}`);
  if(!hidden || !preview) return;
  hidden.value = url || '';
  preview.innerHTML = url ? `<img src="${url}">` : '<span class="img-ph-icon">🖼️</span>';
}
/* Texto informativo con los datos del producto de Inventario que no tienen
   un campo propio en este formulario (código, categoría, proveedor, precio,
   ubicación habitual), para que se vean aunque no se puedan "traer" a un
   campo editable. */
function buildProductInfoText(prod){
  if(!prod) return '';
  const parts = [`Stock actual: ${Number(prod.stock)||0}`];
  if(prod.codigo) parts.push(`Código: ${prod.codigo}`);
  if(prod.categoria) parts.push(`Categoría: ${prod.categoria}`);
  if(prod.proveedor) parts.push(`Proveedor: ${prod.proveedor}`);
  if(prod.precio) parts.push(`Precio: € ${Number(prod.precio).toFixed(2)}`);
  if(prod.ubicacion) parts.push(`Ubicación habitual: ${prod.ubicacion}`);
  return parts.map(p=>esc(p)).join(' &nbsp;·&nbsp; ');
}
/* Cuánto queda pendiente de devolver de un producto en Almacén Salida:
   suma lo que salió (Salida/Prestado, no revertido) y le resta lo que ya
   se ha devuelto en registros anteriores (Devuelto completo o la parte
   "Devuelve" de un Devuelto parcial). */
async function computePendingReturn(productoId, excludeId){
  if(!productoId) return 0;
  const list = await getList('almacen');
  let pending = 0;
  list.forEach(r=>{
    if(r.id === excludeId) return;
    if(r.reverted) return;
    if(r.productoId !== productoId) return;
    const tipo = r.tipo || 'Salida';
    if(tipo === 'Devuelto'){
      pending -= (r.devolucionTipo === 'Parcial') ? (Number(r.cantidadDevuelve)||0) : (Number(r.cantidad)||0);
    } else {
      pending += Number(r.cantidad)||0;
    }
  });
  return Math.max(0, pending);
}
/* Rellena "Cantidad total a gestionar" con lo pendiente de devolver de ese
   producto, solo si el campo está vacío o en 0 (no pisa lo que ya hayas
   escrito tú), y dispara el recálculo de los campos que dependen de él. */
async function fillPendingReturnQty(box, productoId, excludeId){
  const cantidadEl = box.querySelector('[data-field="cantidad"]');
  if(!cantidadEl) return;
  if(Number(cantidadEl.value) > 0) return; // el usuario ya puso algo, no lo tocamos
  const pending = await computePendingReturn(productoId, excludeId);
  if(pending > 0){
    cantidadEl.value = pending;
    cantidadEl.dispatchEvent(new Event('input', {bubbles:true}));
    toast(`Cantidad total rellenada con lo pendiente de devolver: ${pending}`, '↩️');
  }
}
/* Redimensiona y comprime una imagen local antes de guardarla como dataURL,
   para no llenar el almacenamiento del navegador. */
function resizeImageFile(file, maxWidth, quality){
  return new Promise((resolve, reject)=>{
    const reader = new FileReader();
    reader.onload = e=>{
      const img = new Image();
      img.onload = ()=>{
        let w = img.width, h = img.height;
        if(w > maxWidth){ h = Math.round(h * maxWidth / w); w = maxWidth; }
        const canvas = document.createElement('canvas');
        canvas.width = w; canvas.height = h;
        canvas.getContext('2d').drawImage(img, 0, 0, w, h);
        try{ resolve(canvas.toDataURL('image/jpeg', quality)); }
        catch(err){ reject(err); }
      };
      img.onerror = reject;
      img.src = e.target.result;
    };
    reader.onerror = reject;
    reader.readAsDataURL(file);
  });
}

