/* 06-almacen3d.js — Integración del visor Almacén 3D (carga almacen3d-source.b64 y lo inyecta en un iframe)
   (parte de la suite; se carga en orden junto al resto de js/*.js) */
/* ============================================================
   ALMACÉN 3D — integrado como página embebida (mismo archivo)
   ============================================================ */
let _almacen3dUrl = null;
// Término de búsqueda pendiente para cuando se abre el Almacén 3D desde
// otro sitio (p.ej. desde Ciclo de Vida) — se consume una sola vez y se
// limpia, para no dejarlo puesto la próxima vez que se entre normalmente.
let _almacen3dBusquedaPendiente = null;
/* Construye (o reconstruye) el iframe del Almacén 3D, inyectando dentro del
   propio HTML del visor una copia fresca del Inventario actual. No confiamos
   en que el iframe (origen blob:) pueda leer el localStorage del documento
   padre —en archivos abiertos localmente el navegador a veces no comparte
   ese almacenamiento— así que se lo pasamos directamente como datos ya
   incluidos en el documento que va a cargar. */
async function renderAlmacen3DPage(){
  const c = document.getElementById('content');
  const busquedaPendiente = _almacen3dBusquedaPendiente;
  _almacen3dBusquedaPendiente = null;
  try{
    // El HTML del visor 3D ya no va incrustado en index.html: vive en su propio
    // archivo (texto plano, sin pasar por base64) y se descarga solo la primera
    // vez que el usuario entra en esta sección, así el resto de la app carga
    // mucho más rápido.
    // "?v=" al final fuerza a que el navegador pida SIEMPRE la versión más
    // reciente de este archivo — es grande (~1MB) y sin esto el navegador
    // podía quedarse sirviendo una copia en caché antigua durante días,
    // incluso después de un Ctrl+F5, cada vez que se actualizaba.
    const htmlRes = await fetch('almacen3d-source.html?v=' + Date.now());
    if(!htmlRes.ok) throw new Error('HTTP ' + htmlRes.status + ' al pedir almacen3d-source.html');
    let html = await htmlRes.text();
    // Cada lista se pide por separado: si una falla (p.ej. un archivo de la
    // carpeta compartida tarda o no se puede leer) el visor se abre igual
    // con las demás, en vez de dejar toda la pantalla en error.
    const _pedir = async (k)=>{ try{ return (await getList(k)) || []; }catch(e){ console.warn('3D: no se pudo leer '+k, e); return []; } };
    const invADTI = await _pedir('inventario');
    const invISP = await _pedir('inventario_isp');
    const invANX = await _pedir('inventario_anxanet');
    const invEXT = await _pedir('inventario_ext');
    const invEXTB = await _pedir('inventario_ext_base');
    // El visor no necesita las fotos completas de los ~3.000 productos (pesan
    // decenas de MB y hacían muy lenta o imposible la carga): solo se pasan
    // las fotos que sean enlaces cortos. Las fotos incrustadas se omiten.
    const _sinFotoPesada = (it)=> (typeof it.imagen === 'string' && it.imagen.length > 2000) ? {...it, imagen:''} : it;
    const invCombinado = [
      ...invADTI.map(it => ({..._sinFotoPesada(it), _inv: 'ADTI'})),
      ...invISP.map(it => ({..._sinFotoPesada(it), _inv: 'ISP'})),
      ...invANX.map(it => ({..._sinFotoPesada(it), _inv: 'ANXANET'})),
      ...invEXT.map(it => ({..._sinFotoPesada(it), _inv: 'EXT', _origenExt: it.origen === 'Usado de cliente' ? 'USADO' : (it.origen === 'Retirado de cliente' ? 'RETIRADO' : 'NUEVO'), proveedor: it.cliente || '', notas: it.origen || ''})),
      ...invEXTB.map(it => ({..._sinFotoPesada(it), _inv: 'EXT', _origenExt: 'NUEVO', proveedor: it.proveedor || '', notas: 'Stock base'}))
    ];
    let injected = '<script>window.__INJECTED_INVENTARIO__ = ' + JSON.stringify(invCombinado) + ';<\/script>';
    // Aviso a la app principal cuando el propio visor no reconoce la
    // ubicación de un producto — esto se engancha SIEMPRE (no solo cuando
    // se entra desde el botón 🧊 con la búsqueda automática), para que
    // también avise si se busca y se localiza a mano dentro del propio
    // visor 3D. Se añade un enlazador extra sobre el botón "🎯 Localizar
    // en 3D" propio del visor, sin tocar lo que ya hace ese botón.
    injected += '<script>window.addEventListener("load", function(){ try{ '
      + 'var btnLoc = document.getElementById("btnLoc"); '
      + 'if(btnLoc){ '
      + '  btnLoc.addEventListener("click", function(){ '
      + '    setTimeout(function(){ '
      + '      try{ '
      + '        var badge = document.getElementById("badge3d"); '
      + '        var fallo = badge && badge.textContent.indexOf("sin mapa 3D") !== -1; '
      + '        var ubicSel = (typeof selProd !== "undefined" && selProd) ? selProd.ubicacion : ""; '
      + '        window.parent.postMessage({ source:"almacen3d-locate-result", ok: !fallo, ubicacion: ubicSel || "" }, "*"); '
      + '      }catch(e){} '
      + '    }, 150); '
      + '  }); '
      + '} '
      + '}catch(e){} }); <\/script>';
    // Si se pidió abrir el Almacén 3D ya buscando algo (p.ej. desde el menú
    // de acciones de un producto en Ciclo de Vida), se rellena el propio
    // buscador del visor ("searchInput") en cuanto termine de cargar y, si
    // se conoce el código exacto del producto, se selecciona directamente
    // de la lista filtrada y se pulsa su botón "🎯 Localizar en 3D" — así
    // no hace falta ni escribir ni hacer clic, aparece ya localizado.
    if(busquedaPendiente && (busquedaPendiente.texto || busquedaPendiente.codigo)){
      injected += '<script>window.addEventListener("load", function(){ try{ '
        + 'var input = document.getElementById("searchInput"); '
        + 'var codigoBuscado = ' + JSON.stringify(busquedaPendiente.codigo || '') + '; '
        + 'if(input && typeof openSidebar === "function"){ '
        + 'input.value = ' + JSON.stringify(busquedaPendiente.texto || busquedaPendiente.codigo || '') + '; '
        + 'if(typeof busqueda !== "undefined") busqueda = input.value; '
        + 'if(typeof renderList === "function") renderList(); '
        + 'openSidebar(); '
        + 'if(codigoBuscado){ '
        + '  setTimeout(function(){ '
        + '    var items = document.querySelectorAll(".pi"); '
        + '    var objetivo = null; '
        + '    for(var i=0;i<items.length;i++){ if(items[i].getAttribute("data-c")===codigoBuscado){ objetivo = items[i]; break; } } '
        + '    if(objetivo){ '
        + '      objetivo.click(); '
        + '      var btnLoc2 = document.getElementById("btnLoc"); '
        + '      if(btnLoc2) btnLoc2.click(); '
        + '    } '
        + '  }, 60); '
        + '} '
        + '} }catch(e){} }); <\/script>';
    }
    if(html.includes('</head>')) html = html.replace('</head>', () => injected + '</head>');
    else html = injected + html;
    const blob = new Blob([html], {type:'text/html;charset=utf-8'});
    if(_almacen3dUrl) URL.revokeObjectURL(_almacen3dUrl);
    _almacen3dUrl = URL.createObjectURL(blob);
  }catch(err){
    console.error('Error cargando Almacén 3D:', err);
    c.innerHTML = '<div class="empty-note">No se pudo cargar el Localizador Producto Almacén 3D.<br><small style="opacity:.7">' + esc(err && err.message ? err.message : String(err)) + '</small></div>';
    return;
  }
  c.innerHTML = `<iframe id="almacen3d-frame" src="${_almacen3dUrl}" style="width:100%;height:100%;border:none;display:block;background:#1a1a2e;"></iframe>`;
}
/* Recibe los cambios que el visor 3D haga sobre productos (editar/crear/
   borrar) y los aplica también al Inventario del módulo principal, por si
   el iframe no pudo escribir directamente en el localStorage compartido. */
