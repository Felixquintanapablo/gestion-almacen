/* 00-seed-auth.js — Seed inicial de inventario + autenticación (usuarios, login, hash de contraseña)
   (parte de la suite; se carga en orden junto al resto de js/*.js) */
/* ============================================================
   SEED INICIAL DE INVENTARIO (migrado desde catálogo Almacén 3D)
   Solo se ejecuta una vez: si Inventario ya tiene datos, no se toca.
   ============================================================ */
(async function(){
  try{
    var existing = localStorage.getItem('suite_inventario');
    var hasData = false;
    if(existing){
      try{ var arr = JSON.parse(existing); hasData = Array.isArray(arr) && arr.length > 0; }catch(e){}
    }
    if(!hasData){
      // El catálogo inicial vive en su propio archivo (seed_inventario.json) en vez de
      // estar incrustado aquí como un literal gigante: así app.js pesa mucho menos y
      // se puede cachear por separado. Solo se descarga la primera vez que se abre la
      // app en un navegador sin datos todavía (o tras borrar el almacenamiento local).
      const res = await fetch('seed_inventario.json');
      const seed = await res.json();
      localStorage.setItem('suite_inventario', JSON.stringify(seed));
    }
  }catch(e){ console.warn('Seed inventario error', e); }
})();

/* ============================================================
   AUTH — múltiples usuarios, alta en el primer arranque
   ============================================================ */
async function getUsers(){
  try{ return JSON.parse(localStorage.getItem('suite_users')) || []; }
  catch(e){ return []; }
}
async function saveUsers(list){
  localStorage.setItem('suite_users', JSON.stringify(list));
}

/* Hash simple de la contraseña con sal por usuario. Usa SHA-256 del navegador
   cuando está disponible; si no, cae a un hash propio. No es para banca,
   pero evita guardar la contraseña en texto plano en el navegador. */
async function hashPassword(password, salt){
  const text = salt + '::' + password;
  if(window.crypto && window.crypto.subtle){
    try{
      const buf = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(text));
      return Array.from(new Uint8Array(buf)).map(b=>b.toString(16).padStart(2,'0')).join('');
    }catch(e){ /* sigue al fallback */ }
  }
  let h1 = 0, h2 = 0;
  for(let i=0;i<text.length;i++){
    const c = text.charCodeAt(i);
    h1 = (h1 * 31 + c) >>> 0;
    h2 = (h2 * 131 + c) >>> 0;
  }
  return h1.toString(16).padStart(8,'0') + h2.toString(16).padStart(8,'0');
}

let currentUser = null;

/* Conecta los botones de "ojo" que muestran/ocultan una contraseña. Busca
   dentro del contenedor indicado (o de todo el documento si no se pasa
   ninguno) y funciona para cualquier campo de contraseña de la app. */
function wirePasswordToggles(container){
  const scope = container || document;
  scope.querySelectorAll('[data-pwtoggle]').forEach(btn=>{
    if(btn.dataset.wired) return; // no conectar dos veces el mismo botón
    btn.dataset.wired = '1';
    btn.addEventListener('click', ()=>{
      const input = document.getElementById(btn.dataset.pwtoggle);
      if(!input) return;
      const showing = input.type === 'text';
      input.type = showing ? 'password' : 'text';
      btn.textContent = showing ? '👁️' : '🙈';
      btn.title = showing ? 'Mostrar contraseña' : 'Ocultar contraseña';
    });
  });
}

async function checkSession(){
  const savedUser = sessionStorage.getItem('suite_auth_user');
  const users = await getUsers();
  if(savedUser && users.some(u=>u.username===savedUser)){
    enterApp(savedUser);
  } else {
    renderAuthScreen();
  }
}

function enterApp(username){
  currentUser = username;
  sessionStorage.setItem('suite_auth_user', username);
  document.getElementById('login-screen').style.display = 'none';
  document.getElementById('app').classList.add('active');
  document.getElementById('user-avatar').textContent = username.charAt(0).toUpperCase();
  document.getElementById('user-name').textContent = username;
  initApp();
}

