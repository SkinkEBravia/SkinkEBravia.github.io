import { getDocument, GlobalWorkerOptions, TextLayer, type PDFDocumentProxy, type PDFDocumentLoadingTask } from "pdfjs-dist";
import workerUrl from "pdfjs-dist/build/pdf.worker.min.mjs?url";

GlobalWorkerOptions.workerSrc = workerUrl;

interface Part { id: string; title: string; index?: string; src: string; original: string }

const ZOOMS = [0.75, 0.9, 1, 1.25, 1.5, 2, 2.5];
const MAX_W = 880;
const THEME_KEY = "reader-theme";

/** Hash format: #<part> or #<part>/p-<n>. Page ids are <part>-p-<n>, kept stable for later block refs. */
function parseHash(parts: Part[]): { part: Part; page: number } {
  const [id, p] = decodeURIComponent(location.hash.slice(1)).split("/");
  const part = parts.find((x) => x.id === id) ?? parts[0];
  const page = Number(p?.replace(/^p-/, "")) || 1;
  return { part, page };
}

export function mountPdfReader(root: HTMLElement) {
  const parts: Part[] = JSON.parse(document.querySelector("[data-parts]")!.textContent!);
  const $ = <T extends Element = HTMLElement>(s: string) => root.querySelector<T>(s)!;
  const pagesEl = $("[data-pages]");
  const status = $("[data-status]");
  const current = $("[data-current]");
  const count = $("[data-count]");
  const zoomLabel = $("[data-zoom-label]");
  const original = $<HTMLAnchorElement>("[data-original]");
  const prev = $<HTMLAnchorElement>("[data-prev]");
  const next = $<HTMLAnchorElement>("[data-next]");
  const themeBtn = $<HTMLButtonElement>("[data-theme-toggle]");
  const toc = $<HTMLDetailsElement>(".toc");
  const narrow = matchMedia("(max-width: 900px)");
  if (narrow.matches) toc.open = false;
  const links = [...root.querySelectorAll<HTMLAnchorElement>("[data-part]")];

  const baseTitle = document.title;
  let zoomI = ZOOMS.indexOf(1);
  let doc: PDFDocumentProxy | null = null;
  let task: PDFDocumentLoadingTask | null = null;
  let part: Part = parts[0];
  let visible = 1;
  let token = 0;
  let renderObs: IntersectionObserver | null = null;
  let posObs: IntersectionObserver | null = null;

  // ink (inverted, the default) or paper
  const setTheme = (ink: boolean) => {
    root.toggleAttribute("data-ink", ink);
    themeBtn.textContent = ink ? "Ink" : "Paper";
    themeBtn.setAttribute("aria-pressed", String(ink));
  };
  setTheme(localStorage.getItem(THEME_KEY) !== "paper");
  themeBtn.addEventListener("click", () => {
    const ink = !root.hasAttribute("data-ink");
    localStorage.setItem(THEME_KEY, ink ? "ink" : "paper");
    setTheme(ink);
  });

  const label = (p: Part) => `${p.index ?? "··"} / ${p.title}`;
  const pageWidth = () => Math.min(pagesEl.clientWidth || MAX_W, MAX_W) * ZOOMS[zoomI];

  function setNav(i: number) {
    const a = parts[i - 1], b = parts[i + 1];
    prev.href = a ? `#${a.id}` : "#";
    prev.textContent = a ? `← ${label(a)}` : "";
    prev.setAttribute("aria-disabled", String(!a));
    next.href = b ? `#${b.id}` : "#";
    next.textContent = b ? `${label(b)} →` : "";
    next.setAttribute("aria-disabled", String(!b));
  }

  async function renderPage(el: HTMLElement) {
    if (!doc || el.dataset.state) return;
    el.dataset.state = "busy";
    const myDoc = doc;
    const page = await myDoc.getPage(Number(el.dataset.n));
    if (myDoc !== doc) return;
    const base = page.getViewport({ scale: 1 });
    const scale = el.clientWidth / base.width;
    const vp = page.getViewport({ scale });
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const canvas = document.createElement("canvas");
    canvas.width = Math.floor(vp.width * dpr);
    canvas.height = Math.floor(vp.height * dpr);
    const text = document.createElement("div");
    text.className = "textLayer";
    text.style.setProperty("--total-scale-factor", String(scale));
    el.replaceChildren(canvas, text, Object.assign(document.createElement("span"), { className: "label pno", textContent: String(el.dataset.n).padStart(2, "0") }));
    await page.render({ canvas, canvasContext: canvas.getContext("2d")!, viewport: vp, transform: dpr !== 1 ? [dpr, 0, 0, dpr, 0, 0] : undefined }).promise.catch(() => {});
    await new TextLayer({ textContentSource: page.streamTextContent(), container: text, viewport: vp }).render().catch(() => {});
    if (myDoc === doc) el.dataset.state = "done";
  }

  function releasePage(el: HTMLElement) {
    if (el.dataset.state !== "done") return;
    el.querySelector("canvas")?.remove();
    el.querySelector(".textLayer")?.remove();
    delete el.dataset.state;
  }

  async function layout(scrollTo: number) {
    if (!doc) return;
    renderObs?.disconnect();
    posObs?.disconnect();
    const first = (await doc.getPage(1)).getViewport({ scale: 1 });
    const w = pageWidth();
    const frag = document.createDocumentFragment();
    for (let n = 1; n <= doc.numPages; n++) {
      const el = document.createElement("div");
      el.className = "page";
      el.id = `${part.id}-p-${n}`;
      el.dataset.n = String(n);
      el.style.width = `${w}px`;
      el.style.aspectRatio = `${first.width} / ${first.height}`;
      frag.append(el);
    }
    pagesEl.replaceChildren(frag);

    renderObs = new IntersectionObserver(
      (es) => es.forEach((e) => (e.isIntersecting ? renderPage(e.target as HTMLElement) : releasePage(e.target as HTMLElement))),
      { rootMargin: "1200px 0px" },
    );
    posObs = new IntersectionObserver(
      (es) => {
        for (const e of es) {
          if (!e.isIntersecting) continue;
          visible = Number((e.target as HTMLElement).dataset.n);
          count.textContent = `· p. ${String(visible).padStart(2, "0")} / ${String(doc!.numPages).padStart(2, "0")}`;
          history.replaceState(null, "", `#${part.id}/p-${visible}`);
        }
      },
      { rootMargin: "-45% 0px -50% 0px" },
    );
    pagesEl.querySelectorAll<HTMLElement>(".page").forEach((el) => { renderObs!.observe(el); posObs!.observe(el); });
    count.textContent = `· p. 01 / ${String(doc.numPages).padStart(2, "0")}`;
    if (scrollTo > 1) document.getElementById(`${part.id}-p-${scrollTo}`)?.scrollIntoView({ block: "start" });
  }

  async function open(target: Part, page: number) {
    const my = ++token;
    if (target.id !== part.id || !doc) {
      part = target;
      const i = parts.indexOf(part);
      links.forEach((a) => a.setAttribute("aria-current", String(a.dataset.part === part.id)));
      current.textContent = label(part);
      count.textContent = "";
      original.href = part.original;
      setNav(i);
      document.title = `${part.title} · ${baseTitle}`;
      task?.destroy();
      doc = null;
      pagesEl.replaceChildren();
      status.textContent = "Fetching from the author’s repository…";
      task = getDocument({ url: part.src });
      task.onProgress = ({ loaded, total }: { loaded: number; total: number }) => {
        if (my === token && total) status.textContent = `Fetching from the author’s repository · ${Math.round((loaded / total) * 100)}%`;
      };
      try {
        const d = await task.promise;
        if (my !== token) return;
        doc = d;
        status.textContent = "";
      } catch {
        if (my !== token) return;
        status.innerHTML = "";
        status.append("Could not load this part. ", Object.assign(document.createElement("a"), { href: part.original, target: "_blank", rel: "noopener", className: "ulink", textContent: "Open the original PDF ↗" }));
        return;
      }
      if (narrow.matches) {
        toc.open = false;
        root.querySelector(".stage")!.scrollIntoView({ block: "start" });
      } else window.scrollTo({ top: 0 });
    }
    await layout(page);
  }

  const go = () => { const { part: p, page } = parseHash(parts); open(p, page); };
  window.addEventListener("hashchange", go);

  root.querySelectorAll<HTMLButtonElement>("[data-zoom]").forEach((b) =>
    b.addEventListener("click", () => {
      zoomI = Math.max(0, Math.min(ZOOMS.length - 1, zoomI + Number(b.dataset.zoom)));
      zoomLabel.textContent = `${Math.round(ZOOMS[zoomI] * 100)}%`;
      layout(visible);
    }),
  );

  let lastW = pagesEl.clientWidth;
  let t = 0;
  window.addEventListener("resize", () => {
    clearTimeout(t);
    t = window.setTimeout(() => {
      if (Math.abs(pagesEl.clientWidth - lastW) > 24) { lastW = pagesEl.clientWidth; layout(visible); }
    }, 250);
  });

  go();
}
