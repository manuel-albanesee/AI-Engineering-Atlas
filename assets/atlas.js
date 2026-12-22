"use strict";

const get = id => document.getElementById(id);
const normalize = value => String(value).normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase();
const slug = value => normalize(value).replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");
const matchesSource = (resource, source) =>
  resource.source === source || (source === "Selezione personale" && resource.curated === true);

const filterKeys = { topic: "argomento", type: "formato", source: "fonte" };
const filterLabels = { topic: "Argomento", type: "Formato", source: "Fonte" };
const paths = [
  { title: "Ontologie", href: "percorso-ontologie.html", ids: ["frank-coyle-ontologies", "taxonomy-ontology-knowledge-graphs"] },
  { title: "Retrieval", href: "percorso-retrieval.html", ids: ["bm25-agentic-search", "agentic-search", "memory-harnesses"] },
  { title: "Harness engineering", href: "percorso-harness.html", ids: ["url-t673vl","url-1nzzswl","url-1smtdwu"] },
  { title: "Evals delle skill", href: "percorso-evals-skill.html", ids: ["skill-evals", "skill-centric-harness", "dia-evals"] },
];

function element(tag, text, className) {
  const node = document.createElement(tag);
  if (text !== undefined) node.textContent = text;
  if (className) node.className = className;
  return node;
}

function internalLink(href, label, className) {
  const link = element("a", label, className);
  link.href = href;
  return link;
}

function externalLink(url, label, className) {
  try {
    const target = new URL(url);
    if (target.protocol !== "https:") return element("span", label, className);
    const link = internalLink(target.href, label, className);
    link.target = "_blank";
    link.rel = "noopener noreferrer";
    return link;
  } catch {
    return element("span", label, className);
  }
}

function resourceId(resource) {
  if (resource.id) return resource.id;
  // Derive an identifier from the catalog's unique original URL, even if a title is edited.
  let hash = 2166136261;
  for (const character of resource.url) hash = Math.imul(hash ^ character.codePointAt(0), 16777619);
  return "url-" + (hash >>> 0).toString(36);
}

const listAnchor = resource => "scheda-" + resourceId(resource);
const indexResources = resources => new Map(resources.map(resource => [resourceId(resource), resource]));

function resourceHref(resource, fromCatalog = false, video = false) {
  const params = new URLSearchParams();
  if (fromCatalog) params.set("da", location.search.slice(1) + "#" + listAnchor(resource));
  return "risorse/" + resourceId(resource) + "/" + (params.size ? "?" + params : "") + (video ? "#video" : "");
}

function youtubeId(value) {
  try {
    const url = new URL(value);
    if (url.protocol !== "https:" || url.port || url.username || url.password) return null;
    const parts = url.pathname.split("/").filter(Boolean);
    let id;
    if (url.hostname === "youtu.be" && parts.length === 1) id = parts[0];
    if (["youtube.com", "www.youtube.com", "m.youtube.com"].includes(url.hostname)) {
      if (url.pathname === "/watch") id = url.searchParams.get("v");
      if (parts.length === 2 && ["shorts", "live", "embed"].includes(parts[0])) id = parts[1];
    }
    return /^[A-Za-z0-9_-]{11}$/.test(id ?? "") ? id : null;
  } catch {
    return null;
  }
}

function videoId(resource) {
  return youtubeId(resource.videoEmbed || resource.videoUrl) || youtubeId(resource.url);
}

function canEmbed(resource) {
  return resource.videoEmbed !== false && Boolean(videoId(resource));
}

