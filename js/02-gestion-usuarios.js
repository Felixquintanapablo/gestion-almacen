/* 02-gestion-usuarios.js — Gestión de usuarios (añadir / eliminar cuentas de acceso)
   (parte de la suite; se carga en orden junto al resto de js/*.js) */
/* ============================================================
   GESTIÓN DE USUARIOS (añadir / eliminar cuentas de acceso)
   ============================================================ */
async function openUsersManager(){
  const users = await getUsers();
  const rows = users.map(u=>`
    <div class="user-row" data-uid="${u.id}">
      <div class="user-row-avatar">${esc(u.username.charAt(0).toUpperCase())}</div>
      <div class="user-row-info">
        <div class="user-row-name">${esc(u.username)}${u.username===currentUser?' <span class="badge badge-blue" style="margin-left:6px;">Tú</span>':''}</div>
        <div class="user-row-date">Creado: ${fmtDate((u.createdAt||'').slice(0,10))}</div>
      </div>
      ${users.length>1 ? `<button class="icon-btn danger" data-deluser="${u.id}" title="Eliminar usuario">🗑️</button>` : ''}
    </div>`).join('');

  const box = document.getElementById('modal-box');
  box.innerHTML = `
    <button type="button" class="modal-x-close" id="users-x-close" title="Cerrar" aria-label="Cerrar">✕</button>
    <h2>⚙️ Gestionar usuarios</h2>
    <div class="user-list">${rows || '<div class="empty-note">No hay usuarios.</div>'}</div>
    <button class="btn btn-ghost btn-block" id="show-add-user" style="margin-top:14px;">➕ Añadir usuario</button>
    <div id="add-user-area"></div>
    <div class="modal-actions"><button class="btn btn-ghost" id="users-close">Cerrar</button></div>
  `;
  document.getElementById('modal-overlay').classList.add('active');
  box.scrollTop = 0; // empezar siempre arriba (tras hacerse visible), sin heredar el scroll de la ventana anterior
  document.getElementById('users-close').addEventListener('click', ()=> closeModal());
  document.getElementById('users-x-close').addEventListener('click', ()=> closeModal());
  box.querySelectorAll('[data-deluser]').forEach(b=>{
    b.addEventListener('click', async ()=>{
      const list = (await getUsers()).filter(u=>u.id!==b.dataset.deluser);
      if(!list.length) return;
      await saveUsers(list);
      toast('Usuario eliminado');
      openUsersManager();
    });
  });
  document.getElementById('show-add-user').addEventListener('click', ()=>{
    document.getElementById('add-user-area').innerHTML = `
      <div class="field" style="margin-top:12px;"><label>Usuario nuevo</label><input id="nu-user" type="text" autocomplete="off"></div>
      <div class="field"><label>Contraseña</label><div class="pw-wrap"><input id="nu-pass" type="password" autocomplete="new-password"><button type="button" class="pw-toggle" data-pwtoggle="nu-pass" tabindex="-1">👁️</button></div></div>
      <div class="field"><label>Repite la contraseña</label><div class="pw-wrap"><input id="nu-pass2" type="password" autocomplete="new-password"><button type="button" class="pw-toggle" data-pwtoggle="nu-pass2" tabindex="-1">👁️</button></div></div>
      <div class="login-error" id="nu-error"></div>
      <div style="display:flex;gap:8px;">
        <button class="btn btn-ghost" id="nu-cancel" style="flex:1;">Cancelar</button>
        <button class="btn btn-primary" id="nu-save" style="flex:1;">Crear usuario</button>
      </div>
    `;
    wirePasswordToggles(document.getElementById('add-user-area'));
    document.getElementById('nu-cancel').addEventListener('click', ()=>{
      document.getElementById('add-user-area').innerHTML = '';
    });
    document.getElementById('nu-save').addEventListener('click', async ()=>{
      const u = document.getElementById('nu-user').value.trim();
      const p = document.getElementById('nu-pass').value;
      const p2 = document.getElementById('nu-pass2').value;
      const err = document.getElementById('nu-error');
      err.style.display = 'none';
      const list = await getUsers();
      if(!u){ err.textContent='Escribe un nombre de usuario.'; err.style.display='block'; return; }
      if(list.some(x=>x.username.toLowerCase()===u.toLowerCase())){ err.textContent='Ese usuario ya existe.'; err.style.display='block'; return; }
      if(p.length < 6){ err.textContent='La contraseña debe tener al menos 6 caracteres.'; err.style.display='block'; return; }
      if(p !== p2){ err.textContent='Las contraseñas no coinciden.'; err.style.display='block'; return; }
      const salt = uid();
      const passwordHash = await hashPassword(p, salt);
      list.push({ id: uid(), username:u, salt, passwordHash, createdAt: new Date().toISOString() });
      await saveUsers(list);
      toast(`Usuario "${u}" creado`);
      openUsersManager();
    });
  });
}

