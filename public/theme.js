'use strict';
// Applies the saved colour theme before the page draws (no flash). Theme is
// chosen in admin Settings and remembered on this device only.
(function () {
  var t = 'graphite';
  try { t = localStorage.getItem('kaam_theme') || t; } catch (e) {}
  var renamed = { onyx: 'gold', sand: 'latte' }; // older theme names
  if (renamed[t]) t = renamed[t];
  document.documentElement.setAttribute('data-theme', t);
})();
