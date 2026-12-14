// Minimális service worker: telepíthetőséghez; mindig a hálózatról tölt (az adatok frissek maradnak).
self.addEventListener('install', e => self.skipWaiting());
self.addEventListener('activate', e => self.clients.claim());
self.addEventListener('fetch', () => {});