/* Ventana para configurar (o cambiar) el servidor compartido: dirección de
   api.php y la clave de acceso. Sin esto, la app funciona igual que antes
   (solo en este navegador). */
function openServerConfigModal(){
  const box = document.getElementById('modal-box-2');
  const cfg = getServerConfig() || {url:'', token:''};
  const modoActual = folderModeActive() ? 'folder' : 'server';
  box.innerHTML = `
    <button class="modal-x-close" id="srvcfg-close">✕</button>
    <h2>📁☁️ Datos compartidos</h2>
    <p style="color:var(--text-dim);font-size:13px;margin:-8px 0 16px;">
      Elige cómo quieres compartir los datos (imágenes incluidas) entre todos los que usen esta app.
      Si no configuras nada, la app sigue funcionando solo en este navegador, como al principio.
    </p>
    <div class="mode-tabs" style="display:flex;gap:8px;margin-bottom:16px;">
      <button class="btn ${modoActual==='folder'?'btn-primary':'btn-ghost'}" id="srvcfg-tab-folder" style="flex:1;">📁 Carpeta compartida</button>
      <button class="btn ${modoActual==='server'?'btn-primary':'btn-ghost'}" id="srvcfg-tab-server" style="flex:1;">☁️ Servidor web (PHP)</button>
    </div>

    <div id="srvcfg-panel-folder" style="${modoActual==='folder'?'':'display:none;'}">
      <p style="color:var(--text-dim);font-size:13px;margin:0 0 12px;">
        Para cuando tienes una carpeta compartida en red (por ejemplo, una unidad <b>Z:</b>) pero
        <b>no</b> un servidor web de verdad. Solo funciona en <b>Chrome o Edge</b> (no en Firefox/Safari).
      </p>
      <div id="srvcfg-folder-status" style="font-size:13px;margin-bottom:12px;color:${window._folderPermissionLost?'#D97706':(folderModeActive()?'#059669':'var(--text-dim)')};">
        ${window._folderPermissionLost
          ? '⚠️ El navegador pide volver a autorizar el acceso — pulsa "Reconectar".'
          : (folderModeActive() ? '✅ Carpeta conectada.' : (folderModeSupported() ? 'Sin conectar todavía.' : '❌ Tu navegador no permite esta función — usa Chrome o Edge.'))}
      </div>
      <div class="modal-actions">
        ${window._folderPermissionLost ? '<button class="btn btn-primary" id="srvcfg-folder-reconnect">🔄 Reconectar</button>' : ''}
        <button class="btn ${window._folderPermissionLost?'btn-ghost':'btn-primary'}" id="srvcfg-folder-connect" ${folderModeSupported()?'':'disabled'}>📁 Elegir carpeta compartida…</button>
        ${folderModeActive() ? '<button class="btn btn-ghost" id="srvcfg-folder-disconnect">Desconectar</button>' : ''}
      </div>
    </div>

    <div id="srvcfg-panel-server" style="${modoActual==='server'?'':'display:none;'}">
      <p style="color:var(--text-dim);font-size:13px;margin:0 0 12px;">
        Si has subido el archivo <b>api.php</b> a un servidor web de verdad (hosting con PHP), pon aquí su dirección.
      </p>
      <div class="form-field full">
        <label>Dirección de api.php</label>
        <input type="text" id="srvcfg-url" placeholder="https://tudominio.com/almacen/api.php" value="${esc(cfg.url)}">
      </div>
      <div class="form-field full">
        <label>Clave de acceso (la que pusiste en $TOKEN dentro de api.php)</label>
        <input type="text" id="srvcfg-token" placeholder="La misma clave que hay en el archivo del servidor" value="${esc(cfg.token)}">
      </div>
      <div id="srvcfg-status" style="font-size:12.5px;color:var(--text-dim);margin:-4px 0 4px;"></div>
      <div class="modal-actions">
        <button class="btn btn-ghost" id="srvcfg-test">🔎 Probar conexión</button>
        <button class="btn btn-ghost" id="srvcfg-clear">Quitar servidor</button>
        <button class="btn btn-primary" id="srvcfg-save">Guardar</button>
      </div>
    </div>
  `;
  document.getElementById('modal-overlay-2').classList.add('active');
  box.scrollTop = 0;
  document.getElementById('srvcfg-close').addEventListener('click', ()=> closeModal('modal-overlay-2'));

  document.getElementById('srvcfg-tab-folder').addEventListener('click', ()=>{
    document.getElementById('srvcfg-panel-folder').style.display = '';
    document.getElementById('srvcfg-panel-server').style.display = 'none';
    document.getElementById('srvcfg-tab-folder').className = 'btn btn-primary';
    document.getElementById('srvcfg-tab-server').className = 'btn btn-ghost';
  });
  document.getElementById('srvcfg-tab-server').addEventListener('click', ()=>{
    document.getElementById('srvcfg-panel-server').style.display = '';
    document.getElementById('srvcfg-panel-folder').style.display = 'none';
    document.getElementById('srvcfg-tab-server').className = 'btn btn-primary';
    document.getElementById('srvcfg-tab-folder').className = 'btn btn-ghost';
  });

  const connectBtn = document.getElementById('srvcfg-folder-connect');
  if(connectBtn) connectBtn.addEventListener('click', async ()=>{
    const statusEl = document.getElementById('srvcfg-folder-status');
    try{
      // Si había un servidor PHP configurado, se desactiva al pasar a modo carpeta.
      localStorage.removeItem('suite_server_config');
      statusEl.textContent = 'Elige la carpeta…';
      statusEl.style.color = 'var(--text-dim)';
      await connectSharedFolder();
      statusEl.textContent = '✅ Carpeta conectada (copiando tus datos ya guardados) — recargando…';
      statusEl.style.color = '#059669';
      window._warnedNoServer = false;
      setTimeout(()=> location.reload(), 500);
    }catch(e){
      statusEl.textContent = '❌ ' + (e.message || 'No se pudo conectar la carpeta.');
      statusEl.style.color = '#E5484D';
    }
  });
  const reconnectBtn = document.getElementById('srvcfg-folder-reconnect');
  if(reconnectBtn) reconnectBtn.addEventListener('click', async ()=>{
    const statusEl = document.getElementById('srvcfg-folder-status');
    try{
      await reconnectSharedFolder();
      statusEl.textContent = '✅ Reconectado — recargando…';
      statusEl.style.color = '#059669';
      setTimeout(()=> location.reload(), 400);
    }catch(e){
      statusEl.textContent = '❌ ' + (e.message || 'No se pudo reconectar.');
      statusEl.style.color = '#E5484D';
    }
  });
  const disconnectBtn = document.getElementById('srvcfg-folder-disconnect');
  if(disconnectBtn) disconnectBtn.addEventListener('click', async ()=>{
    const ok = await askYesNo('Desconectar carpeta', 'La app volverá a guardar los datos solo en este navegador. ¿Seguro?', 'Desconectar', 'Cancelar');
    if(!ok) return;
    await disconnectSharedFolder();
    toast('Carpeta desconectada — usando solo este navegador');
    closeModal('modal-overlay-2');
    location.reload();
  });

  async function probarConexion(){
    const url = document.getElementById('srvcfg-url').value.trim();
    const token = document.getElementById('srvcfg-token').value.trim();
    const statusEl = document.getElementById('srvcfg-status');
    if(!url || !token){ statusEl.textContent = 'Rellena los dos campos antes de probar.'; statusEl.style.color = '#D97706'; return; }
    statusEl.textContent = 'Probando…';
    statusEl.style.color = 'var(--text-dim)';
    try{
      const res = await fetch(url + '?key=__ping__', { headers: { 'X-Auth-Token': token } });
      if(res.status === 401){ statusEl.textContent = '❌ Conecta, pero la clave no coincide con la de api.php.'; statusEl.style.color = '#E5484D'; return; }
      if(!res.ok){ statusEl.textContent = '❌ El servidor respondió con un error (código '+res.status+').'; statusEl.style.color = '#E5484D'; return; }
      await res.json();
      statusEl.textContent = '✅ Conexión correcta.';
      statusEl.style.color = '#059669';
    }catch(e){
      statusEl.textContent = '❌ No se pudo conectar (revisa la dirección, o CORS/HTTPS del servidor).';
      statusEl.style.color = '#E5484D';
    }
  }
  const testBtn = document.getElementById('srvcfg-test');
  if(testBtn) testBtn.addEventListener('click', probarConexion);

  const clearBtn = document.getElementById('srvcfg-clear');
  if(clearBtn) clearBtn.addEventListener('click', async ()=>{
    const ok = await askYesNo('Quitar servidor', 'La app volverá a guardar los datos solo en este navegador, como al principio. ¿Seguro?', 'Quitar', 'Cancelar');
    if(!ok) return;
    localStorage.removeItem('suite_server_config');
    toast('Servidor quitado — usando solo este navegador');
    closeModal('modal-overlay-2');
    location.reload();
  });

  const saveBtn = document.getElementById('srvcfg-save');
  if(saveBtn) saveBtn.addEventListener('click', async ()=>{
    const url = document.getElementById('srvcfg-url').value.trim();
    const token = document.getElementById('srvcfg-token').value.trim();
    if(!url || !token){ toast('Rellena la dirección y la clave, o usa "Quitar servidor" para no usar ninguno.', '⚠️'); return; }
    // Si había una carpeta compartida conectada, se desactiva al pasar a modo servidor.
    if(folderModeActive()) await disconnectSharedFolder();
    // Copia lo que ya tenías guardado en este navegador al servidor, para
    // que no se pierda de vista al activar el modo compartido — solo si el
    // servidor está vacío en ese módulo (para no pisar datos de compañeros).
    const datosLocales = _collectAllLocalData();
    for(const [key, list] of Object.entries(datosLocales)){
      try{
        const res = await fetch(url + '?key=' + encodeURIComponent(key), { headers: { 'X-Auth-Token': token } });
        const existentes = res.ok ? await res.json() : [];
        if(!Array.isArray(existentes) || existentes.length === 0){
          await fetch(url + '?key=' + encodeURIComponent(key), {
            method: 'POST',
            headers: { 'Content-Type': 'application/json', 'X-Auth-Token': token },
            body: JSON.stringify(list)
          });
        }
      }catch(e){ /* si falla un módulo concreto, se sigue con los demás */ }
    }
    setServerConfig({url, token});
    window._warnedNoServer = false;
    toast('Servidor guardado — recargando…');
    closeModal('modal-overlay-2');
    setTimeout(()=> location.reload(), 600);
  });
}