window.addEventListener('message', async function(e){
  const msg = e.data;
  if(!msg || !msg.source) return;
  if(msg.source === 'almacen3d-locate-result'){
    if(!msg.ok) toast('⚠️ La ubicación "' + (msg.ubicacion || '—') + '" no coincide con ninguna zona reconocida del Almacén 3D — el producto se ha marcado en el centro de la sala. Revisa cómo está escrita esa ubicación en la ficha.', '⚠️', 8000);
    return;
  }
  if(msg.source === 'almacen3d-open-image-search'){
    // El visor 3D corre dentro de un iframe con origen "opaco" (blob:),
    // así que no puede hacer estas búsquedas por sí mismo — lo hacemos
    // aquí (la ventana principal, con origen normal) y le reenviamos la
    // foto elegida al iframe cuando el usuario la selecciona.
    imageFieldSetters['__almacen3d__'] = function(url){
      const frame = document.getElementById('almacen3d-frame');
      if(frame && frame.contentWindow){
        frame.contentWindow.postMessage({ type:'suite-image-pick-3d', url: url }, '*');
      }
    };
    openImageSearchWindow('__almacen3d__', msg.query || '');
    return;
  }
  if(msg.source !== 'almacen3d-sync') return;
  try{
    let list = await getList('inventario');
    if(msg.action === 'upsert'){
      const idx = list.findIndex(it=>it.codigo === msg.codigo);
      if(idx === -1){
        list.push(Object.assign({ id:'inv_'+msg.codigo, codigo:msg.codigo, nombre:'', imagen:'', categoria:'', stock:0, precio:0, proveedor:'', ubicacion:'', distancia:'', notas:'' }, msg.patch));
      } else {
        Object.assign(list[idx], msg.patch);
      }
      await saveList('inventario', list);
    } else if(msg.action === 'delete'){
      const idx = list.findIndex(it=>it.codigo === msg.codigo);
      if(idx !== -1){ list.splice(idx,1); await saveList('inventario', list); }
    }
    if(currentPage === 'inventario') renderModulePage('inventario');
  }catch(err){ console.warn('sync desde Almacén 3D fallido', err); }
});

