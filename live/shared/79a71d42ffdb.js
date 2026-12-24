/* Name, country and currency as the owner changed them later (Settings → Your setup), over what the installation saved. Kept with the choices; read once, before anything is drawn.
   order: how dates in the Sheet are read. It stays as it was once the Sheet holds amounts, whatever country is chosen */
(function () {
  let s = null; try { s = (JSON.parse(localStorage.getItem('arnak.state') || '{}') || {}).me; } catch (e) { /* private window */ } const M = window.ARNAK_ME; if (!s || !M) return;
  if (typeof s.name === 'string') { M.name = s.name; M.firstName = M.nameEn = s.name.split(/\s+/)[0]; } if (!M.region) return;
  if (/^[A-Z]{2}$/.test(s.country)) M.region.country = s.country; if (/^[A-Z]{3}$/.test(s.currency)) M.region.currency = s.currency; if (/^(DMY|MDY)$/.test(s.order) && !M.region.dateFormat) M.region.dateFormat = s.order;
})();
