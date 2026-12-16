/* ============================================================
   MODO RED (tablet / móvil en la misma WiFi)
   Cuando la app se abre desde la dirección del PC (http://192.168.x.x:8000)
   y no desde "localhost", los datos se leen y se guardan EN EL PC a través
   del servidor (servidor.ps1, ruta /__fs/), protegidos con un PIN.
   Para el resto de la app esto es "una carpeta compartida" más: aquí se
   imita la parte de FileSystemDirectoryHandle que usa 03-storage.js.
   ============================================================ */
function redModeActive(){
  const h = location.hostname;
  if(location.protocol !== 'http:' && location.protocol !== 'https:') return false;
  if(h === 'localhost' || h === '127.0.0.1' || h === '[::1]' || h === '') return false;
  // Solo es "modo red" si se abre desde una dirección del PC dentro de la red local:
  // IP privada (192.168.x.x, 10.x.x.x, 172.16-31.x.x), nombre de equipo sin puntos o .local/.lan.
  // Cualquier otra web (p. ej. GitHub Pages) funciona como app independiente, con sus datos en el propio navegador.
  if(/^(10\.|192\.168\.|169\.254\.|172\.(1[6-9]|2\d|3[01])\.)/.test(h)) return true;
  if(h.indexOf('.') === -1) return true;
  return /\.(local|lan|home|internal)$/i.test(h);
}
function _redPin(){ try{ return localStorage.getItem('suite_red_pin') || ''; }catch(e){ return ''; } }
function _redPedirPin(motivo){
  if(window._redPinPromesa) return window._redPinPromesa;
  window._redPinPromesa = new Promise(resolve=>{
    const ov = document.createElement('div');
    ov.style.cssText = 'position:fixed;inset:0;z-index:99999;background:rgba(15,23,42,.6);display:flex;align-items:center;justify-content:center;padding:16px';
    ov.innerHTML = '<div style="background:#fff;border-radius:14px;padding:22px;max-width:340px;width:100%;font-family:system-ui,sans-serif;box-shadow:0 20px 50px rgba(0,0,0,.35)">'
      + '<div style="font-weight:700;font-size:17px;margin-bottom:6px">🔒 PIN de acceso al PC</div>'
      + '<div style="font-size:13px;color:#475569;margin-bottom:12px">' + (motivo || 'Escribe el PIN de 6 cifras que aparece en el PC (archivo pin_red.txt o "Acceso desde tablet").') + '</div>'
      + '<input id="red-pin-in" type="tel" inputmode="numeric" maxlength="12" autocomplete="off" style="width:100%;box-sizing:border-box;font-size:22px;letter-spacing:4px;text-align:center;padding:10px;border:1px solid #cbd5e1;border-radius:10px">'
      + '<button id="red-pin-ok" style="margin-top:12px;width:100%;padding:12px;border:0;border-radius:10px;background:#4f46e5;color:#fff;font-size:16px;font-weight:600">Entrar</button></div>';
    document.body.appendChild(ov);
    const inp = ov.querySelector('#red-pin-in'); inp.focus();
    const ok = ()=>{ const v = inp.value.trim(); if(!v) return; localStorage.setItem('suite_red_pin', v); ov.remove(); window._redPinPromesa = null; resolve(v); };
    ov.querySelector('#red-pin-ok').onclick = ok;
    inp.addEventListener('keydown', e=>{ if(e.key==='Enter') ok(); });
  });
  return window._redPinPromesa;
}
async function _redFetch(ruta, opts){
  opts = opts || {};
  for(let intento=0; intento<4; intento++){
    let pin = _redPin();
    if(!pin) pin = await _redPedirPin();
    const res = await fetch('/__fs' + ruta, Object.assign({}, opts, {
      cache:'no-store', headers: Object.assign({}, opts.headers||{}, { 'X-Auth-Token': pin })
    }));
    if(res.status === 401){ localStorage.removeItem('suite_red_pin'); await _redPedirPin('PIN incorrecto. Inténtalo de nuevo.'); continue; }
    return res;
  }
  throw new Error('PIN incorrecto.');
}
function _redRuta(partes){ return '/' + partes.map(encodeURIComponent).join('/'); }
function _redNoEncontrado(n){ const e = new Error('No existe: ' + n); e.name = 'NotFoundError'; return e; }
class RedFile {
  constructor(partes){ this.kind = 'file'; this.parts = partes; this.name = partes[partes.length-1]; }
  async getFile(){
    const res = await _redFetch(_redRuta(this.parts));
    if(res.status === 404) throw _redNoEncontrado(this.name);
    if(!res.ok) throw new Error('El PC respondió con error ' + res.status);
    const mt = parseInt(res.headers.get('X-Mtime') || '0', 10) || 0;
    const blob = await res.blob();
    return new File([blob], this.name, { lastModified: mt });
  }
  async createWritable(){
    const self = this; const trozos = [];
    return {
      write: async d=>{ trozos.push(d && d.data !== undefined ? d.data : d); },
      close: async ()=>{
        const res = await _redFetch(_redRuta(self.parts), { method:'PUT', body: new Blob(trozos) });
        if(!res.ok) throw new Error('No se pudo guardar en el PC (error ' + res.status + ')');
      }
    };
  }
}
class RedDir {
  constructor(partes){ this.kind = 'directory'; this.parts = partes || []; this.name = this.parts[this.parts.length-1] || ''; }
  async getFileHandle(nombre, o){
    const fh = new RedFile(this.parts.concat([nombre]));
    if(!(o && o.create)){
      const res = await _redFetch(_redRuta(fh.parts), { method:'HEAD' });
      if(res.status === 404) throw _redNoEncontrado(nombre);
    }
    return fh;
  }
  async getDirectoryHandle(nombre, o){
    const d = new RedDir(this.parts.concat([nombre]));
    if(!(o && o.create)){
      const res = await _redFetch(_redRuta(d.parts) + '?list=1');
      const lista = res.ok ? await res.json() : [];
      if(!lista.length) throw _redNoEncontrado(nombre);
    }
    return d;
  }
  async removeEntry(nombre){
    const res = await _redFetch(_redRuta(this.parts.concat([nombre])), { method:'DELETE' });
    if(!res.ok) throw new Error('No se pudo borrar (error ' + res.status + ')');
  }
  async *entries(){
    const res = await _redFetch((this.parts.length ? _redRuta(this.parts) : '') + '/?list=1');
    const lista = res.ok ? await res.json() : [];
    for(const it of lista){
      yield [it.n, it.k === 'directory' ? new RedDir(this.parts.concat([it.n])) : new RedFile(this.parts.concat([it.n]))];
    }
  }
  async queryPermission(){ return 'granted'; }
  async requestPermission(){ return 'granted'; }
}
let _redRaiz = null;
async function _redDir(){
  if(!_redRaiz){
    _redRaiz = new RedDir([]);
    // Comprueba conexión y PIN una vez, con un mensaje claro si falla.
    try{ const r = await _redFetch('/?list=1'); if(!r.ok) throw new Error('error ' + r.status); }
    catch(e){ _redRaiz = null; throw new Error('No se puede conectar con el PC (' + e.message + '). Comprueba que estás en la misma WiFi y que el PC tiene la app abierta.'); }
  }
  return _redRaiz;
}
