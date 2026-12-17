(() => {
  "use strict";
  const at = document.body.dataset.part;
  const local = location.protocol === "file:";
  const rail = document.querySelector(".ltx_page_navbar");
  const menu = rail.querySelector("details");
  const small = matchMedia("(max-width: 1080px)");
  const updateMenu = () => {
    menu.open = !small.matches;
    menu.querySelector("summary").tabIndex = small.matches ? 0 : -1;
    rail.scrollTop = 0;
  };
  updateMenu();
  small.addEventListener("change", updateMenu);
  if (local) {
    for (const el of document.links) {
      const href = el.getAttribute("href");
      if (el.classList.contains("site-link")) {
        el.href = "https://skinkebravia.github.io" + href;
      } else if (/^\.\.?\//.test(href) && /\/(?:#.*)?$/.test(href)) {
        el.href = href.replace(/\/(?=#|$)/, "/index.html");
      }
    }
  }
  // Notes share one export for the book. The chapter is part of a note's key
  // because short anchors (for instance question-1) repeat across chapters.
  const article = document.querySelector("article.ltx_document");
  const chapters = new Map([...rail.querySelectorAll("[data-chapter]")].map((row, i) => {
    const link = row.querySelector(":scope > a");
    return [row.dataset.chapter, {
      href: link.href, index: i, title: link.lastElementChild.textContent,
      tag: row.dataset.chapter.startsWith("ch-") ? link.firstElementChild.textContent : ""
    }];
  }));
  const chapter = chapters.get(at);
  const paths = new WeakMap();
  let trail = [], position = 0;
  for (const node of article.querySelectorAll("h2.ltx_title, h3.ltx_title, [data-note]")) {
    if (node.hasAttribute("data-note")) {
      paths.set(node, [{ id: at, level: "section", tag: chapter.tag, title: chapter.title, order: position++ }, ...trail]);
      continue;
    }
    const depth = node.localName === "h2" ? 0 : 1;
    trail = trail.slice(0, depth);
    trail.push({
      id: at + "/" + node.id,
      level: depth ? "subsubsection" : "subsection",
      tag: node.querySelector(".ltx_tag")?.textContent || "",
      title: node.querySelector("a")?.textContent || node.textContent
    });
  }

  function blockOf(node) {
    const el = node instanceof Element ? node : node?.parentElement;
    const block = el?.closest("[data-note][id]");
    return block && paths.has(block) ? block : null;
  }
  function find(key) {
    if (!key.startsWith(at + "/")) return null;
    const block = document.getElementById(key.slice(at.length + 1));
    return paths.has(block) ? block : null;
  }
  function other(key, edit = false) {
    const [part, id, extra] = key.split("/");
    if (!chapters.has(part) || part === at || !id || extra !== undefined || !/^[\w.-]+$/.test(id)) return null;
    const url = new URL(chapters.get(part).href);
    url.hash = (edit ? "edit-note/" : "") + id;
    return url.href;
  }
  function describe(block, text) {
    const kind = block.dataset.note;
    const section = paths.get(block).at(-1).title;
    if (block.matches(".ltx_equation")) return { kind, title: section };
    const source = block.querySelector(".ltx_caption, .panel-title") || block;
    const copy = source.cloneNode(true);
    copy.querySelectorAll(".ltx_tag, .printed, .page-anchor, .qa > b, .bib-num, [data-editorial-note]").forEach(el => el.remove());
    if (block.matches(".qa")) copy.querySelector("b")?.remove();
    if (block.matches(".toc-entry")) copy.querySelector(".toc-num")?.remove();
    if (block.matches(".symbol-list > div")) copy.querySelector("dt")?.remove();
    const caption = text(copy, 100);
    // A long equation can extend past the excerpt and leave a hanging delimiter.
    return { kind, title: !caption || (caption.match(/\$/g)?.length || 0) % 2 ? section : caption };
  }
  function compare(a, b) {
    const index = n => chapters.get(n.block.split("/")[0])?.index ?? chapters.size;
    const order = n => paths.get(find(n.block))?.[0]?.order ?? n.path?.[0]?.order ?? 0;
    return index(a) - index(b) || order(a) - order(b);
  }

  // Only load a chapter if a visible note needs its original. The saved JSON
  // contains a pointer, a short label and the user's variation, never the DOM.
  const sources = new Map();
  function preview(key, original) {
    const target = other(key);
    const box = document.createElement("div");
    box.className = "sk-original";
    const fallback = () => {
      const link = document.createElement("a");
      link.href = target;
      link.textContent = "Open original in chapter ↗";
      box.replaceChildren(link);
    };
    if (local) { fallback(); return box; }
    const [part, id] = key.split("/");
    const url = new URL(chapters.get(part).href);
    url.hash = "";
    box.textContent = "Loading original…";
    if (!sources.has(part)) {
      sources.set(part, fetch(url, { mode: "same-origin" }).then(async response => {
        if (!response.ok) throw new Error("Chapter unavailable");
        const doc = new DOMParser().parseFromString(await response.text(), "text/html");
        if (doc.body.dataset.part !== part) throw new Error("Unexpected chapter");
        return doc;
      }).catch(error => { sources.delete(part); throw error; }));
    }
    sources.get(part).then(doc => {
      if (!box.isConnected) return;
      const block = doc.getElementById(id);
      if (!block?.matches("article.ltx_document [data-note]")) return fallback();
      const copy = original(block);
      for (const el of copy.querySelectorAll("a[href],img[src]")) {
        const attr = el.localName === "a" ? "href" : "src";
        el.setAttribute(attr, new URL(el.getAttribute(attr), url).href);
      }
      box.replaceWith(copy);
    }).catch(fallback);
    return box;
  }
  window.__skReaderParts = {
    key: id => at + "/" + id, find, blockOf, pathOf: block => paths.get(block), describe, compare, other, preview,
    initialFold: (li, top) => top && li.dataset.chapter === at,
    ready(notes) {
      const edit = /^#edit-note\/([\w.-]+)$/.exec(location.hash);
      if (edit && find(at + "/" + edit[1])) {
        const block = document.getElementById(edit[1]);
        notes.jumpTo(block);
        notes.openEditor(block.id);
      }
    }
  };

  // Keep links saved in the old PDF reader, including its per-file page numbers.
  function legacyLink() {
    const m = location.hash.match(/^#(toc|preface|overview|ch-0[1-9]|ch-10|appendix|errata)(?:\/p-(\d+))?$/);
    if (!m) return;
    let key = m[1];
    const anchor = m[2] ? "#p-" + Number(m[2]) : "#top";
    if (key === at) {
      location.replace(anchor);
    } else {
      location.replace((at === "toc" ? "./" : "../") + (key === "toc" ? "" : key + "/") + (local ? "index.html" : "") + anchor);
    }
  }
  legacyLink();
  addEventListener("hashchange", legacyLink);
  rail.addEventListener("click", event => {
    if (small.matches && event.target.closest("a")) menu.open = false;
  });
  document.addEventListener("keydown", event => {
    if (small.matches && menu.open && event.key === "Escape") {
      menu.open = false;
      menu.querySelector("summary").focus();
    }
  });
  const links = [...document.querySelectorAll(".local-sections a")];
  const heads = links.map(a => document.getElementById(a.hash.slice(1)));
  let active = -1;
  function follow() {
    const index = heads.findLastIndex(h => h.getBoundingClientRect().top < innerHeight * 0.32);
    if (active === index) return;
    links[active]?.removeAttribute("aria-current");
    active = index;
    const link = links[active];
    if (link) {
      link.setAttribute("aria-current", "location");
      if (!small.matches && !rail.matches(":hover")) {
        const {top,bottom} = link.getBoundingClientRect();
        if (bottom > top && (top < 18 || bottom > rail.clientHeight-30)) {
          rail.scrollTop += top - rail.clientHeight * 0.4;
        }
      }
    }
  }
  if (heads.length) {
    let pending = false;
    const schedule = () => {
      if (pending) return;
      pending = true;
      requestAnimationFrame(() => { follow(); pending = false; });
    };
    addEventListener("scroll",schedule,{passive:true});
    addEventListener("resize",schedule);
    schedule();
  }
  // Keep long inline expressions intact and confine scrolling to the expression.
  const inline = [...document.querySelectorAll('article math:not([display="block"])')].filter(m => !m.closest("table"));
  function edge(el) {
    el.classList.toggle("scrolled", el.scrollLeft > 1);
    el.classList.toggle("end", el.scrollLeft + el.clientWidth >= el.scrollWidth - 1);
  }
  document.addEventListener("scroll", e => {
    if (e.target.classList?.contains("overflow")) edge(e.target);
  }, { passive: true, capture: true });
  function fit() {
    const pending = [];
    for (const m of inline) {
      const wrapper = m.closest(".math-scroll");
      const outer = wrapper ? wrapper.parentElement : m.parentElement;
      const parent = outer.closest("p,li,dd,dt,h3,h4,.ltx_listingline") || outer;
      const style = getComputedStyle(parent);
      const width = parent.clientWidth - parseFloat(style.paddingLeft) - parseFloat(style.paddingRight);
      const wide = m.getBoundingClientRect().width > width - 2;
      if (wide && !wrapper) {
        const wrap = document.createElement("span");
        wrap.className = "math-scroll";
        wrap.tabIndex = 0;
        pending.push(() => { m.before(wrap); wrap.append(m); });
      } else if (!wide && wrapper) pending.push(() => wrapper.replaceWith(m));
    }
    for (const apply of pending) apply();
    const containers = [...article.querySelectorAll(".equation-scroll,.table-scroll,.math-scroll")];
    const overflows = containers.map(el => el.scrollWidth > el.clientWidth + 1);
    for (let i = 0; i < containers.length; i++) {
      const el = containers[i];
      const overflow = overflows[i];
      el.classList.toggle("overflow", overflow);
      if (overflow) {
        el.tabIndex = 0;
        el.title = "Scroll horizontally to read the rest";
        edge(el);
      } else {
        el.removeAttribute("tabindex");
        el.removeAttribute("title");
      }
    }
  }
  let timeout;
  const scheduleFit = () => { clearTimeout(timeout); timeout = setTimeout(fit, 80); };
  addEventListener("resize", scheduleFit);
  // Both the outline and notes can change the text width without a window resize.
  let lastWidth = article.clientWidth;
  new ResizeObserver(() => {
    if (lastWidth === article.clientWidth) return;
    lastWidth = article.clientWidth;
    scheduleFit();
  }).observe(article);
  fit();
  document.fonts.ready.then(fit);
  if (window.HTMLDialogElement && document.querySelector("[data-zoom]")) {
    const modal = document.createElement("dialog");
    modal.className = "figure-dialog";
    modal.setAttribute("aria-labelledby","viewer-title");
    modal.innerHTML = '<header><span id="viewer-title"></span><button type="button" data-size>Actual size</button><button type="button" data-close>Close ×</button></header><div><img alt=""></div>';
    document.body.append(modal);
    const pane = modal.querySelector("div");
    const image = modal.querySelector("img");
    const resize = modal.querySelector("[data-size]");
    const close = modal.querySelector("[data-close]");
    function toggle() {
      const full = pane.classList.toggle("natural");
      resize.textContent = full ? "Fit to view" : "Actual size";
    }
    resize.addEventListener("click",toggle);
    image.addEventListener("click",toggle);
    close.addEventListener("click",()=>modal.close());
    modal.addEventListener("click", event => { if (event.target === modal) modal.close(); });
    document.addEventListener("click",event=>{
      const a = event.target.closest("[data-zoom]");
      if (!a || event.ctrlKey || event.metaKey || event.shiftKey || event.altKey) return;
      event.preventDefault();
      const source = a.querySelector("img");
      image.src = source.src;
      image.alt = source.alt;
      modal.querySelector("#viewer-title").textContent = a.closest("figure").querySelector(".ltx_tag_figure").textContent;
      pane.classList.remove("natural");
      resize.textContent = "Actual size";
      modal.showModal();
      pane.scrollTop = pane.scrollLeft = 0;
      close.focus();
    });
  }
})();
