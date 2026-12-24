/* The Arnak mark in the menu, in place of the letter. After personal/extra.js on purpose: an owner who put a letter, a picture or anything else of their own there keeps it. */
(function () {
  'use strict';
  const e = document.querySelector('.mn-brand .mn-lo'); if (!e || e.children.length || !['A', '\u05d0'].includes(e.textContent.trim())) return;
  const own = [getComputedStyle(e), getComputedStyle(e, '::before'), getComputedStyle(e, '::after')]; if (own.some((s, i) => s.backgroundImage !== 'none' || (i && !['none', 'normal'].includes(s.content)))) return;
  e.innerHTML = window.ArnakSetup.glyph; e.classList.add('mn-mark');
})();