function videoSection(resource) {
  const id = videoId(resource);
  if (!id) return null;
  const section = element("section", undefined, "video-section");
  section.id = "video";
  const watch = externalLink("https://www.youtube.com/watch?v=" + id, "Guarda su YouTube ↗");
  if (!canEmbed(resource)) {
    const poster = element("img", undefined, "video-poster-image");
    poster.alt = "";
    poster.loading = "lazy";
    poster.decoding = "async";
    poster.referrerPolicy = "no-referrer";
    poster.addEventListener("error", () => poster.remove(), {once: true});
    poster.src = "https://i.ytimg.com/vi/" + id + "/mqdefault.jpg";

    const caption = element("span", undefined, "video-poster-caption");
    caption.append(
      element("span", "Incorporamento disattivato dal proprietario", "video-poster-status"),
      element("strong", "Guarda su YouTube ↗", "video-poster-action"),
    );
    watch.className = "video-poster";
    watch.textContent = "";
    watch.append(poster, caption);
    section.append(watch);
    return section;
  }

  const mount = element("div", undefined, "video-frame");
  const frame = element("iframe");
  frame.title = "Video YouTube: " + resource.title;
  frame.src = "https://www.youtube-nocookie.com/embed/" + id;
  frame.loading = "lazy";
  frame.allow = "encrypted-media; picture-in-picture; fullscreen";
  frame.allowFullscreen = true;
  frame.referrerPolicy = "strict-origin-when-cross-origin";
  mount.append(frame);

  const actions = element("div", undefined, "resource-actions");
  actions.append(watch);
  section.append(mount, actions);
  return section;
}

function pathLinks(resource) {
  const matches = paths.filter(path => path.ids.includes(resource.id));
  if (!matches.length) return null;
  const tags = element("div", undefined, "tags");
  for (const path of matches) tags.append(internalLink(path.href, "Percorso · " + path.title, "tag path-tag"));
  return tags;
}

function relatedLinks(edges, heading) {
  if (!edges.length) return null;
  const list = element("ul");
  for (const { resource, reason } of edges) {
    const item = element("li");
    item.append(internalLink(resourceHref(resource), resource.title), element("p", reason));
    list.append(item);
  }
  const group = element("div", undefined, "related-group");
  group.append(element("h3", heading), list);
  return group;
}

function readingLinks(resource, resourcesById, detail = false) {
  const outgoing = (resource.related ?? []).flatMap(({id, reason}) => {
    const target = resourcesById.get(id);
    return target ? [{resource: target, reason}] : [];
  });
  const onward = relatedLinks(outgoing, "Prosegui con");
  if (!detail) {
    if (onward) onward.className += " related-resources";
    return onward;
  }
  const incoming = [...resourcesById.values()].flatMap(candidate => {
    const edge = candidate.related?.find(entry => entry.id === resourceId(resource));
    return edge && !outgoing.some(entry => entry.resource === candidate) ? [{resource: candidate, reason: edge.reason}] : [];
  });
  const earlier = relatedLinks(incoming, "Arrivi qui da");
  if (!onward && !earlier) return null;
  const section = element("section", undefined, "detail-related");
  section.append(element("h2", "Direzione di lettura"));
  if (onward) section.append(onward);
  if (earlier) section.append(earlier);
  return section;
}

function accessNotice(resource) {
  if (resource.accessNote) return resource.accessNote;
  if (resource.source !== "Jake Van Clief" && resource.source !== "Kem_Glitch") return "";
  if (/condizioni di accesso/i.test(resource.description)) return "L’accesso dipende dal corso.";
  if (/contenuti riservati/i.test(resource.description)) return "Pagina pubblica. I contenuti della community richiedono l’iscrizione.";
  return "";
}

function resourceCard(resource, { fromCatalog = false, preview = false, resourcesById } = {}) {
  const row = element("article", undefined, "card resource resource-row");
  row.id = listAnchor(resource);
  row.append(element("div", resource.type + " · " + resource.topic, "eyebrow"));
  const heading = element(preview ? "h3" : "h2");
  heading.append(internalLink(resourceHref(resource, fromCatalog), resource.title));
  const author = [resource.author, resource.source].filter(Boolean).filter((value, i, all) => all.indexOf(value) === i);
  row.append(heading, element("div", author.join(" · "), "resource-byline"), element("p", resource.description));
  const notice = accessNotice(resource);
  if (notice) row.append(element("p", notice, "access-note"));
  const membership = pathLinks(resource);
  if (membership) row.append(membership);
  const actions = element("div", undefined, "resource-actions row-actions");
  if (canEmbed(resource)) actions.append(internalLink(resourceHref(resource, fromCatalog, true), "Video nella scheda"));
  actions.append(externalLink(resource.url, "Fonte originale ↗"));
  row.append(actions);
  if (resourcesById) {
    const related = readingLinks(resource, resourcesById);
    if (related) row.append(related);
  }
  return row;
}

