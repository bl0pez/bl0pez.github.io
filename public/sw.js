// Reemplaza al service worker de notificaciones de Monetag: borra la suscripción y se desinstala.
// No borrar este archivo: los navegadores que ya lo tienen solo se limpian cuando bajan esta versión.
self.addEventListener('install', () => self.skipWaiting());
self.addEventListener('activate', (event) => {
  event.waitUntil(
    self.registration.pushManager
      .getSubscription()
      .then((suscripcion) => suscripcion && suscripcion.unsubscribe())
      .catch(() => {})
      .then(() => self.registration.unregister()),
  );
});
