(function () {
  'use strict';

  var $ = function (sel) { return document.querySelector(sel); };
  var $$ = function (sel) { return Array.prototype.slice.call(document.querySelectorAll(sel)); };
  var esc = function (s) {
    return String(s).replace(/[&<>"']/g, function (c) {
      return ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c];
    });
  };

  var prompts = [
    { id: 'brief', icon: '☀️', title: 'Brief du jour', desc: 'Météo, cours, priorités.', accent: '#FFB547', rgb: '255,181,71',
      text: "Prépare-moi un brief du jour : météo à Sète, cours et devoirs, mails importants et 3 priorités." },
    { id: 'mails', icon: '📬', title: 'Trier mes mails', desc: 'Libellés propres, rien supprimé.', accent: '#FF8A5B', rgb: '255,138,91',
      text: "Trie mes mails : applique des libellés clairs par thème et priorité, sans rien supprimer. Signale-moi ensuite ce qui est vraiment important." },
    { id: 'fiche', icon: '📚', title: 'Fiche + quiz', desc: 'Retiens l’essentiel en 5 questions.', accent: '#57D8A8', rgb: '87,216,168',
      text: "Je vais t'envoyer la photo d'un cours : fais-moi une fiche de révision claire et structurée, puis un quiz de 5 questions une par une." },
    { id: 'plan', icon: '🎯', title: 'Plan de révisions', desc: 'La semaine, découpée et réaliste.', accent: '#8EA8FF', rgb: '142,168,255',
      text: "Aide-moi à organiser mes révisions de la semaine : découpe par matière, garde des pauses et dis-moi par quoi commencer aujourd'hui." },
    { id: 'video', icon: '🎬', title: 'Idée vidéo Omz', desc: 'Un concept + un hook qui accroche.', accent: '#FF7AB8', rgb: '255,122,184',
      text: "Propose-moi 5 idées de vidéos courtes pour la chaîne Omz, avec un hook fort et un titre pour chaque idée." },
    { id: 'explain', icon: '🧠', title: 'Explique simplement', desc: 'Une notion claire, avec un exemple.', accent: '#C6A0FF', rgb: '198,160,255',
      text: "Explique-moi ce point simplement, avec une analogie concrète et un exemple, puis pose-moi une question pour vérifier que j'ai compris : " },
    { id: 'write', icon: '✍️', title: 'Rédige un message', desc: 'Le bon ton, sans y passer 20 min.', accent: '#64C8FF', rgb: '100,200,255',
      text: "Aide-moi à rédiger un message clair et poli pour cette situation : " },
    { id: 'research', icon: '🔎', title: 'Trouve une info fiable', desc: 'Des sources, pas des rumeurs.', accent: '#FFD166', rgb: '255,209,102',
      text: "Cherche une information fiable sur ce sujet et donne-moi les sources : " }
  ];

  var pendingDeleteId = null;
  var toastTimer = null;
  function toast(msg) {
    var el = $('#toast');
    el.textContent = msg;
    el.classList.add('show');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(function () { el.classList.remove('show'); }, 1900);
  }

  function initHeader() {
    var d = new Date();
    var h = d.getHours();
    var hello = h < 6 ? 'Bonne nuit' : (h < 12 ? 'Bonjour' : (h < 18 ? 'Bon après-midi' : 'Bonsoir'));
    $('#greeting').textContent = hello + ', Adam';
    try {
      var date = new Intl.DateTimeFormat('fr-FR', { weekday: 'short', day: 'numeric', month: 'short' }).format(d);
      $('#datePill').textContent = date.replace(/\.$/, '');
    } catch (e) {
      $('#datePill').textContent = d.getDate() + '/' + (d.getMonth() + 1);
    }
  }

  function renderPrompts() {
    $('#promptGrid').innerHTML = prompts.map(function (p) {
      return '<button class="prompt-card" type="button" data-id="' + p.id + '" style="--accent:' + p.accent + ';--rgb:' + p.rgb + '">' +
        '<span class="p-icon">' + p.icon + '</span>' +
        '<h3>' + esc(p.title) + '</h3>' +
        '<p>' + esc(p.desc) + '</p>' +
        '<span class="p-foot">Utiliser <b>→</b></span>' +
      '</button>';
    }).join('');
  }

  var sheet = $('#sheet');
  var backdrop = $('#sheetBackdrop');
  var sheetText = $('#sheetText');

  function openComposer(opts) {
    $('#sheetTitle').textContent = opts.title || 'Demande';
    $('#sheetSubtitle').textContent = opts.subtitle || 'Ajuste le texte avant de l’envoyer.';
    $('#sheetIcon').textContent = opts.icon || '⚡';
    $('#sheetIcon').style.background = 'rgba(' + (opts.rgb || '255,125,45') + ',.15)';
    $('#sheetIcon').style.borderColor = 'rgba(' + (opts.rgb || '255,125,45') + ',.18)';
    sheetText.value = opts.text || '';
    backdrop.classList.add('open');
    sheet.classList.add('open');
    sheet.setAttribute('aria-hidden', 'false');
  }

  function closeComposer() {
    backdrop.classList.remove('open');
    sheet.classList.remove('open');
    sheet.setAttribute('aria-hidden', 'true');
  }

  function openConfirm(id) {
    pendingDeleteId = id;
    $('#confirmBackdrop').classList.add('open');
    $('#confirmDialog').classList.add('open');
  }

  function closeConfirm() {
    pendingDeleteId = null;
    $('#confirmBackdrop').classList.remove('open');
    $('#confirmDialog').classList.remove('open');
  }

  function copyText(text) {
    if (window.TwinNative && window.TwinNative.copy) {
      window.TwinNative.copy(text);
      return Promise.resolve();
    }
    if (navigator.clipboard && navigator.clipboard.writeText) {
      return navigator.clipboard.writeText(text).catch(function () { legacyCopy(text); });
    }
    legacyCopy(text);
    return Promise.resolve();
  }

  function legacyCopy(text) {
    var ta = document.createElement('textarea');
    ta.value = text;
    ta.style.position = 'fixed';
    ta.style.opacity = '0';
    document.body.appendChild(ta);
    ta.select();
    try { document.execCommand('copy'); } catch (e) {}
    document.body.removeChild(ta);
  }

  function sendToTwin(text) {
    if (window.TwinNative && window.TwinNative.whatsapp) {
      window.TwinNative.whatsapp(text);
    } else {
      window.open('https://wa.me/?text=' + encodeURIComponent(text), '_blank');
    }
  }

  function setView(name) {
    $$('.view').forEach(function (v) { v.classList.toggle('active', v.id === 'view-' + name); });
    $$('.nav-btn').forEach(function (b) { b.classList.toggle('active', b.getAttribute('data-view') === name); });
    window.scrollTo({ top: 0, behavior: 'smooth' });
    if (name === 'routines') renderRoutines();
    if (name === 'notes') renderNotes();
  }

  /* ---------------- Rituels ---------------- */
  var ROUTINES = [
    { id: 'matin', title: 'Matin', sub: 'Bien lancer la journée', emoji: '☀️', accent: '#FFB547', rgb: '255,181,71',
      tasks: ['Boire un grand verre d’eau', 'Lire le brief Twin', 'Vérifier l’ENT et les devoirs'] },
    { id: 'revisions', title: 'Révisions', sub: 'Un petit effort à la fois', emoji: '📚', accent: '#57D8A8', rgb: '87,216,168',
      tasks: ['Choisir le chapitre prioritaire', 'Relire la fiche 15 minutes', 'Faire un quiz de 5 questions'] },
    { id: 'soir', title: 'Soir', sub: 'Fermer proprement la journée', emoji: '🌙', accent: '#8EA8FF', rgb: '142,168,255',
      tasks: ['Préparer le sac de demain', 'Noter 3 priorités pour demain', 'Couper les écrans 20 minutes avant'] }
  ];
  var CHECKS_PREFIX = 'tp_checks_v1_';
  var CUSTOM_KEY = 'tp_custom_v1';

  function dateKey() {
    var d = new Date();
    return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0');
  }
  function readJSON(key, fallback) {
    try { var raw = localStorage.getItem(key); return raw ? JSON.parse(raw) : fallback; } catch (e) { return fallback; }
  }
  function writeJSON(key, value) {
    try { localStorage.setItem(key, JSON.stringify(value)); } catch (e) {}
  }
  function getChecks() { return readJSON(CHECKS_PREFIX + dateKey(), {}); }
  function getCustom() { var v = readJSON(CUSTOM_KEY, []); return Array.isArray(v) ? v : []; }

  function tasksFor(r, custom) {
    var base = r.tasks.map(function (text, i) { return { id: r.id + '-p-' + i, text: text, preset: true }; });
    var extra = custom.filter(function (c) { return c.rid === r.id; }).map(function (c) { return { id: c.id, cid: c.id, text: c.text, preset: false }; });
    return base.concat(extra);
  }

  function renderRoutines() {
    var custom = getCustom();
    var checks = getChecks();
    var total = 0;
    var done = 0;
    var html = ROUTINES.map(function (r, idx) {
      var tasks = tasksFor(r, custom);
      var count = tasks.filter(function (t) { return !!checks[t.id]; }).length;
      total += tasks.length;
      done += count;
      var rows = tasks.map(function (t) {
        var del = t.preset ? '' : '<button class="task-del" data-cid="' + t.cid + '" type="button" aria-label="Supprimer">×</button>';
        return '<div class="task ' + (checks[t.id] ? 'done' : '') + '" data-id="' + t.id + '">' +
          '<span class="check"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 12.5l4.2 4.2L19 7"/></svg></span>' +
          '<span class="label">' + esc(t.text) + '</span>' + del + '</div>';
      }).join('');
      return '<section class="routine-card" style="--accent:' + r.accent + ';--rgb:' + r.rgb + ';animation-delay:' + (idx * 55) + 'ms">' +
        '<div class="routine-top"><div class="routine-icon">' + r.emoji + '</div>' +
        '<div class="routine-title"><h3>' + r.title + '</h3><small>' + r.sub + '</small></div>' +
        '<span class="routine-count">' + count + '/' + tasks.length + '</span></div>' +
        '<div class="routine-tasks">' + rows + '</div>' +
        '<form class="add-form" data-routine="' + r.id + '"><input class="add-input" maxlength="90" placeholder="Ajouter une tâche…" aria-label="Ajouter une tâche">' +
        '<button class="add-btn" type="submit" aria-label="Ajouter"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 5v14M5 12h14"/></svg></button></form>' +
      '</section>';
    }).join('');
    $('#routinesContainer').innerHTML = html;
    updateRitual(done, total);
  }

  function updateRitual(done, total) {
    var pct = total ? Math.round((done / total) * 100) : 0;
    $('#ritualBar').style.width = pct + '%';
    $('#ritualPct').textContent = pct + '%';
    $('#ritualCount').textContent = done + ' / ' + total + ' fait' + (done > 1 ? 's' : '');
    var msg;
    var img;
    if (pct === 0) { msg = 'On démarre en douceur.'; img = 'dodo.webp'; }
    else if (pct < 50) { msg = 'Tu es lancé, continue.'; img = 'eclair.webp'; }
    else if (pct < 100) { msg = 'Plus que quelques cases.'; img = 'popcorn.webp'; }
    else { msg = 'Journée maîtrisée ✨'; img = 'rire.webp'; }
    $('#ritualMessage').textContent = msg;
    var m = $('#ritualMascot');
    if (m.getAttribute('src') !== 'stickers/' + img) {
      m.src = 'stickers/' + img;
      m.style.transform = 'scale(1.1) rotate(-4deg)';
      setTimeout(function () { m.style.transform = ''; }, 300);
    }
  }

  /* ---------------- Notes ---------------- */
  var NOTES_KEY = 'tp_notes_v1';
  function getNotes() { var v = readJSON(NOTES_KEY, []); return Array.isArray(v) ? v : []; }

  function fmtDate(ts) {
    var d = new Date(ts);
    var now = new Date();
    var time;
    try { time = new Intl.DateTimeFormat('fr-FR', { hour: '2-digit', minute: '2-digit' }).format(d); }
    catch (e) { time = d.getHours() + ':' + String(d.getMinutes()).padStart(2, '0'); }
    var sameDay = d.toDateString() === now.toDateString();
    if (sameDay) return 'Aujourd’hui, ' + time;
    var y = new Date(now.getTime() - 86400000);
    if (d.toDateString() === y.toDateString()) return 'Hier, ' + time;
    try { return new Intl.DateTimeFormat('fr-FR', { day: 'numeric', month: 'short' }).format(d) + ', ' + time; }
    catch (e) { return d.getDate() + '/' + (d.getMonth() + 1) + ', ' + time; }
  }

  function renderNotes() {
    var notes = getNotes();
    $('#notesCount').textContent = notes.length;
    if (!notes.length) {
      $('#notesList').innerHTML = '<div class="empty"><img src="stickers/call.webp" alt="Twin attend tes notes">' +
        '<strong>Aucune note pour l’instant</strong><span>Capture une idée avant qu’elle s’échappe. Elle reste ici, même sans réseau.</span></div>';
      return;
    }
    $('#notesList').innerHTML = notes.map(function (n, i) {
      return '<article class="note-card" data-id="' + n.id + '" style="animation-delay:' + (Math.min(i, 5) * 40) + 'ms">' +
        '<p class="note-text">' + esc(n.text) + '</p>' +
        '<div class="note-meta"><span class="note-date">' + fmtDate(n.ts) + '</span><div class="note-actions">' +
        '<button class="icon-btn send" data-action="send" type="button" aria-label="Envoyer à Twin"><svg viewBox="0 0 24 24"><path d="M22 2 11 13"/><path d="M22 2l-7 20-4-9-9-4 20-7z"/></svg></button>' +
        '<button class="icon-btn" data-action="copy" type="button" aria-label="Copier"><svg viewBox="0 0 24 24"><rect x="9" y="9" width="11" height="11" rx="2"/><path d="M5 15V5a2 2 0 0 1 2-2h10"/></svg></button>' +
        '<button class="icon-btn danger" data-action="delete" type="button" aria-label="Supprimer"><svg viewBox="0 0 24 24"><path d="M4 7h16M10 11v6M14 11v6M6 7l1 13h10l1-13M9 7V4h6v3"/></svg></button>' +
        '</div></div></article>';
    }).join('');
  }

  function addNote() {
    var ta = $('#noteInput');
    var text = ta.value.trim();
    if (!text) { toast('Écris d’abord une note'); ta.focus(); return; }
    var notes = getNotes();
    notes.unshift({ id: 'n_' + Date.now().toString(36) + Math.random().toString(36).slice(2, 5), text: text, ts: Date.now() });
    writeJSON(NOTES_KEY, notes);
    ta.value = '';
    renderNotes();
    toast('Note ajoutée ✓');
  }

  /* ---------------- Events ---------------- */
  $('#promptGrid').addEventListener('click', function (e) {
    var card = e.target.closest('.prompt-card');
    if (!card) return;
    var p = prompts.filter(function (x) { return x.id === card.getAttribute('data-id'); })[0];
    if (!p) return;
    openComposer({ title: p.title, subtitle: 'Ajuste le texte avant de l’envoyer.', icon: p.icon, text: p.text, rgb: p.rgb });
  });

  $('#sheetClose').addEventListener('click', closeComposer);
  backdrop.addEventListener('click', closeComposer);
  document.addEventListener('keydown', function (e) {
    if (e.key !== 'Escape') return;
    if ($('#confirmDialog').classList.contains('open')) closeConfirm();
    else closeComposer();
  });
  $('#confirmCancel').addEventListener('click', closeConfirm);
  $('#confirmBackdrop').addEventListener('click', closeConfirm);
  $('#confirmDelete').addEventListener('click', function () {
    var id = pendingDeleteId;
    if (!id) { closeConfirm(); return; }
    writeJSON(NOTES_KEY, getNotes().filter(function (n) { return n.id !== id; }));
    closeConfirm();
    renderNotes();
    toast('Note supprimée');
  });

  $('#sheetCopy').addEventListener('click', function () {
    var text = sheetText.value.trim();
    if (!text) { toast('Le texte est vide'); return; }
    copyText(text);
    toast('Demande copiée ✓');
  });

  $('#sheetSend').addEventListener('click', function () {
    var text = sheetText.value.trim();
    if (!text) { toast('Le texte est vide'); return; }
    sendToTwin(text);
    closeComposer();
  });

  $$('.nav-btn').forEach(function (btn) {
    btn.addEventListener('click', function () { setView(btn.getAttribute('data-view')); });
  });

  $('#routinesContainer').addEventListener('click', function (e) {
    var del = e.target.closest('.task-del');
    if (del) {
      e.stopPropagation();
      var cid = del.getAttribute('data-cid');
      writeJSON(CUSTOM_KEY, getCustom().filter(function (c) { return c.id !== cid; }));
      var checks = getChecks();
      delete checks[cid];
      writeJSON(CHECKS_PREFIX + dateKey(), checks);
      renderRoutines();
      toast('Tâche supprimée');
      return;
    }
    var task = e.target.closest('.task');
    if (!task) return;
    var id = task.getAttribute('data-id');
    var chk = getChecks();
    if (chk[id]) { delete chk[id]; } else { chk[id] = true; }
    writeJSON(CHECKS_PREFIX + dateKey(), chk);
    renderRoutines();
  });

  $('#routinesContainer').addEventListener('submit', function (e) {
    if (!e.target.classList.contains('add-form')) return;
    e.preventDefault();
    var form = e.target;
    var input = form.querySelector('.add-input');
    var text = input.value.trim();
    if (!text) { input.focus(); return; }
    var custom = getCustom();
    custom.push({ id: 'c_' + Date.now().toString(36) + Math.random().toString(36).slice(2, 5), rid: form.getAttribute('data-routine'), text: text });
    writeJSON(CUSTOM_KEY, custom);
    renderRoutines();
    toast('Tâche ajoutée ✓');
  });

  $('#addNote').addEventListener('click', addNote);
  $('#noteInput').addEventListener('keydown', function (e) {
    if (e.key === 'Enter' && (e.ctrlKey || e.metaKey)) { e.preventDefault(); addNote(); }
  });

  $('#notesList').addEventListener('click', function (e) {
    var btn = e.target.closest('[data-action]');
    if (!btn) return;
    var card = btn.closest('.note-card');
    var id = card.getAttribute('data-id');
    var notes = getNotes();
    var note = notes.filter(function (n) { return n.id === id; })[0];
    if (!note) return;
    var action = btn.getAttribute('data-action');
    if (action === 'delete') {
      openConfirm(id);
    } else if (action === 'copy') {
      copyText(note.text).then(function () { toast('Note copiée ✓'); });
    } else if (action === 'send') {
      openComposer({ title: 'Envoyer cette note', subtitle: 'Ajoute un mot si besoin, puis envoie-la à Twin.', icon: '📝', text: note.text, rgb: '255,107,26' });
    }
  });

  initHeader();
  renderPrompts();
  renderRoutines();
  renderNotes();
})();
