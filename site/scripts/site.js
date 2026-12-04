/* VibeLab: films that play inside their card, the shelf filter, the index's one moment, the top bar's hairline.
   Plain JS, no libraries. The page works without it: Watch opens the film file, and the shelves aren't shown. */
(function () {
  'use strict';
  var reduce = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  /* ---------- top bar hairline ---------- */
  var bar = document.querySelector('.bar');
  if (bar) {
    var onScroll = function () { bar.classList.toggle('scrolled', window.scrollY > 4); };
    window.addEventListener('scroll', onScroll, { passive: true });
    onScroll();
  }

  /* ---------- index: icons rise into place once per visit ---------- */
  var index = document.querySelector('.hero .index');
  if (index && !reduce) {
    var seen = false;
    try { seen = sessionStorage.getItem('vl-index') === '1'; } catch (e) {}
    if (!seen) {
      var items = index.querySelectorAll('li');
      for (var i = 0; i < items.length; i++) items[i].style.setProperty('--i', i);
      index.classList.add('rise');
      requestAnimationFrame(function () {
        requestAnimationFrame(function () { index.classList.add('go'); });
      });
      try { sessionStorage.setItem('vl-index', '1'); } catch (e) {}
    }
  }

  /* ---------- shelves ---------- */
  var group = document.querySelector('.apps .chips');
  var select = null;
  if (group) {
    var chips = group.querySelectorAll('.chip');
    var cards = document.querySelectorAll('[data-grid] > li');
    select = function (value, push) {
      var found = false;
      for (var i = 0; i < chips.length; i++) {
        var on = chips[i].getAttribute('data-filter') === value;
        if (on) found = true;
        chips[i].setAttribute('aria-pressed', on ? 'true' : 'false');
      }
      if (!found) { value = 'all'; chips[0].setAttribute('aria-pressed', 'true'); }
      for (var j = 0; j < cards.length; j++) {
        var hide = value !== 'all' && cards[j].getAttribute('data-cat') !== value;
        if (hide) stop(cards[j]);
        cards[j].hidden = hide;
      }
      if (push) {
        var url = new URL(window.location.href);
        if (value === 'all') url.searchParams.delete('c'); else url.searchParams.set('c', value);
        history.replaceState(null, '', url.pathname + url.search + url.hash);
      }
    };
    group.addEventListener('click', function (e) {
      var chip = e.target.closest('.chip');
      if (chip) select(chip.getAttribute('data-filter'), true);
    });
    var start = new URL(window.location.href).searchParams.get('c');
    if (start) select(start, false);
  }

  // A jump to an app (the index, the lab log, a shared link) always lands: a card hidden by a shelf brings All back.
  function reveal(hash) {
    var el = hash && hash.indexOf('#app-') === 0 ? document.getElementById(hash.slice(1)) : null;
    if (!el || !el.hidden || !select) return false;
    select('all', true);
    return true;
  }
  document.addEventListener('click', function (e) {
    var a = e.target.closest && e.target.closest('a[href*="#app-"]');
    if (a && a.pathname === window.location.pathname) reveal(a.hash);
  }, true);
  if (reveal(window.location.hash)) document.getElementById(window.location.hash.slice(1)).scrollIntoView();

  /* ---------- films, in place ---------- */
  var current = null;

  function art(card) { return card.querySelector('.show-art'); }

  function play(card) {
    var box = art(card);
    if (!box || !box.getAttribute('data-video')) return false;
    if (current && current !== card) stop(current);
    var video = box.querySelector('video');
    if (!video) {
      video = document.createElement('video');
      video.controls = true;
      video.playsInline = true;
      video.setAttribute('playsinline', '');
      video.crossOrigin = 'anonymous';
      video.preload = 'auto';
      video.setAttribute('aria-label', box.getAttribute('data-label'));
      if (box.getAttribute('data-poster')) video.poster = box.getAttribute('data-poster');
      var source = document.createElement('source');
      source.src = box.getAttribute('data-video'); source.type = 'video/mp4';
      video.appendChild(source);
      if (box.getAttribute('data-captions')) {
        var track = document.createElement('track');
        track.kind = 'captions'; track.src = box.getAttribute('data-captions');
        track.srclang = 'en'; track.label = 'English'; track.default = true;
        video.appendChild(track);
      }
      video.addEventListener('ended', function () { stop(card); });
      box.appendChild(video);
    }
    box.classList.add('playing');
    box.querySelector('.art-close').hidden = false;
    var note = card.querySelector('.show-filmnote');
    if (note) note.hidden = false;
    current = card;
    // Called inside the tap, so iPhone allows sound.
    var p = video.play();
    if (p && p.catch) p.catch(function () {});
    video.focus({ preventScroll: true });
    return true;
  }

  function stop(card, refocus) {
    var box = art(card);
    if (!box || !box.classList.contains('playing')) return;
    var video = box.querySelector('video');
    if (video) video.pause();
    box.classList.remove('playing');
    box.querySelector('.art-close').hidden = true;
    var note = card.querySelector('.show-filmnote');
    if (note) note.hidden = true;
    if (current === card) current = null;
    if (refocus) {
      var watch = card.querySelector('a.watch');
      if (watch) watch.focus({ preventScroll: true });
    }
  }

  document.addEventListener('click', function (e) {
    if (!e.target.closest) return;
    var card = e.target.closest('.show');
    if (!card) return;
    if (e.target.closest('.art-close')) { stop(card, true); return; }
    var trigger = e.target.closest('[data-play]');
    if (!trigger || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey || e.button !== 0) return;
    if (!play(card)) return;
    e.preventDefault();
    // The film may have moved (the card opens wide on large screens): bring it into view.
    var box = art(card);
    var r = box.getBoundingClientRect();
    if (r.top < 64 || r.bottom > window.innerHeight) {
      box.scrollIntoView({ behavior: reduce ? 'auto' : 'smooth', block: 'center' });
    }
  });

  document.addEventListener('keydown', function (e) {
    if (e.key === 'Escape' && current && !document.fullscreenElement) stop(current, true);
  });
})();
