/* Small-screen menu and missing-picture fallback. The site works without this file. */
(function () {
  var btn = document.querySelector('.menu-btn');
  var nav = document.getElementById('site-nav');
  if (btn && nav) {
    var set = function (open) {
      nav.classList.toggle('open', open);
      btn.setAttribute('aria-expanded', open ? 'true' : 'false');
    };
    btn.addEventListener('click', function () { set(!nav.classList.contains('open')); });
    document.addEventListener('keydown', function (e) {
      if (e.key === 'Escape' && nav.classList.contains('open')) { set(false); btn.focus(); }
    });
  }
  /* If a picture cannot load, hide it so the designed placeholder behind it shows cleanly. */
  var hide = function (img) { img.classList.add('noimg'); };
  Array.prototype.forEach.call(document.querySelectorAll('.ph img, .hero-img'), function (img) {
    if (img.complete && img.naturalWidth === 0 && img.currentSrc) { hide(img); }
    img.addEventListener('error', function () { hide(img); });
  });
})();
