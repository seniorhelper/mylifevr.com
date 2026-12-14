/* Runs first on every page. 1) If the page is shown inside a frame on another site, break out, and keep it hidden if that is blocked. 2) Mark that scripts are on, so the menu can collapse on small screens. */
(function () {
  var root = document.documentElement;
  if (window.top !== window.self) {
    root.classList.add('framed');
    try { window.top.location = window.self.location.href; } catch (e) { /* stays hidden */ }
    return;
  }
  root.classList.add('js');
})();
