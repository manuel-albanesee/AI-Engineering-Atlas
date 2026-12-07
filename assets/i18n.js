"use strict";

const atlasLanguage = document.getElementById("atlas-language");
const atlasLanguages = document.getElementById("atlas-languages");
const atlasStatus = document.getElementById("atlas-language-status");
const atlasSource = document.documentElement.lang;
const atlasExternalLink = document.getElementById("atlas-translate-external");
const atlasPreferenceKey = "ai-engineering-atlas-language";
const atlasBrowserLanguages = navigator.languages?.length ? navigator.languages : [navigator.language];
const atlasCookieLanguage = document.cookie.match(/(?:^|;\s*)googtrans=\/it\/([a-zA-Z0-9-]+)/)?.[1];
let atlasPreferredLanguage = atlasCookieLanguage;
try {
  atlasPreferredLanguage = localStorage.getItem(atlasPreferenceKey) || atlasCookieLanguage;
} catch {
  // A blocked storage setting does not prevent detection.
}

function languageCandidates(language) {
  if (!language) return [];
  try {
    const locale = new Intl.Locale(language);
    const variants = [locale.baseName];
    if (locale.language === "zh") variants.push(locale.maximize().script === "Hant" ? "zh-TW" : "zh-CN");
    else if (locale.script) variants.push(locale.language + "-" + locale.script);
    const alias = {he: "iw", id: "in", yi: "ji"}[locale.language];
    if (alias) variants.push(alias);
    variants.push(locale.language);
    return variants;
  } catch {
    return [];
  }
}

function updateExternalLanguage(language) {
  const url = new URL("https://translate.google.com/translate");
  url.search = new URLSearchParams({sl: atlasSource, tl: language || "en", u: location.href});
  atlasExternalLink.href = url.href;
}

function rememberLanguage(language) {
  try {
    localStorage.setItem(atlasPreferenceKey, language);
  } catch {
    // The widget can still keep the choice in its cookie.
  }
}

const atlasInitialLanguage = languageCandidates(atlasPreferredLanguage || atlasBrowserLanguages[0]);
const atlasFallbackLanguage = atlasInitialLanguage.find(language => language === "zh-TW" || language === "zh-CN")
  || atlasInitialLanguage.at(-1);
updateExternalLanguage(atlasFallbackLanguage === atlasSource ? "en" : atlasFallbackLanguage);
const atlasOriginal = document.createElement("button");
atlasOriginal.type = "button";
atlasOriginal.textContent = "Italiano originale";
atlasOriginal.hidden = true;
atlasExternalLink.before(atlasOriginal);
atlasOriginal.addEventListener("click", () => {
  rememberLanguage(atlasSource);
  const scope = new URL("./", document.baseURI).pathname;
  for (const path of new Set(["/", scope, location.pathname])) {
    document.cookie = "googtrans=; Max-Age=0; Path=" + path;
    document.cookie = "googtrans=; Max-Age=0; Path=" + path + "; Domain=" + location.hostname;
  }
  location.reload();
});

function loadAtlasTranslator() {
  const script = document.createElement("script");
  script.src = "https://translate.google.com/translate_a/element.js?cb=initAtlasTranslation";
  script.async = true;
  atlasStatus.textContent = "Caricamento lingue… / Loading languages…";

  const observer = new MutationObserver(() => {
    const select = atlasLanguages.querySelector("select");
    if (!select || select.options.length < 2) return;
    select.setAttribute("aria-label", "Lingua di traduzione / Translation language");
    atlasStatus.textContent = "";
    clearTimeout(deadline);
    observer.disconnect();
    const available = new Map([...select.options].filter(option => option.value)
      .map(option => [option.value.toLowerCase(), option.value]));
    const wanted = atlasPreferredLanguage ? [atlasPreferredLanguage] : atlasBrowserLanguages;
    for (const language of wanted) {
      const candidates = languageCandidates(language);
      if (candidates.at(-1) === atlasSource) break;
      const match = candidates.map(candidate => available.get(candidate.toLowerCase())).find(Boolean);
      if (!match) continue;
      updateExternalLanguage(match);
      if (atlasCookieLanguage !== match && select.value !== match) {
        select.value = match;
        select.dispatchEvent(new Event("change", {bubbles: true}));
      }
      atlasOriginal.hidden = false;
      break;
    }
  });
  const fallback = () => {
    observer.disconnect();
    atlasStatus.textContent = "Selettore non disponibile. / Language picker unavailable.";
  };
  const deadline = setTimeout(fallback, 10000);
  observer.observe(atlasLanguages, {childList: true, subtree: true});
  script.addEventListener("error", () => {
    clearTimeout(deadline);
    fallback();
  }, {once: true});
  window.initAtlasTranslation = () => {
    new window.google.translate.TranslateElement({pageLanguage: atlasSource, autoDisplay: false}, atlasLanguages.id);
  };
  document.head.append(script);
}

atlasLanguage.addEventListener("toggle", () => {
  if (atlasLanguage.open && !window.initAtlasTranslation) loadAtlasTranslator();
});

atlasLanguages.addEventListener("change", event => {
  if (event.target.tagName !== "SELECT" || !event.target.value) return;
  if (event.isTrusted) rememberLanguage(event.target.value);
  atlasOriginal.hidden = false;
  updateExternalLanguage(event.target.value);
});

if (atlasInitialLanguage.length && atlasInitialLanguage.at(-1) !== atlasSource) loadAtlasTranslator();
