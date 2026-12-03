"use strict";

const get = id => document.getElementById(id);
const normalize = value => String(value).normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase();
const sourceSlug = source => normalize(source).replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");
const matchesSource = (resource, source) =>
  resource.source === source || (source === "Selezione personale" && resource.curated === true);

function element(tag, text, className) {
  const node = document.createElement(tag);
  if (text !== undefined) node.textContent = text;
  if (className) node.className = className;
  return node;
}

function sourceLink(url, label, className) {
  try {
    const target = new URL(url);
    if (target.protocol !== "https:") return element("span", label, className);
    const link = element("a", label, className);
    link.href = target.href;
    link.target = "_blank";
    link.rel = "noopener noreferrer";
    return link;
  } catch {
    return element("span", label, className);
  }
}

function internalLink(href, label, className) {
  const link = element("a", label, className);
  link.href = href;
  return link;
}

const resourceHref = id => "risorsa.html?risorsa=" + encodeURIComponent(id);

function relatedResources(resource, resourcesById, headingLevel) {
  const related = (resource.related ?? []).flatMap(({ id, reason }) => {
    const target = resourcesById.get(id);
    if (!target) return [];
    const item = element("li");
    item.append(internalLink(resourceHref(id), target.title), element("p", reason));
    return [item];
  });
  if (!related.length) return null;

  const block = element("div", undefined, "related-resources");
  const list = element("ul");
  list.append(...related);
  block.append(element(headingLevel, "Risorse collegate"), list);
  return block;
}

function resourceCard(resource, resourcesById, detail = false) {
  const card = element("article", undefined, "card resource");
  card.append(element("div", resource.source, "eyebrow"));
  if (!detail) {
    const heading = element("h3");
    heading.append(resource.id ? internalLink(resourceHref(resource.id), resource.title) : sourceLink(resource.url, resource.title));
    card.append(heading);
  }
  const tags = element("div", undefined, "tags");
  tags.append(element("span", resource.type, "tag type"), element("span", resource.topic, "tag"));
  const meta = element("div", undefined, "meta");
  if (resource.author) meta.append(element("div", resource.author));
  meta.append(
    element("div", resource.evidence),
    element("div", resource.verification, resource.verification === "Da riconfermare" ? "status" : ""),
  );
  card.append(
    tags, element("p", resource.description), meta,
    sourceLink(resource.url, "Apri fonte ↗", "source-link"),
  );
  if (resource.videoUrl && resource.videoUrl !== resource.url) {
    card.append(sourceLink(resource.videoUrl, "Guarda su YouTube ↗", "source-link"));
  }
  const related = relatedResources(resource, resourcesById, detail ? "h2" : "h4");
  if (related) card.append(related);
  return card;
}

function indexResources(resources) {
  return new Map(resources.filter(resource => resource.id).map(resource => [resource.id, resource]));
}

function setupCatalog(resources, resourcesById) {
  const fields = ["source", "topic", "type"].filter(key => get(key));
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
    for (const value of values.sort((a, b) => a.localeCompare(b, "it"))) {
      get(key).add(new Option(value, value));
    }
  }

  function render() {
    const terms = normalize(query.value.trim()).split(/\s+/).filter(Boolean);
    const filters = fields.map(key => [key, get(key).value]);
    const matches = rows.filter(({ resource, searchText }) =>
      filters.every(([key, value]) =>
        !value || (key === "source" ? matchesSource(resource, value) : resource[key] === value),
      )
      && terms.every(term => searchText.includes(term)),
    );
    get("count").textContent = matches.length + " di " + resources.length + " risorse";
    const content = document.createDocumentFragment();
    for (const { resource } of matches) content.append(resourceCard(resource, resourcesById));
    if (!matches.length) {
      content.append(element("p", "Nessuna risorsa corrispondente. Prova a modificare i filtri.", "empty"));
    }
    get("cards").replaceChildren(content);
  }

  query.addEventListener("input", render);
  for (const key of fields) get(key).addEventListener("change", render);
  get("reset").addEventListener("click", () => {
    for (const key of fields) get(key).value = "";
    query.value = "";
    render();
    query.focus();
  });
  render();
}

function setupHome(atlas) {
  get("total").textContent = atlas.resources.length;
  get("topics").textContent = new Set(
    atlas.resources.map(resource => resource.topic).filter(topic => topic !== "Da classificare"),
  ).size;
  get("last").textContent = atlas.updated;

  for (const entry of atlas.history) {
    const count = Number.isInteger(entry.count) ? " (" + entry.count + " risorse)" : "";
    get("history").append(element("li", entry.date + " — " + entry.summary + count));
  }
  const resourcesById = indexResources(atlas.resources);
  const featured = atlas.resources.find(resource => resource.featured);
  const related = featured && relatedResources(featured, resourcesById, "h3");
  if (related) get("featured-related").append(related);
  setupCatalog(atlas.resources, resourcesById);
}

async function loadAtlas() {
  const response = await fetch("index.html?v=percorsi-1");
  if (!response.ok) throw new Error("Catalogo non disponibile");
  const page = new DOMParser().parseFromString(await response.text(), "text/html");
  return JSON.parse(page.getElementById("atlas-data").textContent);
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
    const source = atlas.resources.find(resource => sourceSlug(resource.source) === route)?.source;
    if (!source) {
      heading.textContent = "Fonte non trovata";
      status.textContent = "Scegli una delle fonti elencate nell’Atlas.";
      return;
    }

    heading.textContent = source;
    document.title = source + " — AI Engineering Atlas";
    setupCatalog(atlas.resources.filter(resource => matchesSource(resource, source)), indexResources(atlas.resources));
    status.textContent = "";
    get("source-catalog").hidden = false;
  } catch {
    status.textContent = "Impossibile caricare le risorse. Riprova a ricaricare la pagina.";
  }
}

async function setupResourcePage() {
  const id = new URLSearchParams(location.search).get("risorsa");
  const heading = get("resource-heading");
  const status = get("resource-status");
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

    heading.textContent = resource.title;
    document.title = resource.title + " — AI Engineering Atlas";
    get("resource-detail").append(
      resourceCard(resource, resourcesById, true),
      internalLink("fonte.html?fonte=" + sourceSlug(resource.source), "Altre risorse di " + resource.source, "cta"),
    );
    status.textContent = "";
  } catch {
    status.textContent = "Impossibile caricare la scheda. Riprova a ricaricare la pagina.";
  }
}

const homeData = get("atlas-data");
if (homeData) {
  setupHome(JSON.parse(homeData.textContent));
} else if (get("source-heading")) {
  setupSourcePage();
} else if (get("resource-heading")) {
  setupResourcePage();
}