async function renderAuthScreen(){
  document.getElementById('login-screen').style.display = 'flex';
  document.getElementById('app').classList.remove('active');
  const users = await getUsers();
  const card = document.getElementById('login-card');
  if(users.length === 0){
    card.innerHTML = `
      <img class="login-logo" src="logo-adqa.png" alt="ADQA">
      <h1>Crear cuenta de administrador</h1>
      <p>Es la primera vez que se abre esta app. Crea tu usuario y contraseña de acceso.</p>
      <div class="login-error" id="auth-error"></div>
      <form id="signup-form" autocomplete="off">
        <div class="field">
          <label for="su-user">Usuario</label>
          <input id="su-user" type="text" autocomplete="username" placeholder="ej. felix">
        </div>
        <div class="field">
          <label for="su-pass">Contraseña</label>
          <div class="pw-wrap">
            <input id="su-pass" type="password" autocomplete="new-password" placeholder="mínimo 6 caracteres">
            <button type="button" class="pw-toggle" data-pwtoggle="su-pass" tabindex="-1">👁️</button>
          </div>
        </div>
        <div class="field">
          <label for="su-pass2">Repite la contraseña</label>
          <div class="pw-wrap">
            <input id="su-pass2" type="password" autocomplete="new-password" placeholder="••••••••">
            <button type="button" class="pw-toggle" data-pwtoggle="su-pass2" tabindex="-1">👁️</button>
          </div>
        </div>
        <button class="btn btn-primary btn-block" type="submit">Crear cuenta y entrar</button>
        <div class="login-hint">Esta cuenta será la administradora · podrás añadir más usuarios luego</div>
      </form>
    `;
    document.getElementById('signup-form').addEventListener('submit', async function(e){
      e.preventDefault();
      const u = document.getElementById('su-user').value.trim();
      const p = document.getElementById('su-pass').value;
      const p2 = document.getElementById('su-pass2').value;
      const err = document.getElementById('auth-error');
      const submitBtn = e.target.querySelector('button[type=submit]');
      err.style.display = 'none';
      if(!u){ err.textContent = 'Escribe un nombre de usuario.'; err.style.display='block'; return; }
      if(p.length < 6){ err.textContent = 'La contraseña debe tener al menos 6 caracteres.'; err.style.display='block'; return; }
      if(p !== p2){ err.textContent = 'Las contraseñas no coinciden.'; err.style.display='block'; return; }
      submitBtn.disabled = true; submitBtn.textContent = 'Creando…';
      const salt = uid();
      const passwordHash = await hashPassword(p, salt);
      const list = await getUsers();
      list.push({ id: uid(), username: u, salt, passwordHash, createdAt: new Date().toISOString() });
      await saveUsers(list);
      enterApp(u);
    });
  } else {
    card.innerHTML = `
      <img class="login-logo" src="logo-adqa.png" alt="ADQA">
      <h1>ALMACEN ADQA</h1>
      <p>Accede con tu usuario y contraseña para continuar</p>
      <div class="login-error" id="auth-error">Usuario o contraseña incorrectos.</div>
      <form id="login-form" autocomplete="off">
        <div class="field">
          <label for="li-user">Usuario</label>
          <input id="li-user" type="text" autocomplete="username" placeholder="usuario">
        </div>
        <div class="field">
          <label for="li-pass">Contraseña</label>
          <div class="pw-wrap">
            <input id="li-pass" type="password" autocomplete="current-password" placeholder="••••••••">
            <button type="button" class="pw-toggle" data-pwtoggle="li-pass" tabindex="-1">👁️</button>
          </div>
        </div>
        <button class="btn btn-primary btn-block" type="submit">Entrar</button>
        <div class="login-hint">${users.length} usuario${users.length===1?'':'s'} registrado${users.length===1?'':'s'} en este dispositivo</div>
      </form>
    `;
    document.getElementById('login-form').addEventListener('submit', async function(e){
      e.preventDefault();
      const u = document.getElementById('li-user').value.trim();
      const p = document.getElementById('li-pass').value;
      const err = document.getElementById('auth-error');
      const allUsers = await getUsers();
      const idx = allUsers.findIndex(x=>x.username===u);
      const user = idx >= 0 ? allUsers[idx] : null;

      // Cuenta bloqueada todavía (menos de 10 minutos desde el 3er fallo).
      if(user && user.lockedUntil && Date.now() < user.lockedUntil){
        const minsLeft = Math.max(1, Math.ceil((user.lockedUntil - Date.now())/60000));
        err.textContent = `🔒 Cuenta bloqueada por demasiados intentos fallidos. Vuelve a intentarlo en ${minsLeft} minuto${minsLeft===1?'':'s'}.`;
        err.style.display = 'block';
        return;
      }

      // El bloqueo ya pasó, pero hay que crear una contraseña nueva antes de poder entrar.
      if(user && user.mustResetPassword && (!user.lockedUntil || Date.now() >= user.lockedUntil)){
        err.style.display = 'none';
        renderForcedPasswordReset(user);
        return;
      }

      if(user && await hashPassword(p, user.salt) === user.passwordHash){
        err.style.display = 'none';
        if(user.failedAttempts){ user.failedAttempts = 0; allUsers[idx] = user; await saveUsers(allUsers); }
        enterApp(user.username);
      } else {
        if(user){
          user.failedAttempts = (user.failedAttempts||0) + 1;
          if(user.failedAttempts >= 3){
            user.lockedUntil = Date.now() + 10*60*1000;
            user.mustResetPassword = true;
            user.failedAttempts = 0;
            allUsers[idx] = user;
            await saveUsers(allUsers);
            err.textContent = '🔒 3 intentos fallidos: cuenta bloqueada 10 minutos. Después tendrás que crear una contraseña nueva.';
            err.style.display = 'block';
            return;
          }
          allUsers[idx] = user;
          await saveUsers(allUsers);
        }
        err.textContent = 'Usuario o contraseña incorrectos.';
        err.style.display = 'block';
      }
    });
  }
  wirePasswordToggles(card);
}