const sourceActions = {
  Documentazione: "Apri la documentazione",
  Repository: "Esplora il repository",
  Paper: "Leggi il paper",
  Articolo: "Leggi l’articolo",
  Corso: "Apri il programma",
  Profili: "Apri il sito originale",
};

function sourcePreview(resource) {
  const directlyOnYouTube = Boolean(youtubeId(resource.url));
  const action = directlyOnYouTube ? "Guarda su YouTube" : (sourceActions[resource.type] ?? "Apri la fonte originale");
  const link = externalLink(resource.url, undefined, "link-preview");
  if (link.tagName !== "A") return null;
  const target = new URL(link.href);

  if (resource.previewImage) {
    try {
      const thumbnail = new URL(resource.previewImage);
      if (thumbnail.protocol === "https:" && thumbnail.origin === target.origin) {
        const image = element("img", undefined, "link-preview-image");
        image.alt = "";
        image.loading = "lazy";
        image.decoding = "async";
        image.referrerPolicy = "no-referrer";
        image.addEventListener("error", () => image.remove(), {once: true});
        image.src = thumbnail.href;
        link.append(image);
      }
    } catch {
      // The title and destination are enough to render the preview.
    }
  }

  const caption = element("span", undefined, "link-preview-caption");
  caption.append(
    element("span", target.hostname.replace(/^www\./, ""), "link-preview-domain"),
    element("strong", resource.title, "link-preview-title"),
    element("span", action + " ↗", "link-preview-action"),
  );
  link.append(caption);
  return link;
}

function githubReadmeTarget(value) {
  try {
    const url = new URL(value);
    if (url.protocol !== "https:" || !["github.com", "www.github.com"].includes(url.hostname)) return null;
    const [owner, repo, view, ref, ...path] = url.pathname.split("/").filter(Boolean).map(decodeURIComponent);
    if (!/^[\w.-]+$/.test(owner ?? "") || !/^[\w.-]+$/.test(repo ?? "")) return null;
    const repository = [owner, repo.replace(/\.git$/, "")].map(encodeURIComponent).join("/");
    const atRef = Boolean(ref && ["tree", "blob"].includes(view));
    const tree = view === "tree";
    const file = view === "blob" ? path.at(-1) : undefined;
    const directory = atRef ? (tree ? path : path.slice(0, -1)) : [];
    const readme = "/readme";
    const nested = (file && /^readme(?:\.|$)/i.test(file))
      ? "/contents/" + path.map(encodeURIComponent).join("/")
      : directory.length ? readme + "/" + directory.map(encodeURIComponent).join("/") : readme;
    return {
      repository,
      ref: atRef ? encodeURIComponent(ref) : "HEAD",
      query: atRef ? "?ref=" + encodeURIComponent(ref) : "",
      candidates: [...new Set([nested, readme])],
      directory: directory.map(encodeURIComponent).join("/"),
    };
  } catch {
    return null;
  }
}

const readmeTags = new Set("ARTICLE DIV SPAN P H1 H2 H3 H4 H5 H6 UL OL LI DL DT DD STRONG EM B I S DEL SUB SUP BLOCKQUOTE PRE CODE KBD SAMP BR HR A IMG TABLE THEAD TBODY TFOOT TR TH TD DETAILS SUMMARY".split(" "));

function cleanReadmeNode(source, urls) {
  if (source.nodeType === Node.TEXT_NODE) return document.createTextNode(source.textContent);
  const tag = source.tagName;
  if (!readmeTags.has(tag)) return null;
  if (tag === "IMG") {
    const image = new URL(source.getAttribute("src") || "", urls.image);
    if (!source.hasAttribute("src") || image.protocol !== "https:"
      || (image.hostname !== "github.com" && !image.hostname.endsWith(".githubusercontent.com"))) {
      return document.createTextNode(source.alt || "");
    }
    const node = element("img");
    node.src = image.href;
    node.alt = source.alt || "";
    node.loading = "lazy";
    node.referrerPolicy = "no-referrer";
    return node;
  }
  if (tag === "A" && !source.textContent.trim() && !source.querySelector("img")) return null;

  const name = /^H[1-6]$/.test(tag) ? "h" + Math.min(Number(tag[1]) + 2, 6) : tag.toLowerCase();
  let node = element(name);
  if (tag === "A") {
    const href = source.getAttribute("href");
    if (href) {
      const link = new URL(href, href.startsWith("#") ? urls.readme : urls.content);
      node = externalLink(link.href);
    } else {
      node = element("span");
    }
  }
  if (tag === "OL" && source.hasAttribute("start")) node.start = source.start;
  for (const child of source.childNodes) {
    try {
      const clean = cleanReadmeNode(child, urls);
      if (clean) node.append(clean);
    } catch (error) {
      if (!(error instanceof TypeError)) throw error;
    }
  }
  return node;
}

