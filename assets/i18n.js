"use strict";

const atlasLanguage = document.getElementById("atlas-language");
const atlasLanguages = document.getElementById("atlas-languages");
const atlasStatus = document.getElementById("atlas-language-status");
const atlasSource = document.documentElement.lang;
const atlasExternal = new URL("https://translate.google.com/translate");
atlasExternal.search = new URLSearchParams({sl: atlasSource, tl: "en", u: location.href});
document.getElementById("atlas-translate-external").href = atlasExternal.href;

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

// The Google widget keeps the visitor's choice in its own cookie.
if (document.cookie.split("; ").some(value => value.startsWith("googtrans=/it/"))) {
  atlasLanguage.open = true;
  loadAtlasTranslator();
}
