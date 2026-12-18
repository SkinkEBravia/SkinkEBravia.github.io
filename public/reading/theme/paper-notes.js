/* ==========================================================================
   SkinkEBravia Paper Reader — Block Notes & Foldable Outline
   1. Every content block (theorem-style box, proof, figure, algorithm,
      paragraph) is addressable by its id: LaTeXML's own ids, plus baked-in
      ids for proofs. A block URL is simply  <reader>#<block-id>.
   2. A block can be taken down as a note. The note stores a pointer to the
      block (its id and section path), never a copy of the text, plus a
      "variation": the reader's own restatement, rendered with KaTeX
      ($...$ inline, $$...$$ display).
   3. A side panel lists notes grouped by chapter / section; clicking a note
      scrolls the reader to the block.
   4. The outline rail folds per entry and as a whole.
   Storage: localStorage of this browser, with JSON export / import.
   Committed notes: <meta name="sk-notes-src"> may point at an exported JSON
   file in the repo. Each committed note is merged once per version, so a
   note deleted in the browser stays deleted until the file changes it.
   ========================================================================== */

(() => {
  'use strict';

  const PAPER = document.querySelector('meta[name="sk-paper-id"]')?.content ?? location.pathname;
  const NOTES_KEY = `sk-notes:v1:${PAPER}`;
  const TOC_KEY = `sk-toc:v1:${PAPER}`;
  const SEED_KEY = `sk-notes-seen:v1:${PAPER}`;
  const BLOCK_SEL = '.ltx_theorem, .ltx_proof, figure.ltx_figure, figure.ltx_float, .ltx_para';
  const SECTION_SEL = 'section.ltx_section, section.ltx_appendix, section.ltx_subsection, section.ltx_subsubsection, section.ltx_paragraph, section.ltx_bibliography';
  const GROUP_CLASSES = ['ltx_section', 'ltx_appendix', 'ltx_subsection', 'ltx_subsubsection'];
  const reduceMotion = matchMedia('(prefers-reduced-motion: reduce)');
  const hoverable = matchMedia('(hover: hover) and (pointer: fine)');

  // Optional adapter for a reader split over several static documents.
  // Standalone papers keep the same storage keys, block ids and navigation.
  const parts = window.__skReaderParts;
  const noteKey = (id) => parts ? parts.key(id) : id;
  const findBlock = (key) => parts ? parts.find(key) : document.getElementById(key);

  let article;
  let store = { v: 1, paper: PAPER, notes: [] };
  let storageOk = true;

  /* ------------------------------------------------------------ utilities */
  const el = (tag, cls, text) => {
    const n = document.createElement(tag);
    if (cls) n.className = cls;
    if (text != null) n.textContent = text;
    return n;
  };
  const pad = (n, w = 2) => String(n).padStart(w, '0');
  const squash = (s) => s.replace(/\s+/g, ' ').trim();

  function mathTex(mathEl) {
    const ann = mathEl.querySelector('annotation[encoding="application/x-tex"]');
    return squash((ann ? ann.textContent : mathEl.getAttribute('alttext')) ?? '')
      .replace(/^\\displaystyle(?:\s+|(?=[^a-zA-Z]))/, '');
  }

  /** Text of a node with MathML replaced by $TeX$, skipping injected UI. */
  function texText(node, limit = Infinity) {
    let out = '';
    const walk = (n) => {
      if (out.length > limit) return;
      if (n.nodeType === Node.TEXT_NODE) { out += n.nodeValue; return; }
      if (n.nodeType !== Node.ELEMENT_NODE) return;
      if (n.matches('.sk-eq-copy, .ltx_note_outer, .ltx_tag_equation, .sk-ui, script, style')) return;
      if (n.localName === 'math') { out += ` $${mathTex(n)}$ `; return; }
      if (n.localName === 'br') { out += ' '; return; }
      for (const c of n.childNodes) walk(c);
    };
    walk(node);
    out = squash(out).replace(/\s+([.,;:)])/g, '$1');
    if (out.length > limit) {
      // Cut on a word boundary that is not inside $...$
      let cut = 0;
      let inMath = false;
      for (let i = 0; i < out.length && i <= limit; i++) {
        if (out[i] === '$') inMath = !inMath;
        if (!inMath && out[i] === ' ') cut = i;
      }
      out = `${out.slice(0, cut || limit).replace(/[,;:]$/, '')} …`;
    }
    return out;
  }

  /** Render user / derived text with KaTeX auto-render; text is never parsed as HTML. */
  function renderRich(target, text, { dimSeparators = false } = {}) {
    target.textContent = text;
    if (window.renderMathInElement) {
      window.renderMathInElement(target, {
        delimiters: [
          { left: '$$', right: '$$', display: true },
          { left: '\\[', right: '\\]', display: true },
          { left: '$', right: '$', display: false },
          { left: '\\(', right: '\\)', display: false },
        ],
        throwOnError: false,
        strict: 'ignore',
        output: 'htmlAndMathml',
      });
    }
    if (dimSeparators) {
      const walker = document.createTreeWalker(target, NodeFilter.SHOW_TEXT);
      const hits = [];
      while (walker.nextNode()) {
        const t = walker.currentNode;
        if (!t.parentElement.closest('.katex') && t.nodeValue.includes('::')) hits.push(t);
      }
      for (const t of hits) {
        const frag = document.createDocumentFragment();
        t.nodeValue.split('::').forEach((part, i) => {
          if (i) frag.append(el('span', 'sk-sep', '::'));
          frag.append(part);
        });
        t.replaceWith(frag);
      }
    }
    return target;
  }

  /* --------------------------------------------------------------- blocks */
  function blockOf(node) {
    if (parts) return parts.blockOf(node);
    let found = null;
    for (let n = node instanceof Element ? node : node?.parentElement; n && n !== article; n = n.parentElement) {
      if (n.matches(BLOCK_SEL) && n.id) found = n;
    }
    return found && found.closest(SECTION_SEL) ? found : null;
  }

  function sectionInfo(sec) {
    const title = sec.querySelector(':scope > .ltx_title');
    const tag = title?.querySelector('.ltx_tag');
    const tagText = tag ? squash(tag.textContent).replace(/^Appendix\s+/, '') : '';
    let titleText = '';
    if (title) {
      const clone = title.cloneNode(true);
      clone.querySelector('.ltx_tag')?.remove();
      titleText = texText(clone);
    }
    const level = GROUP_CLASSES.find((c) => sec.classList.contains(c)) ?? (sec.classList.contains('ltx_paragraph') ? 'ltx_paragraph' : 'other');
    return { id: sec.id, level: level.replace('ltx_', ''), tag: tagText, title: titleText };
  }

  function pathOf(block) {
    if (parts) return parts.pathOf(block);
    const path = [];
    for (let s = block.closest(SECTION_SEL); s; s = s.parentElement.closest(SECTION_SEL)) path.unshift(sectionInfo(s));
    return path;
  }

  /** Kind + title for a block, derived live from the document. */
  function describe(block) {
    if (parts) return parts.describe(block, texText);
    if (block.matches('.ltx_theorem')) {
      const h = block.querySelector(':scope > .ltx_title');
      const tag = squash(h?.querySelector('.ltx_tag')?.textContent ?? 'Box');
      let rest = '';
      if (h) {
        const c = h.cloneNode(true);
        c.querySelector('.ltx_tag')?.remove();
        rest = texText(c).replace(/^\((.*)\)\.?$/, '$1');
      }
      return { kind: tag, title: rest || texText(block.querySelector('.ltx_para') ?? block, 90) };
    }
    if (block.matches('.ltx_proof')) {
      return { kind: 'Proof', title: texText(block.querySelector('.ltx_para') ?? block, 90) };
    }
    if (block.matches('figure')) {
      const cap = block.querySelector('.ltx_caption');
      const tag = squash(cap?.querySelector('.ltx_tag')?.textContent ?? 'Figure').replace(/[:.]$/, '');
      let text = '';
      if (cap) {
        const c = cap.cloneNode(true);
        c.querySelector('.ltx_tag')?.remove();
        text = texText(c, 90);
      }
      return { kind: tag, title: text };
    }
    return { kind: 'Paragraph', title: texText(block, 110) };
  }

  /* -------------------------------------------------------------- storage */
  function load() {
    try {
      const raw = localStorage.getItem(NOTES_KEY);
      const parsed = raw ? JSON.parse(raw) : null;
      if (parsed && Array.isArray(parsed.notes)) store = { v: 1, paper: PAPER, notes: parsed.notes };
    } catch {
      storageOk = false;
    }
  }

  function save() {
    try {
      localStorage.setItem(NOTES_KEY, JSON.stringify(store));
      storageOk = true;
    } catch {
      storageOk = false;
    }
  }

  const noteFor = (id) => store.notes.find((n) => n.block === id);

  function upsert(block, variation) {
    const now = new Date().toISOString();
    const d = describe(block);
    const existing = noteFor(noteKey(block.id));
    const record = {
      block: noteKey(block.id),
      variation,
      label: { kind: d.kind, title: d.title },
      path: pathOf(block),
      created: existing?.created ?? now,
      updated: now,
    };
    if (existing) Object.assign(existing, record);
    else store.notes.push(record);
    save();
  }

  function remove(id) {
    store.notes = store.notes.filter((n) => n.block !== id);
    save();
  }

  // Keep the selected passage in view during panel transitions. Stop as soon
  // as the reader scrolls or begins another action.
  let pin, release;
  const unpin = () => { pin?.disconnect(); pin = null; clearTimeout(release); };
  function remember(id) {
    unpin();
    if (!article || !ui.panel || !window.ResizeObserver) return;
    const rect = article.getBoundingClientRect();
    const point = document.elementFromPoint(rect.left + rect.width / 2, innerHeight * 0.38);
    const node = (id && document.getElementById(id)) || blockOf(point) || point?.closest('h2, h3, h4, figure');
    if (!node || !article.contains(node)) return;
    const r = node.getBoundingClientRect();
    const top = r.top < 0 || r.top >= innerHeight ? Math.max(60, (innerHeight - r.height) / 2) : r.top;
    pin = new ResizeObserver(() => {
      const shift = node.getBoundingClientRect().top - top;
      if (Math.abs(shift) > 1) scrollBy({ top: shift, behavior: 'instant' });
    });
    pin.observe(article);
    release = setTimeout(unpin, 950);
  }

  /* -------------------------------------------------------- outline folds */
  function setupOutline() {
    const rail = document.querySelector('.ltx_page_navbar');
    const toc = rail?.querySelector('.ltx_TOC');
    if (!toc) return;

    let state = {};
    try { state = JSON.parse(localStorage.getItem(TOC_KEY) ?? '{}') ?? {}; } catch { state = {}; }
    const persist = () => { try { localStorage.setItem(TOC_KEY, JSON.stringify(state)); } catch { /* ignore */ } };

    const entries = [];
    toc.querySelectorAll('li.ltx_tocentry').forEach((li, i) => {
      const sub = li.querySelector(':scope > ol.ltx_toclist');
      const link = li.querySelector(':scope > a');
      if (!sub || !link) return;
      const key = li.dataset.foldKey || link.getAttribute('href');
      const topLevel = !li.parentElement.closest('li.ltx_tocentry');
      if (!sub.id) sub.id = `sk-toc-sub-${i}`;
      const btn = el('button', 'sk-fold sk-ui');
      btn.type = 'button';
      btn.setAttribute('aria-controls', sub.id);
      btn.setAttribute('aria-label', `Fold ${squash(link.textContent)}`);
      li.classList.add('sk-has-sub');
      li.prepend(btn);
      const apply = (open) => {
        li.classList.toggle('is-folded', !open);
        btn.setAttribute('aria-expanded', String(open));
      };
      apply(state[key] ?? (parts ? parts.initialFold(li, topLevel) : topLevel));
      btn.addEventListener('click', () => {
        const open = li.classList.contains('is-folded');
        apply(open);
        state[key] = open;
        persist();
      });
      entries.push({ key, apply });
    });

    const head = el('div', 'sk-toc-head sk-ui');
    head.append(el('span', 'sk-toc-title', 'Contents'));
    const all = el('span', 'sk-toc-all');
    for (const [label, open] of [['Unfold all', true], ['Fold all', false]]) {
      const b = el('button', 'sk-textbtn', label);
      b.type = 'button';
      b.addEventListener('click', () => {
        for (const e of entries) { e.apply(open); state[e.key] = open; }
        persist();
      });
      all.append(b);
    }
    head.append(all);
    toc.prepend(head);

    // Fold the whole rail
    const railBtn = el('button', 'sk-rail-toggle sk-ui');
    railBtn.type = 'button';
    const setRail = (collapsed) => {
      if (document.body.classList.contains('sk-rail-collapsed') !== collapsed) remember();
      document.body.classList.toggle('sk-rail-collapsed', collapsed);
      railBtn.setAttribute('aria-expanded', String(!collapsed));
      railBtn.textContent = collapsed ? 'Outline ›' : '‹ Hide outline';
      railBtn.setAttribute('aria-label', collapsed ? 'Show outline' : 'Hide outline');
    };
    setRail(state.__rail === 'collapsed');
    railBtn.addEventListener('click', () => {
      const collapsed = !document.body.classList.contains('sk-rail-collapsed');
      setRail(collapsed);
      state.__rail = collapsed ? 'collapsed' : 'open';
      persist();
    });
    rail.prepend(railBtn);
  }

  /* ---------------------------------------------------------------- panel */
  const ui = {};
  let editing = null; // block id being edited
  let showOriginals = false;

  function buildPanel() {
    ui.toggle = el('button', 'sk-notes-toggle sk-ui');
    ui.toggle.type = 'button';
    ui.toggle.setAttribute('aria-controls', 'sk-notes');
    ui.toggle.setAttribute('aria-expanded', 'false');
    ui.toggle.addEventListener('click', () => setOpen(!document.body.classList.contains('sk-notes-open')));

    ui.panel = el('aside', 'sk-notes sk-ui');
    ui.panel.id = 'sk-notes';
    ui.panel.setAttribute('aria-label', 'Block notes');

    const head = el('header', 'sk-notes-head');
    const titleRow = el('div', 'sk-notes-row');
    ui.title = el('h2', 'sk-notes-title', 'Notes');
    const close = el('button', 'sk-textbtn', 'Close');
    close.type = 'button';
    close.addEventListener('click', () => setOpen(false));
    titleRow.append(ui.title, close);

    const tools = el('div', 'sk-notes-row sk-notes-tools');
    ui.origBtn = el('button', 'sk-textbtn', 'Show originals');
    ui.origBtn.type = 'button';
    ui.origBtn.setAttribute('aria-pressed', 'false');
    ui.origBtn.addEventListener('click', () => {
      showOriginals = !showOriginals;
      ui.origBtn.setAttribute('aria-pressed', String(showOriginals));
      ui.origBtn.textContent = showOriginals ? 'Hide originals' : 'Show originals';
      renderList();
    });
    const exp = el('button', 'sk-textbtn', 'Export');
    exp.type = 'button';
    exp.addEventListener('click', exportNotes);
    const imp = el('button', 'sk-textbtn', 'Import');
    imp.type = 'button';
    ui.file = el('input');
    ui.file.type = 'file';
    ui.file.accept = 'application/json,.json';
    ui.file.hidden = true;
    ui.file.addEventListener('change', importNotes);
    imp.addEventListener('click', () => ui.file.click());
    const foldAll = el('button', 'sk-textbtn', 'Fold all');
    foldAll.type = 'button';
    foldAll.addEventListener('click', () => {
      const groups = ui.list.querySelectorAll('details');
      const anyOpen = [...groups].some((d) => d.open);
      groups.forEach((d) => { d.open = !anyOpen; });
      foldAll.textContent = anyOpen ? 'Unfold all' : 'Fold all';
    });
    ui.foldAll = foldAll;
    tools.append(ui.origBtn, foldAll, exp, imp, ui.file);
    head.append(titleRow, tools);

    ui.status = el('p', 'sk-notes-status');
    ui.status.setAttribute('role', 'status');
    ui.editor = el('section', 'sk-editor');
    ui.editor.hidden = true;
    ui.list = el('div', 'sk-notes-list');

    const foot = el('footer', 'sk-notes-foot',
      'Notes live in this browser’s local storage, keyed to block ids. Export keeps a JSON copy; Import merges one back.');

    const body = el('div', 'sk-notes-body');
    body.append(ui.status, ui.editor, ui.list, foot);
    ui.panel.append(head, body);
    document.body.append(ui.panel, ui.toggle);

    // Hover / tap affordance on blocks
    ui.add = el('button', 'sk-add sk-ui');
    ui.add.type = 'button';
    ui.add.hidden = true;
    ui.add.addEventListener('click', (ev) => {
      ev.stopPropagation();
      if (ui.add.dataset.block) openEditor(ui.add.dataset.block);
    });
    document.body.append(ui.add);

    document.addEventListener('keydown', (ev) => {
      if (ev.key !== 'Escape') return;
      if (!ui.editor.hidden && ui.panel.contains(document.activeElement)) closeEditor();
      else if (document.body.classList.contains('sk-notes-open')) setOpen(false);
    });
  }

  function updateCount() {
    const n = store.notes.length;
    ui.toggle.textContent = `Notes · ${pad(n)}`;
    ui.title.textContent = `Notes (${pad(n)})`;
  }

  function setOpen(open) {
    if (document.body.classList.contains('sk-notes-open') !== open && innerWidth >= 1200) remember(editing);
    document.body.classList.toggle('sk-notes-open', open);
    ui.toggle.setAttribute('aria-expanded', String(open));
    ui.panel.inert = !open;
    if (open) renderList();
  }

  function flashStatus(msg) {
    ui.status.textContent = msg;
    clearTimeout(flashStatus.t);
    flashStatus.t = setTimeout(() => { ui.status.textContent = storageOk ? '' : 'Local storage is unavailable: notes will not persist.'; }, 4000);
  }

  /* --------------------------------------------------------------- editor */
  function openEditor(id) {
    const block = document.getElementById(id);
    if (!block) return;
    editing = id;
    ui.add.hidden = true;
    const note = noteFor(noteKey(id));
    const d = describe(block);
    const ed = ui.editor;
    ed.replaceChildren();

    const meta = el('p', 'sk-card-meta');
    meta.append(el('span', 'sk-kind', d.kind), el('span', 'sk-ref', `#${id}`));
    const title = renderRich(el('p', 'sk-card-title'), d.title);
    const label = el('label', 'sk-field-label', 'Variation');
    label.htmlFor = 'sk-variation';
    const field = el('textarea', 'sk-field');
    field.id = 'sk-variation';
    field.rows = 3;
    field.spellcheck = false;
    field.placeholder = 'Your restatement, e.g. $z \\in \\mathbb R^d$ :: objects being generated';
    field.value = note?.variation ?? '';
    const preview = el('div', 'sk-preview');
    preview.setAttribute('aria-live', 'polite');
    const paint = () => {
      if (field.value.trim()) renderRich(preview, field.value, { dimSeparators: true });
      else preview.replaceChildren(el('span', 'sk-muted', 'Preview'));
    };
    let raf = 0;
    field.addEventListener('input', () => { cancelAnimationFrame(raf); raf = requestAnimationFrame(paint); });
    paint();

    const actions = el('div', 'sk-editor-actions');
    const saveBtn = el('button', 'sk-btn sk-btn-primary', note ? 'Save' : 'Take down');
    saveBtn.type = 'button';
    const commit = () => {
      upsert(block, field.value.trim());
      markNoted();
      closeEditor();
      renderList();
      flashStatus(note ? 'Note updated.' : 'Block taken down.');
    };
    saveBtn.addEventListener('click', commit);
    field.addEventListener('keydown', (ev) => {
      if (ev.key === 'Enter' && (ev.metaKey || ev.ctrlKey)) { ev.preventDefault(); commit(); }
    });
    const cancel = el('button', 'sk-btn', 'Cancel');
    cancel.type = 'button';
    cancel.addEventListener('click', closeEditor);
    actions.append(saveBtn, cancel);
    if (note) {
      const del = el('button', 'sk-btn sk-btn-danger', 'Delete');
      del.type = 'button';
      del.addEventListener('click', () => {
        if (!del.dataset.armed) {
          del.dataset.armed = '1';
          del.textContent = 'Confirm delete';
          return;
        }
        remove(noteKey(id));
        markNoted();
        closeEditor();
        renderList();
        flashStatus('Note deleted.');
      });
      actions.append(del);
    }
    const hint = el('p', 'sk-hint', 'Math in $…$ or $$…$$. Ctrl/⌘ + Enter saves.');

    ed.append(el('p', 'sk-editor-label', note ? 'Edit note' : 'New note'), meta, title, label, field, preview, actions, hint);
    ed.hidden = false;
    setOpen(true);
    ed.scrollIntoView({ block: 'nearest' });
    field.focus({ preventScroll: true });
  }

  function closeEditor() {
    editing = null;
    ui.editor.hidden = true;
    ui.editor.replaceChildren();
  }

  /* ----------------------------------------------------------------- list */
  function docOrder(a, b) {
    if (parts) return parts.compare(a, b);
    const ea = document.getElementById(a.block);
    const eb = document.getElementById(b.block);
    if (!ea || !eb) return ea ? -1 : eb ? 1 : 0;
    return ea.compareDocumentPosition(eb) & Node.DOCUMENT_POSITION_FOLLOWING ? -1 : 1;
  }

  function groupTitle(info) {
    const t = el('span', 'sk-group-title');
    if (info.tag) t.append(el('span', 'sk-group-tag', info.tag));
    t.append(renderRich(el('span', 'sk-group-name'), info.title || info.id));
    return t;
  }

  function renderList() {
    updateCount();
    if (!document.body.classList.contains('sk-notes-open')) return;
    const openState = new Map([...ui.list.querySelectorAll('details[data-sec]')].map((d) => [d.dataset.sec, d.open]));
    ui.list.replaceChildren();

    if (!store.notes.length) {
      const empty = el('div', 'sk-empty');
      empty.append(
        el('p', 'sk-empty-title', 'No notes yet.'),
        el('p', 'sk-muted', hoverable.matches
          ? 'Hover a block in the text and press + Note.'
          : 'Tap a block in the text, then press + Note.'),
      );
      ui.list.append(empty);
      return;
    }

    const notes = [...store.notes].sort(docOrder);
    const top = new Map(); // chapter id -> { info, el, subs: Map }
    const orphans = [];
    let index = 0;

    for (const note of notes) {
      const block = findBlock(note.block);
      const path = (block ? pathOf(block) : note.path ?? []).filter((p) => p && typeof p.id === 'string' && GROUP_CLASSES.includes(`ltx_${p.level}`));
      if ((!block && !parts?.other(note.block)) || !path.length) { orphans.push(note); continue; }
      const [chapter, sub, subsub] = path;
      if (!top.has(chapter.id)) top.set(chapter.id, { info: chapter, items: [], subs: new Map() });
      let bucket = top.get(chapter.id);
      for (const level of [sub, subsub]) {
        if (!level) break;
        if (!bucket.subs.has(level.id)) bucket.subs.set(level.id, { info: level, items: [], subs: new Map() });
        bucket = bucket.subs.get(level.id);
      }
      bucket.items.push({ note, block, n: ++index });
    }

    const count = (b) => b.items.length + [...b.subs.values()].reduce((s, x) => s + count(x), 0);
    const draw = (bucket, depth) => {
      const det = el('details', `sk-group sk-depth-${depth}`);
      det.dataset.sec = bucket.info.id;
      det.open = openState.get(bucket.info.id) ?? true;
      const sum = el('summary', 'sk-group-head');
      sum.append(groupTitle(bucket.info), el('span', 'sk-group-count', pad(count(bucket))));
      det.append(sum);
      for (const item of bucket.items) det.append(card(item));
      for (const s of bucket.subs.values()) det.append(draw(s, depth + 1));
      return det;
    };
    for (const chapter of top.values()) ui.list.append(draw(chapter, 0));

    if (orphans.length) {
      const det = el('details', 'sk-group sk-depth-0');
      det.open = true;
      const sum = el('summary', 'sk-group-head');
      sum.append(el('span', 'sk-group-title', 'Not found in this edition'), el('span', 'sk-group-count', pad(orphans.length)));
      det.append(sum);
      for (const note of orphans) det.append(card({ note, block: null, n: ++index }));
      ui.list.append(det);
    }
  }

  function card({ note, block, n }) {
    const c = el('article', 'sk-card');
    c.dataset.block = note.block;
    const d = block ? describe(block) : note.label ?? { kind: 'Block', title: '' };
    const paraSec = block ? pathOf(block).find((p) => p.level === 'paragraph') : null;

    const meta = el('p', 'sk-card-meta');
    meta.append(el('span', 'sk-idx', pad(n, 3)), el('span', 'sk-kind', d.kind));
    if (paraSec) meta.append(el('span', 'sk-para', paraSec.title.replace(/\.$/, '')));
    const go = el('a', 'sk-card-go');
    const remote = !block && parts?.other(note.block);
    go.href = remote || `#${block?.id ?? note.block}`;
    go.append(renderRich(el('span', 'sk-card-title'), d.title || `#${note.block}`));
    if (!remote) go.addEventListener('click', (ev) => {
      ev.preventDefault();
      if (block) jumpTo(block);
    });

    // No variation: the block itself stands in for it.
    const hasVariation = Boolean(note.variation?.trim());
    let v;
    if (hasVariation) v = renderRich(el('div', 'sk-variation'), note.variation, { dimSeparators: true });
    else if (block) v = original(block);
    else if (remote) v = parts.preview(note.block, original);
    else v = el('div', 'sk-variation sk-muted', 'No variation.');

    const foot = el('div', 'sk-card-foot');
    foot.append(el('span', 'sk-ref', `#${note.block}`));
    if (block) {
      const edit = el('button', 'sk-textbtn', 'Edit');
      edit.type = 'button';
      edit.addEventListener('click', () => openEditor(block.id));
      foot.append(edit);
    } else if (remote) {
      const edit = el('a', 'sk-textbtn', 'Edit');
      edit.href = parts.other(note.block, true);
      foot.append(edit);
    } else {
      const del = el('button', 'sk-textbtn', 'Delete');
      del.type = 'button';
      del.addEventListener('click', () => { remove(note.block); renderList(); markNoted(); });
      foot.append(del);
    }

    c.append(meta, go, v);
    if (showOriginals && hasVariation) {
      if (block) c.append(original(block));
      else if (remote) c.append(parts.preview(note.block, original));
    }
    c.append(foot);
    return c;
  }

  /** Live copy of the block from the page (not stored). */
  function original(block) {
    const box = el('div', 'sk-original');
    const clone = block.cloneNode(true);
    clone.querySelectorAll('.sk-eq-copy, .sk-ui').forEach((x) => x.remove());
    clone.classList.remove('sk-noted', 'sk-flash');
    [clone, ...clone.querySelectorAll('[id]')].forEach((x) => x.removeAttribute('id'));
    clone.querySelectorAll('[aria-labelledby], [aria-describedby], [for]').forEach((x) => {
      x.removeAttribute('aria-labelledby'); x.removeAttribute('aria-describedby'); x.removeAttribute('for');
    });
    box.append(clone);
    return box;
  }

  /* ----------------------------------------------------------- navigation */
  function jumpTo(block, { updateHash = true } = {}) {
    if (!hoverable.matches || innerWidth < 900) setOpen(false);
    block.scrollIntoView({ behavior: reduceMotion.matches ? 'auto' : 'smooth', block: block.offsetHeight < innerHeight * 0.7 ? 'center' : 'start' });
    // Images above the target may still be loading and shift it: settle once more.
    clearTimeout(jumpTo.settle);
    jumpTo.settle = setTimeout(() => {
      const r = block.getBoundingClientRect();
      if (r.top < 0 || r.top > innerHeight * 0.5) block.scrollIntoView({ block: r.height < innerHeight * 0.7 ? 'center' : 'start' });
    }, 900);
    if (updateHash) history.replaceState(null, '', `#${block.id}`);
    block.classList.remove('sk-flash');
    void block.offsetWidth;
    block.classList.add('sk-flash');
    clearTimeout(block._skFlash);
    block._skFlash = setTimeout(() => block.classList.remove('sk-flash'), 1400);
  }

  function markNoted() {
    const ids = new Set(store.notes.map((n) => n.block));
    article.querySelectorAll('.sk-noted').forEach((b) => { if (!ids.has(noteKey(b.id))) b.classList.remove('sk-noted'); });
    for (const id of ids) findBlock(id)?.classList.add('sk-noted');
    updateCount();
  }

  /* -------------------------------------------------------- add affordance */
  let current = null;
  let hideTimer = 0;

  function placeAdd(block) {
    current = block;
    clearTimeout(hideTimer);
    const noted = Boolean(noteFor(noteKey(block.id)));
    ui.add.textContent = noted ? 'Edit note' : '+ Note';
    ui.add.dataset.block = block.id;
    ui.add.classList.toggle('is-noted', noted);
    ui.add.setAttribute('aria-label', `${noted ? 'Edit note on' : 'Take down'} ${describe(block).kind} (#${block.id})`);
    ui.add.hidden = false;
    const r = block.getBoundingClientRect();
    const w = ui.add.offsetWidth;
    const gutter = r.left;
    const x = gutter >= w + 20 ? r.left - w - 14 : r.right - w;
    let y = gutter >= w + 20 ? r.top : r.top - ui.add.offsetHeight - 2;
    if (parts) y = Math.max(y, innerWidth <= 1080 ? 54 : 4);
    ui.add.style.left = `${Math.max(4, x + scrollX)}px`;
    ui.add.style.top = `${Math.max(4, y + scrollY)}px`;
  }

  function hideAdd(delay = 450) {
    clearTimeout(hideTimer);
    hideTimer = setTimeout(() => { ui.add.hidden = true; current = null; }, delay);
  }

  function setupAffordance() {
    article.addEventListener('pointermove', (ev) => {
      if (ev.pointerType !== 'mouse') return;
      const b = blockOf(ev.target);
      if (b) { if (b !== current || ui.add.hidden) placeAdd(b); else clearTimeout(hideTimer); }
      else hideAdd();
    });
    article.addEventListener('pointerleave', (ev) => { if (ev.pointerType === 'mouse') hideAdd(); });
    ui.add.addEventListener('pointerenter', () => clearTimeout(hideTimer));
    ui.add.addEventListener('pointerleave', () => hideAdd());

    // Touch / pen: tap a block to reveal its button
    article.addEventListener('click', (ev) => {
      if (hoverable.matches) return;
      if (ev.target.closest('a, button, input, textarea, summary')) return;
      if (String(getSelection() ?? '').length) return;
      const b = blockOf(ev.target);
      if (b) placeAdd(b);
      else ui.add.hidden = true;
    });

    // Keyboard: focus a block via its hash, then press the floating button
    addEventListener('resize', () => { if (current && !ui.add.hidden) placeAdd(current); });
  }

  /* ---------------------------------------------------- export / import */
  function exportNotes() {
    const data = JSON.stringify({ ...store, exported: new Date().toISOString(), source: location.origin + location.pathname }, null, 2);
    const url = URL.createObjectURL(new Blob([data], { type: 'application/json' }));
    const a = el('a');
    a.href = url;
    a.download = `notes-${PAPER.replace(/[^\w.-]+/g, '_')}-${new Date().toISOString().slice(0, 10)}.json`;
    document.body.append(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
    flashStatus(`Exported ${store.notes.length} notes.`);
  }

  async function importNotes() {
    const file = ui.file.files?.[0];
    ui.file.value = '';
    if (!file) return;
    try {
      const data = JSON.parse(await file.text());
      if (!data || !Array.isArray(data.notes)) throw new Error('No notes array');
      if (data.paper && data.paper !== PAPER) throw new Error(`File is for ${data.paper}`);
      let added = 0;
      let updated = 0;
      for (const n of data.notes) {
        if (!n || typeof n.block !== 'string') continue;
        const clean = {
          block: n.block,
          variation: String(n.variation ?? ''),
          label: n.label && typeof n.label === 'object' ? { kind: String(n.label.kind ?? ''), title: String(n.label.title ?? '') } : undefined,
          path: Array.isArray(n.path) ? n.path : [],
          created: String(n.created ?? n.updated ?? new Date().toISOString()),
          updated: String(n.updated ?? new Date().toISOString()),
        };
        const mine = noteFor(clean.block);
        if (!mine) { store.notes.push(clean); added++; }
        else if (clean.updated > mine.updated) { Object.assign(mine, clean); updated++; }
      }
      save();
      markNoted();
      renderList();
      flashStatus(`Imported: ${added} new, ${updated} updated.`);
    } catch (err) {
      flashStatus(`Import failed: ${err.message}`);
    }
  }

  /* ------------------------------------------------------ committed notes */
  async function mergeCommitted() {
    const src = document.querySelector('meta[name="sk-notes-src"]')?.content;
    if (!src || location.protocol === 'file:') return;
    let data;
    try {
      const res = await fetch(new URL(src, location.href), { cache: 'no-cache' });
      if (!res.ok) return;
      data = await res.json();
    } catch { return; }
    if (!data || !Array.isArray(data.notes) || (data.paper && data.paper !== PAPER)) return;
    let seen;
    try { seen = JSON.parse(localStorage.getItem(SEED_KEY) ?? '{}') ?? {}; } catch { seen = {}; }
    let changed = false;
    for (const n of data.notes) {
      if (!n || typeof n.block !== 'string') continue;
      const version = String(n.updated ?? '');
      if (seen[n.block] === version) continue;
      seen[n.block] = version;
      const mine = noteFor(n.block);
      if (mine && mine.updated >= version) continue;
      const clean = {
        block: n.block,
        variation: String(n.variation ?? ''),
        label: n.label && typeof n.label === 'object' ? { kind: String(n.label.kind ?? ''), title: String(n.label.title ?? '') } : undefined,
        path: Array.isArray(n.path) ? n.path : [],
        created: String(n.created ?? version),
        updated: version,
      };
      if (mine) Object.assign(mine, clean);
      else store.notes.push(clean);
      changed = true;
    }
    try { localStorage.setItem(SEED_KEY, JSON.stringify(seen)); } catch { /* ignore */ }
    if (!changed) return;
    save();
    markNoted();
    renderList();
  }

  /* ----------------------------------------------------------------- init */
  function init() {
    article = document.querySelector('article.ltx_document');
    setupOutline();
    if (!article) return;
    load();
    buildPanel();
    setOpen(false);
    markNoted();
    setupAffordance();
    for (const event of ['wheel', 'touchstart', 'keydown', 'pointerdown']) {
      addEventListener(event, unpin, { passive: true });
    }
    if (!storageOk) flashStatus('Local storage is unavailable: notes will not persist.');
    mergeCommitted();

    addEventListener('storage', (ev) => {
      if (ev.key !== NOTES_KEY) return;
      load();
      markNoted();
      renderList();
    });

    let target;
    try { target = location.hash && document.getElementById(decodeURIComponent(location.hash.slice(1))); } catch { /* malformed fragment */ }
    if (target && (parts ? parts.blockOf(target) === target : target.matches(BLOCK_SEL))) setTimeout(() => jumpTo(target, { updateHash: false }), 60);

    // Debug / test entry point
    window.__skPaperNotes = { store: () => store, openEditor, jumpTo, setOpen, blockOf, describe };
    parts?.ready(window.__skPaperNotes);
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init, { once: true });
  else init();
})();