async function loadGithubReadme(target, status, content) {
  try {
    for (const candidate of target.candidates) {
      const endpoint = "https://api.github.com/repos/" + target.repository + candidate + target.query;
      const response = await fetch(endpoint, {
        headers: {Accept: "application/vnd.github.html+json"},
        credentials: "omit",
        referrerPolicy: "no-referrer",
        signal: AbortSignal.timeout(8000),
      });
      if (response.status === 404) continue;
      if (!response.ok) break;

      const parsed = element("template");
      parsed.innerHTML = await response.text();
      const article = parsed.content.querySelector(".markdown-body");
      if (!article) break;
      const path = parsed.content.querySelector("[data-path]")?.dataset.path
        ?.split("/").map(encodeURIComponent).join("/");
      const directory = path?.includes("/") ? path.slice(0, path.lastIndexOf("/") + 1)
        : !path && candidate !== "/readme" && target.directory ? target.directory + "/" : "";
      const github = "https://github.com/" + target.repository;
      const base = github + "/blob/" + target.ref + "/";
      const urls = {
        readme: path ? base + path : github,
        content: base + directory,
        image: "https://raw.githubusercontent.com/" + target.repository + "/" + target.ref + "/" + directory,
      };
      content.append(cleanReadmeNode(article, urls));
      status.hidden = true;
      return;
    }
  } catch {
    // The original project link stays usable when GitHub is unavailable.
  }
  status.textContent = "README non disponibile. Puoi consultare il progetto su GitHub.";
}

function githubReadme(target) {
  const panel = element("details", undefined, "github-readme");
  panel.open = true;
  const summary = element("summary", "README del progetto");
  const status = element("p", "Caricamento del README da GitHub…", "github-readme-status");
  status.setAttribute("role", "status");
  const content = element("div", undefined, "github-readme-content");
  panel.append(summary, status, content);
  void loadGithubReadme(target, status, content);
  return panel;
}

function resourceDetail(resource, resourcesById) {
  const article = element("article", undefined, "card resource-detail");
  const content = element("div", undefined, "resource-primary");
  content.append(element("div", resource.source + " · " + resource.type + " · " + resource.topic, "eyebrow"));
  if (resource.author) content.append(element("p", resource.author, "resource-byline"));
  content.append(element("p", resource.description));
  for (const [heading, paragraph, reference] of resource.sections ?? []) {
    content.append(element("h2", heading), element("p", paragraph));
    if (reference?.image) {
      const figure = element("figure");
      figure.style.marginInline = "0";
      const image = element("img");
      image.src = reference.image;
      image.alt = reference.alt;
      image.loading = "lazy";
      image.style.maxWidth = "100%";
      image.style.height = "auto";
      const caption = element("figcaption", reference.caption + " ");
      caption.append(externalLink(reference.url, reference.label));
      const zoom = internalLink(reference.image, undefined);
      zoom.append(image);
      figure.append(zoom, caption);
      content.append(figure);
    } else if (reference?.url) {
      content.append(externalLink(reference.url, reference.label));
    }
    if (reference?.code) {
      const block = element("pre", undefined, "note");
      block.style.whiteSpace = "pre-wrap";
      block.style.overflowWrap = "anywhere";
      block.append(element("code", reference.code));
      content.append(block);
    }
  }
  const video = videoSection(resource);
  if (video) content.append(video);
  const notice = accessNotice(resource);
  if (notice) content.append(element("p", notice, "note"));
  const embedded = canEmbed(resource);
  const readme = githubReadmeTarget(resource.url);
  if (readme && !embedded) content.append(githubReadme(readme));
  if (!embedded && !youtubeId(resource.url)) {
    const preview = sourcePreview(resource);
    if (preview) content.append(preview);
  }
  const membership = pathLinks(resource);
  if (membership) content.append(membership);
  const evidence = element("dl", undefined, "evidence-list");
  evidence.append(element("dt", "Tipo di evidenza"), element("dd", resource.evidence),
    element("dt", "Verifica"), element("dd", resource.verification));
  content.append(evidence);
  if (embedded) {
    if (readme) content.append(githubReadme(readme));
    content.append(externalLink(resource.url, "Apri la fonte originale ↗", "source-link"));
  }
  article.append(content);
  const related = readingLinks(resource, resourcesById, true);
  if (related) article.append(related);
  return article;
}