/* Pantalla para crear una contraseña nueva obligatoriamente, después de que
   una cuenta haya estado bloqueada 10 minutos por 3 intentos fallidos. No
   hace falta la contraseña antigua: se sustituye directamente por la nueva. */
function renderForcedPasswordReset(user){
  const card = document.getElementById('login-card');
  card.innerHTML = `
    <img class="login-logo" src="logo-adqa.png" alt="ADQA">
    <h1>🔒 Crea una contraseña nueva</h1>
    <p>Esta cuenta (<b>${esc(user.username)}</b>) estuvo bloqueada por seguridad tras varios intentos fallidos. Antes de poder entrar, tienes que crear una contraseña nueva.</p>
    <div class="login-error" id="auth-error"></div>
    <form id="forced-reset-form" autocomplete="off">
      <div class="field">
        <label for="fr-pass">Contraseña nueva</label>
        <div class="pw-wrap">
          <input id="fr-pass" type="password" autocomplete="new-password" placeholder="mínimo 6 caracteres">
          <button type="button" class="pw-toggle" data-pwtoggle="fr-pass" tabindex="-1">👁️</button>
        </div>
      </div>
      <div class="field">
        <label for="fr-pass2">Repite la contraseña nueva</label>
        <div class="pw-wrap">
          <input id="fr-pass2" type="password" autocomplete="new-password" placeholder="••••••••">
          <button type="button" class="pw-toggle" data-pwtoggle="fr-pass2" tabindex="-1">👁️</button>
        </div>
      </div>
      <button class="btn btn-primary btn-block" type="submit">Crear contraseña y entrar</button>
      <button type="button" class="btn btn-ghost btn-block" id="fr-cancel" style="margin-top:8px;">Cancelar / volver</button>
    </form>
  `;
  document.getElementById('fr-cancel').addEventListener('click', renderAuthScreen);
  document.getElementById('forced-reset-form').addEventListener('submit', async function(e){
    e.preventDefault();
    const p = document.getElementById('fr-pass').value;
    const p2 = document.getElementById('fr-pass2').value;
    const err = document.getElementById('auth-error');
    err.style.display = 'none';
    if(p.length < 6){ err.textContent = 'La contraseña debe tener al menos 6 caracteres.'; err.style.display='block'; return; }
    if(p !== p2){ err.textContent = 'Las contraseñas no coinciden.'; err.style.display='block'; return; }
    const allUsers = await getUsers();
    const idx = allUsers.findIndex(x=>x.username===user.username);
    if(idx < 0){ err.textContent = 'Este usuario ya no existe.'; err.style.display='block'; return; }
    const salt = uid();
    const passwordHash = await hashPassword(p, salt);
    allUsers[idx] = { ...allUsers[idx], salt, passwordHash, lockedUntil: null, mustResetPassword: false, failedAttempts: 0 };
    await saveUsers(allUsers);
    toast('Contraseña actualizada');
    enterApp(allUsers[idx].username);
  });
  wirePasswordToggles(card);
}

