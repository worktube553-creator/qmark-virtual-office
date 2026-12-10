/* js/ui/header.js — الشريط العلوي واللوجو */
import * as core from '../core.js';
const { store, ui, office, $, esc, MONTHS, DAYS, STATUS, ORDER, AVAIL, KIND, STAGE, GOAL, parseISO, fmtDate, fmtDateFull, daysBetween, dueLabel, timeAgo, initials, deptOf, personName, toast, taskChip, statusChip, demoChip, ownerChip } = core;

  /* ================= الهيدر ================= */
  function renderHeader() {
    var s = store.state, c = s.company;
    $('#brandName').textContent = c.name || 'المقر';
    $('#brandSector').textContent = c.sector || '';
    var mark = $('#brandMark');
    if (c.brand && c.brand.logo) {
      mark.innerHTML = '<img alt="شعار" src="' + esc(c.brand.logo) + '">';
    } else {
      mark.textContent = (c.nameEn || 'Q').slice(0, 1).toUpperCase();
    }
    var root = document.documentElement;
    if (c.brand && c.brand.primary) root.style.setProperty('--green', c.brand.primary);
    if (c.brand && c.brand.accent) {
      root.style.setProperty('--gold', c.brand.accent);
      root.style.setProperty('--gold-soft', lighten(c.brand.accent, 0.35));
    }
    $('#navLeads').hidden = (c.goals || []).indexOf('sales') === -1;
    $('#navSettings').hidden = ui.role !== 'owner';
    $('#modeToggle').textContent = ui.mode === '3d' ? 'عرض 2D' : 'عرض 3D';
    $('#modeToggle').classList.remove('is-on');
    var member = store.person(ui.memberId);
    $('#roleToggle').textContent = ui.role === 'owner' ? 'المالك' : ('فريق: ' + (member ? member.name : '—'));
    $('#roleToggle').classList.toggle('is-on', ui.role === 'member');
    Array.prototype.forEach.call($('#nav').querySelectorAll('.nav-btn'), function (b) {
      b.classList.toggle('is-active', b.getAttribute('data-view') === ui.view);
    });
    document.title = c.name + ' — المقر الافتراضي';
  }
  function lighten(hexColor, amt) {
    var h = String(hexColor).replace('#', '');
    if (h.length !== 6) return hexColor;
    var r = parseInt(h.slice(0, 2), 16), g = parseInt(h.slice(2, 4), 16), b = parseInt(h.slice(4, 6), 16);
    r = Math.min(255, Math.round(r + (255 - r) * amt));
    g = Math.min(255, Math.round(g + (255 - g) * amt));
    b = Math.min(255, Math.round(b + (255 - b) * amt));
    return '#' + [r, g, b].map(function (x) { return x.toString(16).padStart(2, '0'); }).join('');
  }

export { renderHeader };

