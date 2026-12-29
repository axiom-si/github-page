/* AXIOM site — theme toggle (auto → light → dark) + catalogue filter. */
(function () {
  var root = document.documentElement;
  var KEY = 'axiom-theme';
  var ORDER = ['auto', 'light', 'dark'];
  var current = localStorage.getItem(KEY) || 'auto';

  function apply(state) {
    current = state;
    if (state === 'auto') { root.removeAttribute('data-theme'); }
    else { root.setAttribute('data-theme', state); }
    var btn = document.getElementById('theme-toggle');
    if (btn) {
      btn.setAttribute('aria-label', 'Theme: ' + state);
      btn.setAttribute('title', 'Theme: ' + state);
    }
    localStorage.setItem(KEY, state);
  }
  apply(current);

  window.toggleTheme = function () {
    var i = ORDER.indexOf(current);
    apply(ORDER[(i + 1) % ORDER.length]);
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
