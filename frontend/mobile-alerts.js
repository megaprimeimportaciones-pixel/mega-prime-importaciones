'use strict';
(() => {
  const tab = document.getElementById('inquiriesTab');
  if (!tab || document.getElementById('mpMobileAlerts')) return;
  const workerPath = '/mp-alert-worker.js';
  const panel = document.createElement('details');
  panel.id = 'mpMobileAlerts';
  panel.hidden = true;
  panel.innerHTML = [
    '<summary>Avisos en el celular</summary>',
    '<p id="mpMobileAlertsHelp"></p>',
    '<p id="mpMobileAlertsStatus" role="status"></p>',
    '<div class="mp-mobile-actions">',
    '<button type="button" id="mpMobileEnable">Activar en este celular</button>',
    '<button type="button" id="mpMobileTest">Enviar aviso de prueba</button>',
    '<button type="button" id="mpMobileRefresh">Actualizar estado</button>',
    '<button type="button" id="mpMobileDisable">Desactivar en este celular</button>',
    '<button type="button" id="mpMobileDisableAll">Desactivar en todos mis dispositivos</button>',
    '</div>',
    '<p id="mpMobileAlertsResult" role="status"></p>',
    '<small>Solo se muestra el tipo de solicitud. Los datos del cliente quedan en la bandeja privada.</small>'
  ].join('');
  const style = document.createElement('style');
  style.textContent = [
    '#mpMobileAlerts{margin:0 0 16px;overflow-wrap:anywhere}',
    '#mpMobileAlerts p{margin:8px 0}',
    '#mpMobileAlerts p:empty{display:none}',
    '#mpMobileAlerts .mp-mobile-actions{display:flex;flex-wrap:wrap;gap:8px;margin:12px 0}',
    '#workspace #mpMobileAlerts button{margin:0;white-space:normal;min-height:44px;max-width:100%}',
    '#workspace #mpMobileAlerts #mpMobileEnable{background:#f2cb69;color:#14232b}',
    '#workspace #mpMobileAlerts #mpMobileDisableAll{border-color:#9c7671;color:#ffd7c9}',
    '@media(max-width:560px){#mpMobileAlerts button{width:100%}}'
  ].join('');
  document.head.append(style);
  tab.prepend(panel);
  const byId = id => document.getElementById('mpMobile' + id);
  const help = byId('AlertsHelp'), status = byId('AlertsStatus'), result = byId('AlertsResult');
  const enable = byId('Enable'), disable = byId('Disable'), all = byId('DisableAll');
  const test = byId('Test'), refresh = byId('Refresh');
  const denied = 'Las notificaciones están bloqueadas. Permítelas en los ajustes del sitio y del dispositivo. Luego pulsa Actualizar estado.';
  class AlertError extends Error {}
  let account = null, generation = 0, busy = false, state = null;

  function owner() {
    const id = MP.session?.user?.id;
    return id && member?.role === 'owner' && member.active !== false &&
      (!member.id || member.id === id) ? id : null;
  }
  function sync(next) {
    if (next === account && next) return;
    generation++;
    account = next;
    busy = false;
    state = null;
    panel.open = false;
    panel.hidden = !account;
    help.textContent = status.textContent = result.textContent = '';
    controls();
  }
  function controls() {
    panel.setAttribute('aria-busy', String(busy));
    const granted = window.Notification?.permission === 'granted';
    enable.hidden = !!state?.enabled && (granted || !!state.problem);
    enable.disabled = busy || !state?.key || !!state.problem;
    disable.hidden = test.hidden = !state?.enabled;
    disable.disabled = busy || !state?.enabled;
    test.disabled = busy || !state?.enabled || !!state.problem || !granted;
    all.hidden = !state?.count;
    all.disabled = busy || !state?.count;
    refresh.disabled = busy;
  }
  function unavailable() {
    if (!window.isSecureContext) return 'Abre el panel mediante HTTPS para activar los avisos.';
    const appleMobile = /iPhone|iPad|iPod/.test(navigator.userAgent) ||
      (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
    if (appleMobile && !navigator.standalone && !window.matchMedia?.('(display-mode: standalone)').matches)
      return 'En Safari, pulsa Compartir y Agregar a pantalla de inicio. Abre el panel desde ese icono e inicia sesión.';
    if (!navigator.serviceWorker || !window.PushManager || !window.Notification ||
        typeof Notification.requestPermission !== 'function')
      return 'Este navegador no admite los avisos web. Abre el panel en un navegador compatible y actualizado.';
    return '';
  }
  function keyBytes(value) {
    if (typeof value !== 'string' || !/^[\w-]{87}=?$/.test(value)) return null;
    const bytes = Uint8Array.from(atob(value.slice(0,87).replace(/-/g,'+').replace(/_/g,'/') + '='), c => c.charCodeAt(0));
    return bytes.length === 65 && bytes[0] === 4 ? bytes : null;
  }
  function checkWorker(registration) {
    for (const worker of [registration?.active, registration?.waiting, registration?.installing]) {
      if (worker && new URL(worker.scriptURL).pathname !== workerPath)
        throw new AlertError('Este navegador usa otro servicio para este sitio. Revisa la configuración antes de activar los avisos.');
    }
  }
  function sameKey(subscription, key) {
    const source = subscription?.options?.applicationServerKey;
    if (!source) return true;
    const bytes = new Uint8Array(source);
    return bytes.length === key.length && bytes.every((byte,i) => byte === key[i]);
  }
  async function readStatus(request, check) {
    let problem = unavailable(), subscription = null;
    if (!problem) {
      try {
        const registration = await navigator.serviceWorker.getRegistration('/');
        checkWorker(registration);
        subscription = await registration?.pushManager?.getSubscription();
      } catch (error) {
        problem = error instanceof AlertError ? error.message : 'No se pudo consultar el registro local. Pulsa Actualizar estado.';
      }
      if (Notification.permission === 'denied') problem = denied;
    }
    const endpoint = subscription?.endpoint;
    const data = await request(endpoint ? {action:'status',endpoint} : {action:'status'});
    check();
    if (typeof data.enabled !== 'boolean' || !Number.isSafeInteger(data.count) || data.count < 0) throw Error();
    const key = keyBytes(data.publicKey);
    const enabled = !!endpoint && data.enabled;
    if (!problem && !key) problem = 'Falta configurar los avisos en el servidor.';
    if (!problem && !sameKey(subscription,key)) problem = enabled
      ? 'La clave ha cambiado. Desactiva los avisos de este celular y vuelve a activarlos.'
      : 'Ya hay otra suscripción en este navegador. Usa otro perfil para activar los avisos.';
    state = {endpoint,key,enabled,problem,count:data.count};
    help.textContent = 'Los avisos llegan a este navegador. ' +
      (/^\d{4}$/.test(data.last4 || '') ? 'Para recibirlos en el celular terminado en ' + data.last4 + ', abre el panel y actívalos allí.' :
      'Abre el panel y actívalos en el celular donde quieras recibirlos.');
    const count = data.count === 1 ? '1 dispositivo registrado.' : data.count + ' dispositivos registrados.';
    status.textContent = (problem || (enabled && Notification.permission === 'granted'
      ? 'Avisos activos en este navegador.' : 'Avisos inactivos en este navegador.')) + ' ' + count;
  }
  async function subscribe(check, request) {
    const key = state.key;
    // El permiso se solicita desde el clic antes de cualquier operación de red.
    let permission = Notification.permission;
    if (permission === 'default') permission = await Notification.requestPermission();
    check();
    if (permission !== 'granted') throw new AlertError(permission === 'denied' ? denied : 'El permiso quedó pendiente. Puedes activar los avisos cuando quieras.');
    const workers = navigator.serviceWorker;
    let registration = await workers.getRegistration('/');
    check();
    checkWorker(registration);
    if (!registration) registration = await workers.register(workerPath,{scope:'/'});
    if (!registration.active) {
      let timer;
      try {
        registration = await Promise.race([workers.ready, new Promise((_,reject) => {
          timer = setTimeout(() => reject(new AlertError('La instalación tardó demasiado. Vuelve a intentarlo.')),15000);
        })]);
      } finally { clearTimeout(timer); }
    }
    check();
    checkWorker(registration);
    const existing = await registration.pushManager.getSubscription();
    check();
    if (!sameKey(existing,key)) throw new AlertError('Ya existe otra suscripción en este navegador.');
    const subscription = existing || await registration.pushManager.subscribe({userVisibleOnly:true,applicationServerKey:key});
    check();
    await request({action:'subscribe',subscription:subscription.toJSON()});
  }
  async function unsubscribe(everywhere, check, request) {
    const {enabled,endpoint} = state;
    await request(everywhere ? {action:'disableAll'} : {action:'unsubscribe',endpoint});
    // No tocar otra suscripción local, incluso si el usuario cambió de cuenta.
    if (!enabled) return;
    const registration = await navigator.serviceWorker.getRegistration('/');
    checkWorker(registration);
    const local = await registration?.pushManager?.getSubscription();
    check();
    if (local?.endpoint === endpoint) await local.unsubscribe();
  }
  async function run(action) {
    if (busy || !account || !panel.open || account !== owner()) return;
    if (action === 'disableAll' && !window.confirm('¿Desactivar los avisos web en todos tus dispositivos?')) return;
    const version = generation;
    const current = () => version === generation && account === owner();
    const check = () => { if (!current()) throw Error(); };
    const request = async body => {
      check();
      const data = await MP.request('/functions/v1/mobile-alerts',{method:'POST',body});
      check();
      if (data?.ok !== true) throw Error();
      return data;
    };
    busy = true;
    controls();
    result.textContent = '';
    if (action === 'status') status.textContent = 'Consultando el estado…';
    try {
      if (action === 'subscribe') await subscribe(check,request);
      if (action === 'unsubscribe' || action === 'disableAll') await unsubscribe(action === 'disableAll',check,request);
      if (action === 'test') {
        await request({action:'test',endpoint:state.endpoint});
        check();
        result.textContent = 'Prueba solicitada. Comprueba si aparece la notificación en este dispositivo.';
      }
    } catch (error) {
      if (!current()) return;
      result.textContent = error instanceof AlertError ? error.message :
        'No se pudo confirmar la operación. Revisa los permisos del navegador y la conexión.';
    } finally {
      if (current()) {
        try {
          await readStatus(request, check);
          if (current() && result.textContent === denied && state.problem === denied) result.textContent = '';
        }
        catch {
          if (current()) {
            state = null;
            status.textContent = 'No se pudo comprobar el estado. Pulsa Actualizar estado para volver a intentarlo.';
          }
        }
      }
      if (current()) { busy = false; controls(); }
      else if (version === generation) sync(null);
    }
  }
  for (const [button,action] of [[enable,'subscribe'],[disable,'unsubscribe'],[all,'disableAll'],[test,'test'],[refresh,'status']]) {
    button.onclick = () => { if (!button.disabled && !button.hidden) return run(action); };
  }
  panel.ontoggle = () => { if (panel.open) run('status'); };
  window.addEventListener('mp:permissions', () => sync(owner()));
  window.addEventListener('mp:session-locked', () => sync(null));
  sync(owner());
})();
