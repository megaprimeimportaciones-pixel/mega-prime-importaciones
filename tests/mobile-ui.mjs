// El navegador, el servicio de avisos y el proveedor de push se simulan en memoria.
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import vm from 'node:vm';

const source = name => readFileSync(new URL('../frontend/'+name,import.meta.url),'utf8');
const uiSource = source('mobile-alerts.js');
const workerSource = source('mp-alert-worker.js');
const bytes = Uint8Array.from([4,...Array(64).fill(1)]);
const publicKey = Buffer.from(bytes).toString('base64url');
const endpoint = 'https://push.example.test/device';
const settle = () => new Promise(resolve => setImmediate(resolve));

function browser({permission='default', registered=false, otherDevices=0}={}) {
  let panel, local = null, enabled = registered;
  const fields = {}, listeners = {}, calls = [];
  const stats = {permissions:0,registrations:0,subscriptions:0,removals:0};
  const tab = {prepend(element){ panel = element; }};
  const document = {
    head:{append(){}},
    getElementById: id => id === 'inquiriesTab' ? tab : fields[id],
    createElement() {
      return {
        setAttribute(){},
        set innerHTML(html) {
          for (const [,id] of html.matchAll(/\bid="([^"]+)"/g)) fields[id] = {};
        }
      };
    }
  };
  const subscription = {
    endpoint, options:{applicationServerKey:bytes.buffer},
    toJSON: () => ({endpoint,keys:{auth:'test',p256dh:'test'}}),
    async unsubscribe(){ stats.removals++; local = null; return true; }
  };
  if (registered) local = subscription;
  const registration = {
    active:{scriptURL:'https://shop.example.test/mp-alert-worker.js'},
    pushManager:{
      async getSubscription(){ return local; },
      async subscribe(options) {
        stats.subscriptions++;
        assert.equal(options.userVisibleOnly,true);
        assert.deepEqual([...options.applicationServerKey],[...bytes]);
        local = subscription;
        return local;
      }
    }
  };
  const serviceWorker = {
    async getRegistration(){ return registered || stats.registrations ? registration : null; },
    async register(path,options) {
      stats.registrations++;
      assert.equal(path,'/mp-alert-worker.js');
      assert.equal(options.scope,'/');
      return registration;
    }
  };
  const context = {
    document,navigator:{serviceWorker},isSecureContext:true,PushManager:class {},
    Notification:{
      permission,
      async requestPermission(){ stats.permissions++; this.permission = 'granted'; return this.permission; }
    },
    URL,atob,setTimeout,clearTimeout,
    addEventListener(name,fn){ listeners[name] = fn; },
    confirm:() => true,
    member:{id:'owner-1',role:'owner',active:true},
    MP:{
      session:{user:{id:'owner-1'}},
      async request(path,{method,body}) {
        assert.equal(path,'/functions/v1/mobile-alerts');
        assert.equal(method,'POST');
        calls.push(structuredClone(body));
        switch (body.action) {
          case 'status': return {ok:true,publicKey,enabled:enabled && body.endpoint===endpoint,
            count:otherDevices + Number(enabled),last4:'0000'};
          case 'subscribe': enabled = true; break;
          case 'unsubscribe': enabled = false; break;
          case 'disableAll': enabled = false; otherDevices = 0; break;
          case 'test': break;
          default: throw Error('Acción inesperada');
        }
        return {ok:true};
      }
    }
  };
  context.window = context;
  vm.runInNewContext(uiSource,context,{filename:'mobile-alerts.js'});
  const open = async () => { panel.open = true; panel.ontoggle(); await settle(); };
  const click = async name => { await fields['mpMobile'+name].onclick(); await settle(); };
  return {open,click,context,panel,fields,stats,calls,listeners,registration,subscription};
}

{
  const {open,click,fields,stats,calls,context,subscription} = browser({otherDevices:1});
  assert.equal(calls.length,0);
  await open();
  assert.deepEqual(calls,[{action:'status'}]);
  assert.equal(stats.permissions,0);
  assert.equal(stats.registrations,0);
  await Promise.all([click('Enable'),click('Enable')]);
  assert.deepEqual(stats,{permissions:1,registrations:1,subscriptions:1,removals:0});
  assert.deepEqual(calls.slice(1),[{action:'subscribe',subscription:subscription.toJSON()},{action:'status',endpoint}]);
  await click('Test');
  assert.deepEqual(calls.slice(-2),[{action:'test',endpoint},{action:'status',endpoint}]);
  assert.match(fields.mpMobileAlertsResult.textContent,/solicitada/i);
  context.confirm = () => false;
  await click('DisableAll');
  assert.equal(calls.length,5);
  await click('Disable');
  assert.deepEqual(calls.slice(-2),[{action:'unsubscribe',endpoint},{action:'status'}]);
  assert.equal(stats.removals,1);
  assert.match(fields.mpMobileAlertsStatus.textContent,/1 dispositivo/);
  context.confirm = () => true;
  await click('Enable');
  await click('DisableAll');
  assert.deepEqual(calls.slice(-2),[{action:'disableAll'},{action:'status'}]);
  assert.deepEqual(stats,{permissions:1,registrations:1,subscriptions:2,removals:2});
}

