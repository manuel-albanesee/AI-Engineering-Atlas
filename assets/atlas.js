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

function resourceCard(resource) {
  const card = element("article", undefined, "card resource");
  const heading = element("h3");
  heading.append(sourceLink(resource.url, resource.title));
  const tags = element("div", undefined, "tags");
  tags.append(element("span", resource.type, "tag type"), element("span", resource.topic, "tag"));
  const meta = element("div", undefined, "meta");
  if (resource.author) meta.append(element("div", resource.author));
  meta.append(
    element("div", resource.evidence),
    element("div", resource.verification, resource.verification === "Da riconfermare" ? "status" : ""),
  );
  card.append(
    element("div", resource.source, "eyebrow"),
    heading, tags, element("p", resource.description), meta,
    sourceLink(resource.url, "Apri fonte ↗", "source-link"),
  );
  if (resource.videoUrl && resource.videoUrl !== resource.url) {
    card.append(sourceLink(resource.videoUrl, "Guarda su YouTube ↗", "source-link"));
  }
  return card;
}

function setupCatalog(resources) {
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
    for (const { resource } of matches) content.append(resourceCard(resource));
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
  setupCatalog(atlas.resources);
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
    const response = await fetch("index.html");
    if (!response.ok) throw new Error("Catalogo non disponibile");
    const page = new DOMParser().parseFromString(await response.text(), "text/html");
    const atlas = JSON.parse(page.getElementById("atlas-data").textContent);
    const source = atlas.resources.find(resource => sourceSlug(resource.source) === route)?.source;
    if (!source) {
      heading.textContent = "Fonte non trovata";
      status.textContent = "Scegli una delle fonti elencate nell’Atlas.";
      return;
    }

    heading.textContent = source;
    document.title = source + " — AI Engineering Atlas";
    setupCatalog(atlas.resources.filter(resource => matchesSource(resource, source)));
    status.textContent = "";
    get("source-catalog").hidden = false;
  } catch {
    status.textContent = "Impossibile caricare le risorse. Riprova a ricaricare la pagina.";
  }
}

const homeData = get("atlas-data");
if (homeData) {
  setupHome(JSON.parse(homeData.textContent));
} else if (get("source-heading")) {
  setupSourcePage();
}
