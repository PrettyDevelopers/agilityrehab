/* Agility Rehabilitation - site interactions. Progressive enhancement: the pages work without this file. */
(function () {
"use strict";
function DCLogic() { this.props = {}; }
class Component extends DCLogic {
  renderVals() { return {}; }
  componentDidMount() { this._n = 0; this._off = []; this._boot(); }
  componentWillUnmount() { (this._off || []).forEach(function (f) { try { f(); } catch (e) {} }); }
  _boot() {
    var self = this;
    var root = document.querySelector('[data-ar-page]');
    if (!root) { if (this._n++ < 40) { setTimeout(function () { self._boot(); }, 120); } return; }
    if (root.__ar) { return; }
    root.__ar = true;
    var off = this._off;
    function on(el, ev, fn, opt) { el.addEventListener(ev, fn, opt); off.push(function () { el.removeEventListener(ev, fn, opt); }); }
    function all(sel, ctx) { return Array.prototype.slice.call((ctx || root).querySelectorAll(sel)); }
    var mm = window.matchMedia ? window.matchMedia.bind(window) : function () { return { matches: false }; };
    var reduced = mm('(prefers-reduced-motion: reduce)').matches;
    var wantMotion = (this.props && this.props.motion) !== false;
    root.classList.add('ar-ui');

    /* menus: one open at a time, Escape and outside click close */
    var dds = all('details[data-dd]');
    dds.forEach(function (d) {
      on(d, 'toggle', function () { if (d.open) { dds.forEach(function (o) { if (o !== d) { o.open = false; } }); } });
      all('a', d).forEach(function (a) { on(a, 'click', function () { d.open = false; }); });
    });
    on(root, 'click', function (e) { dds.forEach(function (d) { if (d.open && !d.contains(e.target)) { d.open = false; } }); });
    on(root, 'keydown', function (e) {
      if (e.key !== 'Escape') { return; }
      dds.forEach(function (d) { if (d.open) { d.open = false; var s = d.querySelector('summary'); if (s) { s.focus(); } } });
    });

    /* background video: muted loop, pause control, respects reduced motion */
    all('video').forEach(function (v) {
      v.muted = true; v.loop = true; v.playsInline = true;
      v.setAttribute('muted', ''); v.setAttribute('playsinline', '');
      if (!reduced) { var p = v.play(); if (p && p.catch) { p.catch(function () {}); } }
    });
    all('[data-vtoggle]').forEach(function (b) {
      var scope = b.closest('section') || root;
      if (reduced) { b.classList.add('is-paused'); }
      on(b, 'click', function () {
        var paused = b.classList.toggle('is-paused');
        all('video', scope).forEach(function (v) { if (paused) { v.pause(); } else { var p = v.play(); if (p && p.catch) { p.catch(function () {}); } } });
      });
    });

    /* testimonial slider: manual only, never auto-advances */
    all('[data-slider]').forEach(function (s) {
      var slides = all('[data-slide]', s), i = 0, count = s.querySelector('[data-count]');
      function show(n) {
        i = (n + slides.length) % slides.length;
        slides.forEach(function (el, k) { el.classList.toggle('is-on', k === i); });
        if (count) { count.textContent = (i + 1) + ' / ' + slides.length; }
      }
      var prev = s.querySelector('[data-prev]'), next = s.querySelector('[data-next]');
      if (prev) { on(prev, 'click', function () { show(i - 1); }); }
      if (next) { on(next, 'click', function () { show(i + 1); }); }
      show(0);
    });

    /* service list: hovering or focusing a row swaps the large image */
    all('[data-swapwrap]').forEach(function (w) {
      var rows = all('[data-swap]', w), imgs = all('[data-swapimg]', w);
      function pick(k) {
        rows.forEach(function (r) { r.classList.toggle('is-on', r.getAttribute('data-swap') === k); });
        imgs.forEach(function (m) { m.classList.toggle('is-on', m.getAttribute('data-swapimg') === k); });
      }
      rows.forEach(function (r) {
        on(r, 'mouseenter', function () { pick(r.getAttribute('data-swap')); });
        on(r, 'focus', function () { pick(r.getAttribute('data-swap')); });
      });
    });

    /* blog filter */
    all('[data-filterbar]').forEach(function (bar) {
      var list = root.querySelector('[data-posts]'), btns = all('[data-f]', bar);
      btns.forEach(function (b) {
        on(b, 'click', function () {
          btns.forEach(function (o) { o.setAttribute('aria-pressed', o === b ? 'true' : 'false'); });
          if (list) { list.setAttribute('data-f', b.getAttribute('data-f')); }
        });
      });
    });

    /* scroll-linked: header, progress bar, parallax, text scrub, section tracking */
    var hd = root.querySelector('.hd'), prog = root.querySelector('.prog');
    var scale = root.offsetWidth ? root.getBoundingClientRect().width / root.offsetWidth : 1;
    var scrolls = root.offsetHeight > window.innerHeight * 1.25 && Math.abs(scale - 1) < 0.02;
    var motion = wantMotion && !reduced && scrolls && ('IntersectionObserver' in window);
    var wide = function () { return root.offsetWidth > 980; };
    var px = all('[data-px]'), scr = all('.scrub'), toc = all('.toc a'), ticking = false;
    function frame() {
      ticking = false;
      var r = root.getBoundingClientRect(), vh = window.innerHeight, sc = -r.top, max = r.height - vh;
      if (hd) { hd.classList.toggle('is-scrolled', scrolls && sc > 80); }
      if (prog) { prog.style.transform = 'scaleX(' + (scrolls && max > 0 ? Math.min(1, Math.max(0, sc / max)) : 0).toFixed(4) + ')'; }
      if (toc.length && scrolls) {
        var cur = null;
        toc.forEach(function (a) { var t = root.querySelector(a.getAttribute('href')); if (t && t.getBoundingClientRect().top < vh * 0.4) { cur = a; } });
        toc.forEach(function (a) { a.classList.toggle('is-on', a === cur); });
      }
      if (!motion) { return; }
      if (wide()) {
        px.forEach(function (el) {
          var b = el.parentNode.getBoundingClientRect();
          if (b.bottom < -200 || b.top > vh + 200) { return; }
          var c = (b.top + b.height / 2 - vh / 2) / vh;
          el.style.transform = 'translate3d(0,' + (c * parseFloat(el.getAttribute('data-px')) * -100).toFixed(1) + 'px,0) scale(1.14)';
        });
      }
      scr.forEach(function (el) {
        var b = el.getBoundingClientRect();
        if (b.bottom < -100 || b.top > vh + 100) { return; }
        var p = (vh * 0.62 - b.top) / Math.max(1, b.height);
        el.style.setProperty('--p', (Math.min(1, Math.max(0, p)) * 100).toFixed(1) + '%');
      });
    }
    function onScroll() { if (!ticking) { ticking = true; requestAnimationFrame(frame); } }
    on(document, 'scroll', onScroll, true);
    on(window, 'resize', onScroll);
    frame();

    if (!motion) { return; }
    root.classList.add('ar-js');
    scr.forEach(function (el) { el.style.setProperty('--p', '0%'); });
    var io = new IntersectionObserver(function (es) {
      es.forEach(function (e) { if (e.isIntersecting) { e.target.classList.add('is-in'); io.unobserve(e.target); } });
    }, { rootMargin: '0px 0px -8% 0px', threshold: 0.08 });
    all('[data-rv], .arc').forEach(function (el) { io.observe(el); });
    off.push(function () { io.disconnect(); });
    frame();

    /* cursor companion: follows a mouse only, never replaces the system pointer */
    var cur = root.querySelector('.cur');
    if (cur && mm('(hover: hover) and (pointer: fine)').matches) {
      on(root, 'pointermove', function (e) {
        if (e.pointerType && e.pointerType !== 'mouse') { return; }
        var r = root.getBoundingClientRect();
        cur.style.transform = 'translate3d(' + (e.clientX - r.left).toFixed(1) + 'px,' + (e.clientY - r.top).toFixed(1) + 'px,0)';
        cur.classList.add('is-on');
        cur.classList.toggle('is-link', !!(e.target.closest && e.target.closest('a,button,summary,label')));
      });
      on(root, 'pointerleave', function () { cur.classList.remove('is-on'); });
    }
  }
}

document.addEventListener("DOMContentLoaded", function () { new Component().componentDidMount(); });
})();