function setupCatalog(resources, {fullCatalog = false, resourcesById} = {}) {
  const fields = Object.keys(filterKeys).filter(key => get(key));
  const query = get("query");
  const rows = resources.map(resource => ({
    resource,
    searchText: normalize([
      resource.title, resource.description, resource.author, resource.source,
      resource.type, resource.topic, resource.evidence,
    ].join(" ")),
  })).sort((a, b) => Number(Boolean(b.resource.featured)) - Number(Boolean(a.resource.featured)));

  for (const key of fields) {
    const values = [...new Set(resources.map(resource => resource[key]))];
    for (const value of values.sort((a, b) => a.localeCompare(b, "it"))) get(key).add(new Option(value, value));
  }

  function updateUrl() {
    const params = new URLSearchParams();
    if (query.value.trim()) params.set("q", query.value.trim());
    for (const key of fields) {
      if (get(key).value) params.set(filterKeys[key], get(key).value);
    }
    const search = params.toString();
    history.replaceState(null, "", location.pathname + (search ? "?" + search : ""));
  }

  function renderChips(filters) {
    const chips = get("active-filters");
    if (!chips) return;
    chips.replaceChildren();
    const active = query.value.trim() ? [["query", query.value.trim()], ...filters] : filters;
    for (const [key, value] of active) {
      if (!value) continue;
      const label = (filterLabels[key] ?? "Ricerca") + " · " + value;
      const chip = element("button", label + " ×", "filter-chip");
      chip.type = "button";
      chip.setAttribute("aria-label", "Rimuovi " + label);
      chip.addEventListener("click", () => {
        get(key).value = "";
        refresh();
        query.focus({preventScroll: true});
      });
      chips.append(chip);
    }
  }

  function render() {
    const terms = normalize(query.value.trim()).split(/\s+/).filter(Boolean);
    const filters = fields.map(key => [key, get(key).value]);
    const matches = rows.filter(({ resource, searchText }) =>
      filters.every(([key, value]) => !value || (key === "source" ? matchesSource(resource, value) : resource[key] === value))
      && terms.every(term => searchText.includes(term)),
    );
    get("count").textContent = matches.length + " di " + resources.length + " risorse";
    renderChips(filters);
    const content = document.createDocumentFragment();
    for (const { resource } of matches) content.append(resourceCard(resource, {fromCatalog: fullCatalog, resourcesById}));
    if (!matches.length) content.append(element("p", "Nessuna risorsa corrispondente. Prova a modificare la ricerca o i filtri.", "empty"));
    get("cards").replaceChildren(content);
  }

  function refresh() {
    const layout = fullCatalog && document.querySelector(".catalog-layout");
    const wasBelowStart = layout && layout.getBoundingClientRect().top < 0;
    if (fullCatalog) updateUrl();
    render();
    if (wasBelowStart) {
      window.scrollTo({top: window.scrollY + layout.getBoundingClientRect().top, behavior: "instant"});
    }
  }

  query.addEventListener("input", refresh);
  for (const key of fields) get(key).addEventListener("change", refresh);
  get("reset").addEventListener("click", () => {
    for (const key of fields) get(key).value = "";
    query.value = "";
    refresh();
    const toggle = get("filters-toggle");
    if (toggle?.getClientRects().length) {
      get("filters").dataset.open = "false";
      toggle.setAttribute("aria-expanded", "false");
    }
    query.focus();
  });

  if (fullCatalog) {
    const params = new URLSearchParams(location.search);
    query.value = params.get("q") ?? "";
    for (const key of fields) get(key).value = params.get(filterKeys[key]) ?? "";
    get("catalog-search").addEventListener("submit", event => {
      event.preventDefault();
      refresh();
    });
    const toolbar = document.querySelector(".catalog-toolbar");
    const observer = new ResizeObserver(() => {
      document.body.style.setProperty("--toolbar-height", toolbar.offsetHeight + "px");
    });
    observer.observe(toolbar);
    toolbar.addEventListener("keydown", event => {
      if (event.key === "Escape" && get("filters").dataset.open === "true" && get("filters-toggle").getClientRects().length) {
        get("filters-toggle").click();
        get("filters-toggle").focus();
      }
    });
    get("filters-toggle").addEventListener("click", event => {
      const panel = get("filters");
      const open = panel.dataset.open !== "true";
      panel.dataset.open = String(open);
      event.currentTarget.setAttribute("aria-expanded", String(open));
    });
    get("cards").addEventListener("click", event => {
      const link = event.target.closest("a[href^='risorse/']");
      if (!link || event.defaultPrevented || event.ctrlKey || event.metaKey || event.altKey || event.shiftKey) return;
      history.replaceState({atlasScroll: window.scrollY, atlasFocus: link.getAttribute("href")}, "", location.href);
    });
  }
  render();
}

