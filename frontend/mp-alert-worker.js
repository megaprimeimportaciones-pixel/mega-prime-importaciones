'use strict';

// Los datos de la consulta se leen en el panel después de iniciar sesión.
const messages = new Map([
  ['chat', 'Tienes una nueva consulta en la bandeja.'],
  ['cotizacion', 'Tienes una nueva solicitud de cotización.'],
  ['test', 'Este navegador recibió el aviso de prueba.']
]);

self.addEventListener('push', event => {
  let payload;
  try { payload = event.data?.json(); } catch { return; }
  const body = messages.get(payload?.kind);
  if (!body || typeof payload.id !== 'string' ||
      !/^[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i.test(payload.id)) return;
  event.waitUntil(self.registration.showNotification('Mega Prime Importaciones', {
    body,
    tag: 'mp-alert-' + payload.id,
    lang: 'es'
  }));
});

self.addEventListener('notificationclick', event => {
  event.notification.close();
  const inbox = new URL('/panel.html?entry=owner&seccion=mensajes', self.location.origin).href;
  event.waitUntil((async () => {
    const pages = await self.clients.matchAll({type: 'window', includeUncontrolled: true});
    // Evitar que una redirección descarte el borrador abierto en otra pestaña.
    const existing = pages.find(page => page.url === inbox);
    if (existing) return existing.focus();
    return self.clients.openWindow(inbox);
  })());
});
