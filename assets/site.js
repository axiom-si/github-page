/* AXIOM site — theme toggle (dark by default, light opt-in) + catalogue filter. */
(function () {
  var root = document.documentElement;
  var KEY = 'axiom-theme';
  var current = localStorage.getItem(KEY) === 'light' ? 'light' : 'dark';

  function apply(state) {
    current = state;
    root.setAttribute('data-theme', state);
    var btn = document.getElementById('theme-toggle');
    if (btn) {
      btn.setAttribute('aria-label', 'Theme: ' + state + ' — click to switch');
      btn.setAttribute('title', 'Theme: ' + state);
    }
    localStorage.setItem(KEY, state);
    var meta = document.querySelector('meta[name="theme-color"]');
    if (meta) { meta.setAttribute('content', state === 'dark' ? '#0a0f19' : '#f7f6f2'); }
  }
  apply(current);

  window.toggleTheme = function () {
    apply(current === 'dark' ? 'light' : 'dark');
  };

  /* BCL catalogue filter: chips with data-filter="cat" act on cards with data-cat. */
  var chips = document.querySelectorAll('.filter-chip[data-filter]');
  var cards = document.querySelectorAll('#bcl-grid .card');
  var note = document.getElementById('bcl-count');
  if (!chips.length || !cards.length) { return; }

  chips.forEach(function (chip) {
    chip.addEventListener('click', function () {
      chips.forEach(function (c) { c.classList.remove('active'); });
      chip.classList.add('active');
      var f = chip.getAttribute('data-filter');
      var n = 0;
      cards.forEach(function (card) {
        var show = f === 'all' || card.getAttribute('data-cat') === f;
        card.style.display = show ? '' : 'none';
        if (show) { n += 1; }
      });
      if (note) { note.textContent = n + ' / ' + cards.length + ' libraries'; }
    });
  });
})();
// 注：部分内容可能由AI生成