function restoreCatalogPosition() {
  const saved = history.state;
  const anchor = get(location.hash.slice(1));
  requestAnimationFrame(() => {
    if (Number.isFinite(saved?.atlasScroll)) {
      window.scrollTo({top: saved.atlasScroll, behavior: "instant"});
      const link = [...get("cards").querySelectorAll("a")].find(candidate => candidate.getAttribute("href") === saved.atlasFocus);
      link?.focus({preventScroll: true});
    } else if (anchor) {
      anchor.scrollIntoView({behavior: "instant"});
      anchor.querySelector("h2 a")?.focus({preventScroll: true});
    }
  });
}

function setupHome(atlas) {
  const resourcesById = indexResources(atlas.resources);
  get("total").textContent = atlas.resources.length;
  for (const entry of atlas.history) {
    const count = Number.isInteger(entry.count) ? " (" + entry.count + " risorse)" : "";
    get("history").append(element("li", entry.date + " — " + entry.summary + count));
  }
  const courses = get("course-list");
  if (courses) {
    for (const resource of atlas.resources.filter(resource => resource.type === "Corso")) {
      const card = element("article", undefined, "card");
      const heading = element("h3");
      heading.append(internalLink(resourceHref(resource), resource.title));
      card.append(
        element("div", resource.provider ?? resource.author ?? resource.source, "eyebrow"),
        heading, element("p", resource.description),
      );
      courses.append(card);
    }
  }
  const latest = atlas.resources.map((resource, index) => ({resource, index}))
    .filter(({resource}) => /^\d{4}-\d{2}-\d{2}$/.test(resource.added ?? ""))
    .sort((a, b) => b.resource.added.localeCompare(a.resource.added) || b.index - a.index)
    .slice(0, 5);
  for (const {resource} of latest) {
    const card = resourceCard(resource, {preview: true});
    card.prepend(element("div", "Aggiunta il " + resource.added.split("-").reverse().join("/"), "eyebrow"));
    get("previews").append(card);
  }
  for (const link of get("sources-list").querySelectorAll("[data-source]")) {
    const source = atlas.resources.find(resource => slug(resource.source) === link.dataset.source)?.source;
    const count = source ? atlas.resources.filter(resource => matchesSource(resource, source)).length : 0;
    link.nextElementSibling.textContent = count + " risorse";
  }
  const featured = atlas.resources.find(resource => resource.featured);
  if (featured) {
    const related = readingLinks(featured, resourcesById);
    if (related) get("featured-related").append(related);
  }
}

async function loadAtlas() {
  const response = await fetch("index.html", {cache: "no-store"});
  if (!response.ok) throw new Error("Catalogo non disponibile");
  const page = new DOMParser().parseFromString(await response.text(), "text/html");
  return JSON.parse(page.getElementById("atlas-data").textContent);
}