document.getElementById('menu-toggle').addEventListener('click', function(){
  document.getElementById('sidebar').classList.toggle('open');
});

/* Vista previa en grande al pasar el ratón por cualquier miniatura de foto
   (funciona en toda la app, sin importar en qué módulo/tabla se genere,
   porque se engancha una sola vez a nivel de documento). */
(function(){
  const preview = document.getElementById('img-hover-preview');
  const previewImg = document.getElementById('img-hover-preview-img');
  function place(e){
    const margin = 18;
    let x = e.clientX + margin;
    let y = e.clientY + margin;
    const maxW = window.innerWidth, maxH = window.innerHeight;
    // Estimación conservadora del tamaño del recuadro para no salirse de la pantalla.
    const boxW = 332, boxH = 332;
    if(x + boxW > maxW) x = e.clientX - boxW - margin;
    if(y + boxH > maxH) y = e.clientY - boxH - margin;
    preview.style.left = Math.max(8,x) + 'px';
    preview.style.top = Math.max(8,y) + 'px';
  }
  document.addEventListener('mouseover', function(e){
    const img = e.target.closest('.thumb-img');
    if(!img || !img.src) return;
    previewImg.src = img.src;
    preview.classList.add('show');
    place(e);
  });
  document.addEventListener('mousemove', function(e){
    if(preview.classList.contains('show')) place(e);
  });
  document.addEventListener('mouseout', function(e){
    if(e.target.closest('.thumb-img')) preview.classList.remove('show');
  });
})();
// Nota: openGlobalSearchModal se define más abajo, en 01-busqueda-global.js.
// Al estar en archivos <script> separados (antes era todo un único app.js),
// engancharlo aquí mismo, según se ejecuta este archivo, puede lanzar
// "ReferenceError: openGlobalSearchModal is not defined" si este archivo
// corre antes de que 01-busqueda-global.js haya terminado de cargar. Se
// retrasa el enganche hasta que la página esté completamente cargada, para
// que openGlobalSearchModal ya exista seguro.
document.addEventListener('DOMContentLoaded', function(){
  document.getElementById('global-search-btn').addEventListener('click', openGlobalSearchModal);
  document.addEventListener('keydown', function(e){
    if((e.ctrlKey || e.metaKey) && e.key.toLowerCase()==='k'){
      e.preventDefault();
      if(document.getElementById('app').classList.contains('active')) openGlobalSearchModal();
    }
  });
});

