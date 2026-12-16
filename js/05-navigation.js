/* 05-navigation.js — Construcción de la barra de navegación lateral
   (parte de la suite; se carga en orden junto al resto de js/*.js) */
/* ============================================================
   NAVIGATION
   ============================================================ */
let currentPage = 'dashboard';

function buildNav(){
  const nav = document.getElementById('nav-container');
  let html = '<div class="nav-section">Principal</div>';
  html += navBtn('dashboard','Inicio','🏠','#7C3AED');
  SECTION_ORDER.forEach(sec=>{
    const mods = Object.entries(MODULES).filter(([k,m])=>m.section===sec);
    if(!mods.length) return;
    if(sec!=='Principal') html += `<div class="nav-section">${sec}</div>`;
    mods.forEach(([key,m])=>{ html += navBtn(key, m.label, m.icon, m.color); });
    // El Almacén 3D va justo debajo de "Módulos" (donde está Almacén Salida),
    // integrado como una página más de la app (no abre pestaña nueva).
    if(sec==='Módulos'){
      html += navBtn('almacen3d','Localizador Producto Almacén 3D','🧊','#7C3AED');
    }
  });
  html += '<div class="nav-section">Sistema</div>';
  html += navBtn('guia','Guía / Ayuda','❓','#0EA5A5');
  html += navBtn('historial','Historial de cambios','🕓','#8B5CF6');
  html += navBtn('papelera','Papelera','🗑️','#57534E');
  html += `<button class="nav-btn" id="readonly-toggle-btn" title="Activar modo solo lectura (para enseñar datos sin riesgo de tocar nada)">
    <span class="nav-icon" style="background:#6E799433;color:#475569">👁️</span>
    <span class="nav-label">Modo solo lectura</span>
  </button>`;
  html += `<button class="nav-btn" id="users-btn" title="Gestionar usuarios">
    <span class="nav-icon" style="background:#6E799433;color:#475569">⚙️</span>
    <span class="nav-label">Gestionar usuarios</span>
  </button>`;
  html += `<button class="nav-btn" id="server-config-btn" title="Datos compartidos (servidor o carpeta)">
    <span class="nav-icon" style="background:#6E799433;color:#475569">📁☁️</span>
    <span class="nav-label">Datos compartidos</span>
  </button>`;
  html += `<button class="nav-btn" id="copias-btn" title="Copias de seguridad">
    <span class="nav-icon" style="background:#0EA5A533;color:#0F766E">💾</span>
    <span class="nav-label">Copias de seguridad</span>
  </button>`;
  html += `<button class="nav-btn nav-btn-reconnect" id="folder-reconnect-navbtn" style="display:none;" title="Volver a autorizar el acceso a la carpeta compartida">
    <span class="nav-icon" style="background:#D9770633;color:#D97706">🔄</span>
    <span class="nav-label">Reconectar carpeta compartida</span>
  </button>`;
  html += `<button class="nav-btn" id="logout-btn" title="Cerrar sesión">
    <span class="nav-icon" style="background:#6E799433;color:#475569">⏻</span>
    <span class="nav-label">Cerrar sesión</span>
  </button>`;
  nav.innerHTML = html;

  nav.querySelectorAll('.nav-btn[data-page]').forEach(btn=>{
    btn.addEventListener('click', ()=> navigateTo(btn.dataset.page));
  });
  document.getElementById('readonly-toggle-btn').addEventListener('click', ()=>{
    readOnlyMode = !readOnlyMode;
    document.body.classList.toggle('read-only-mode', readOnlyMode);
    const rbtn = document.getElementById('readonly-toggle-btn');
    rbtn.classList.toggle('active', readOnlyMode);
    toast(readOnlyMode ? '👁️ Modo solo lectura activado' : '✓ Modo solo lectura desactivado');
  });
  document.getElementById('users-btn').addEventListener('click', openUsersManager);
  document.getElementById('server-config-btn').addEventListener('click', openServerConfigModal);
  document.getElementById('copias-btn').addEventListener('click', abrirCopias);
  document.getElementById('logout-btn').addEventListener('click', function(){
    sessionStorage.removeItem('suite_auth_user');
    location.reload();
  });
  if(readOnlyMode) document.getElementById('readonly-toggle-btn').classList.add('active');
  if(window._folderPermissionLost) document.getElementById('server-config-btn').classList.add('needs-reconnect');
  const reconnectNavBtn = document.getElementById('folder-reconnect-navbtn');
  reconnectNavBtn.addEventListener('click', async ()=>{
    const label = reconnectNavBtn.querySelector('.nav-label');
    const textoOriginal = label.textContent;
    try{
      label.textContent = 'Reconectando…';
      await reconnectSharedFolder();
      toast('✅ Carpeta reconectada — recargando…', '✅', 3000);
      setTimeout(()=> location.reload(), 400);
    }catch(e){
      label.textContent = textoOriginal;
      toast('❌ ' + (e.message || 'No se pudo reconectar.'), '❌', 6000);
    }
  });
  if(window._folderPermissionLost) reconnectNavBtn.style.display = 'flex';
}
/* Abre "Copias de seguridad". Si el archivo js/19-copias.js no se hubiera
   cargado (p. ej. index.html antiguo o zip a medio descomprimir), lo carga al
   vuelo y, si de verdad no está, lo dice con claridad en vez de no hacer nada. */
function abrirCopias(){
  if(typeof openCopiasModal === 'function') return openCopiasModal();
  const sc = document.createElement('script');
  sc.src = 'js/19-copias.js?v=' + Date.now();
  sc.onload = ()=> { if(typeof openCopiasModal === 'function') openCopiasModal(); };
  sc.onerror = ()=> toast('⚠️ Falta el archivo js/19-copias.js — vuelve a descomprimir el zip COMPLETO encima de la app (y Ctrl+F5).', '⚠️', 9000);
  document.head.appendChild(sc);
}
function navBtn(id,label,icon,color){
  return `<button class="nav-btn" data-page="${id}" title="${label}">
    <span class="nav-icon" style="background:${color}33;color:${color}">${icon}</span>
    <span class="nav-label">${label}</span>
  </button>`;
}
async function navigateTo(page){
  currentPage = page;
  document.querySelectorAll('.nav-btn').forEach(b=>b.classList.toggle('active', b.dataset.page===page));
  document.getElementById('sidebar').classList.remove('open');
  const title = document.getElementById('topbar-title');
  const sub = document.getElementById('topbar-sub');
  const contentEl = document.getElementById('content');
  contentEl.classList.toggle('content-flush', page==='almacen3d');
  if(page==='dashboard'){
    title.textContent = 'Inicio';
    sub.textContent = '';
    await renderDashboard();
  } else if(page==='almacen3d'){
    title.textContent = 'Localizador Producto Almacén 3D';
    sub.textContent = 'Visualización de ubicaciones';
    await renderAlmacen3DPage();
  } else if(page==='papelera'){
    title.textContent = 'Papelera';
    sub.textContent = 'Elementos eliminados';
    await renderTrashPage();
  } else if(page==='guia'){
    title.textContent = 'Guía / Ayuda';
    sub.textContent = 'Cómo funciona la app';
    await renderGuiaPage();
  } else if(page==='historial'){
    title.textContent = 'Historial de cambios';
    sub.textContent = 'Quién ha guardado qué y cuándo';
    await renderHistorialPage();
  } else {
    const m = MODULES[page];
    title.textContent = m.label;
    sub.textContent = m.section;
    await renderModulePage(page);
  }
  actualizarVisibilidadFlechasTabla();
}