async function setupFullCatalog() {
  const status = get("catalog-status");
  try {
    const atlas = await loadAtlas();
    setupCatalog(atlas.resources, {fullCatalog: true});
    status.hidden = true;
    get("catalog").hidden = false;
    restoreCatalogPosition();
  } catch {
    status.textContent = "Impossibile caricare il catalogo. Riprova a ricaricare la pagina.";
  }
}

async function setupSourcePage() {
  const route = new URLSearchParams(location.search).get("fonte");
  const heading = get("source-heading");
  const status = get("source-status");
  if (!route) {
    heading.textContent = "Scegli una fonte";
    return;
  }
  status.textContent = "Caricamento delle risorse…";
  try {
    const atlas = await loadAtlas();
    const source = atlas.resources.find(resource => slug(resource.source) === route)?.source;
    if (!source) {
      heading.textContent = "Fonte non trovata";
      status.textContent = "Scegli una delle fonti elencate nell’Atlas.";
      return;
    }
    heading.textContent = source;
    document.title = source + " — AI Engineering Atlas";
    setupCatalog(atlas.resources.filter(resource => matchesSource(resource, source)), {resourcesById: indexResources(atlas.resources)});
    status.hidden = true;
    get("source-catalog").hidden = false;
  } catch {
    status.textContent = "Impossibile caricare le risorse. Riprova a ricaricare la pagina.";
  }
}

function setupReturn(params) {
  const previous = params.get("da");
  if (!previous) return;
  const [query, anchor] = previous.split("#");
  if (!/^scheda-[a-z0-9-]+$/.test(anchor ?? "")) return;
  const filters = new URLSearchParams(query);
  const search = filters.toString();
  const link = get("resource-return");
  const catalogUrl = new URL("catalogo.html", document.baseURI);
  catalogUrl.search = search;
  catalogUrl.hash = anchor;
  link.href = catalogUrl.href;
  link.textContent = "← Torna ai risultati";
  const referrer = document.referrer;
  const expected = new URL(catalogUrl);
  expected.hash = "";
  if (referrer !== expected.href || history.length <= 1) return;
  link.addEventListener("click", event => {
    if (event.ctrlKey || event.metaKey || event.shiftKey || event.altKey) return;
    event.preventDefault();
    history.back();
  });
}

async function setupResourcePage() {
  const params = new URLSearchParams(location.search);
  const canonicalId = document.body.dataset.resourceId;
  const id = canonicalId || params.get("risorsa");
  const heading = get("resource-heading");
  const status = get("resource-status");
  setupReturn(params);
  if (!id) {
    status.textContent = "Scegli una scheda dal catalogo o da un percorso pratico.";
    return;
  }
  status.textContent = "Caricamento della scheda…";
  try {
    const atlas = await loadAtlas();
    const resourcesById = indexResources(atlas.resources);
    const resource = resourcesById.get(id);
    if (!resource) {
      heading.textContent = "Scheda non trovata";
      status.textContent = "Torna al catalogo per scegliere una risorsa.";
      return;
    }
    if (!canonicalId) {
      params.delete("risorsa");
      const target = new URL(resourceHref(resource), document.baseURI);
      target.search = params.toString();
      target.hash = location.hash;
      location.replace(target);
      return;
    }
    heading.textContent = resource.title;
    document.title = resource.title + " — AI Engineering Atlas";
    get("resource-detail").append(
      resourceDetail(resource, resourcesById),
      internalLink("fonte.html?fonte=" + slug(resource.source), "Altre risorse di " + resource.source, "cta"),
    );
    status.hidden = true;
    if (location.hash === "#video") {
      get("video")?.scrollIntoView();
      get("video")?.querySelector("iframe, a")?.focus({preventScroll: true});
    }
  } catch {
    status.textContent = "Impossibile caricare la scheda. Riprova a ricaricare la pagina.";
  }
}

const homeData = get("atlas-data");
if (homeData) {
  setupHome(JSON.parse(homeData.textContent));
} else if (get("catalog-heading")) {
  setupFullCatalog();
} else if (get("source-heading")) {
  setupSourcePage();
} else if (get("resource-heading")) {
  setupResourcePage();
}