{
  const saved = browser({registered:true,permission:'granted'});
  await saved.open();
  await saved.click('Enable');
  assert.deepEqual(saved.calls,[{action:'status',endpoint}]);
  assert.equal(saved.stats.subscriptions,0);
  // Si se sustituyó el registro local desde otra pestaña, no retirar el nuevo.
  saved.registration.pushManager.getSubscription = async () => ({...saved.subscription,endpoint:endpoint+'-2'});
  await saved.click('Disable');
  assert.equal(saved.stats.removals,0);
  const other = browser({registered:true,permission:'granted'});
  other.registration.active.scriptURL = 'https://shop.example.test/another.js';
  await other.open();
  await other.click('Enable');
  assert.deepEqual(other.calls,[{action:'status'}]);
  assert.equal(other.stats.registrations,0);
}

{
  const blocked = browser({permission:'denied'});
  await blocked.open();
  await blocked.click('Enable');
  assert.equal(blocked.stats.permissions,0);
  assert.equal(blocked.fields.mpMobileEnable.disabled,true);
  assert.match(blocked.fields.mpMobileAlertsStatus.textContent,/bloqueadas/);
  blocked.context.Notification.permission = 'granted';
  await blocked.click('Refresh');
  assert.equal(blocked.fields.mpMobileEnable.disabled,false);
  const unsupported = browser();
  delete unsupported.context.Notification;
  await unsupported.open();
  assert.equal(unsupported.fields.mpMobileEnable.disabled,true);
  assert.match(unsupported.fields.mpMobileAlertsStatus.textContent,/no admite/);
}

{
  const {panel,open,fields,listeners,context,calls} = browser();
  context.member.role = 'editor';
  listeners['mp:permissions']();
  assert.equal(panel.hidden,true);
  await open();
  assert.equal(calls.length,0);
  context.member.role = 'owner';
  context.member.active = false;
  listeners['mp:permissions']();
  assert.equal(panel.hidden,true);
  context.member.active = true;
  listeners['mp:permissions']();
  assert.equal(panel.hidden,false);
  let finish;
  context.MP.request = () => new Promise(resolve => { finish = resolve; });
  await open();
  listeners['mp:session-locked']();
  finish({ok:true,enabled:false,publicKey,count:5,last4:'0000'});
  await settle();
  assert.equal(panel.hidden,true);
  assert.equal(panel.open,false);
  assert.equal(fields.mpMobileAlertsHelp.textContent,'');
  assert.equal(fields.mpMobileAlertsStatus.textContent,'');
  const switched = browser();
  await switched.open();
  switched.context.Notification.requestPermission = async () => {
    switched.context.MP.session.user.id = 'other';
    return 'granted';
  };
  await switched.click('Enable');
  assert.equal(switched.stats.registrations,0);
  assert.equal(switched.calls.length,1);
  assert.equal(switched.panel.hidden,true);
}

{
  const handlers = {}, shown = [], opened = [];
  const inbox = 'https://shop.example.test/panel.html?entry=owner&seccion=mensajes';
  const self = {
    location:{origin:'https://shop.example.test'},
    registration:{async showNotification(title,options){ shown.push({title,...options}); }},
    addEventListener(type,handler){ handlers[type] = handler; },
    clients:{async matchAll(){ return []; },async openWindow(url){ opened.push(url); }}
  };
  vm.runInNewContext(workerSource,{self,URL},{filename:'mp-alert-worker.js'});
  assert.deepEqual(Object.keys(handlers).sort(),['notificationclick','push']);
  async function emit(type,event) {
    let work;
    handlers[type]({...event,waitUntil(promise){ work = promise; }});
    await work;
  }
  const id = '00000000-0000-4000-8000-000000000001';
  for (const kind of ['chat','cotizacion','test','otro']) {
    await emit('push',{data:{json:() => ({kind,id,name:'PRIVADO',body:'PRIVADO',url:'https://other.example.test'})}});
  }
  await emit('push',{data:{json:() => ({kind:'chat',id:'PRIVADO'})}});
  await emit('push',{data:{json(){ throw new SyntaxError(); }}});
  assert.equal(shown.length,3);
  assert.match(shown[0].body,/consulta/);
  assert.match(shown[1].body,/cotización/);
  assert.match(shown[2].body,/prueba/);
  assert(shown.every(n => n.tag.endsWith(id)));
  assert.doesNotMatch(JSON.stringify(shown),/PRIVADO|other\.example/);
  let closed = 0, focused = 0;
  const notification = {data:{url:'https://other.example.test'},close(){ closed++; }};
  await emit('notificationclick',{notification});
  self.clients.matchAll = async () => [{url:inbox,focus(){ focused++; }}];
  await emit('notificationclick',{notification});
  assert.deepEqual(opened,[inbox]);
  assert.equal(focused,1);
  assert.equal(closed,2);
}

console.log('PASS avisos web del propietario, permisos, sesiones, dispositivos y apertura de la bandeja.');
