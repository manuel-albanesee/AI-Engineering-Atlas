# AI Engineering Atlas

**Exploring AI beyond the prototype.**

Una selezione personale e in continua evoluzione di risorse, ricercatori, progetti e metodologie che incontro durante il mio percorso di esplorazione dell'intelligenza artificiale applicata alla produzione industriale e allo sviluppo software serio.

Curato da Manuel Albanese.

## Consultazione

La [home dell’Atlas](https://manuel-albanesee.github.io/AI-Engineering-Atlas/) raccoglie i percorsi pratici, le risorse in evidenza e le fonti. Il [catalogo](https://manuel-albanesee.github.io/AI-Engineering-Atlas/catalogo.html) ha filtri e ricerca condivisibili tramite URL. Ogni risorsa ha una scheda con la fonte originale e, se presente, il player integrato o un link per vedere il video sul sito originale.

GitHub Pages pubblica dalla radice di `main`. Per un’anteprima locale, esegui `python -m http.server` dalla radice del repository e apri `http://localhost:8000/`.

## Perimetro editoriale

- Jake Van Clief / RinDig
- Kem_Glitch / Glitch Cat Club
- ChiefGyk3D
- Lauren Tan / SpaceXSI / pstack
- DEF CON / AI Village: AI security, red teaming autorizzato, threat modeling e difese.
- AI Engineer: talk pertinenti a context, knowledge, memory, skills, harness, routing, evals e governance.

I riferimenti di base sono una bibliografia stabile, non ulteriori soggetti del monitoraggio. Aggiornamento settimanale previsto tramite agente ChatGPT. Le risorse non riconfermate sono esplicitamente marcate; un link verificato non implica validazione scientifica. Nessuna affiliazione con gli autori, nessuna riproduzione di contenuti riservati.

## Selezioni del curatore

Il talk [Why Agentic Systems Need Ontologies](https://www.youtube.com/watch?v=Sir59K8ZDPU) è una risorsa prioritaria. Conservare il flag `featured`, i link alternativi `videoUrl` e il flag `curated` per le risorse della selezione personale. Le risorse selezionate possono apparire anche nella pagina della fonte che le ha pubblicate. Verificare i metadati dei nuovi video sulle fonti originali. Il monitoraggio settimanale segue le fonti sopra elencate.

## Manutenzione

Il catalogo JSON è incorporato nel blocco `script#atlas-data` di `index.html`. Aggiornare `resources`, `updated` e `history`, mantenendo URL univoci e struttura esistente. Verificare fonti primarie e date; distinguere preprint, documentazione, esperimenti e divulgazione. Non inventare metriche o risultati. Conservare lo storico e non effettuare commit in assenza di novità rilevanti.

Conservare gli `id` pubblicati perché servono agli URL delle schede e ai link dei percorsi pratici. Ogni voce di `related` rimanda all’`id` di una scheda e contiene il motivo del collegamento in `reason`.

`videoEmbed` accetta un URL YouTube verificato per i talk con pagina testuale separata, oppure `false` per un video con incorporamento disabilitato. Conservare `videoUrl` per il materiale video collegato alla fonte.

## Indirizzi delle risorse

Dopo aver aggiornato il catalogo in `index.html` o il modello `risorsa.html`, esegui
`node scripts/generate-resource-pages.cjs` e includi le pagine generate sotto
`risorse/` nel commit. Gli indirizzi precedenti con `?risorsa=` reindirizzano
alla scheda corrispondente. Se rimuovi una risorsa, rimuovi anche la sua cartella.
