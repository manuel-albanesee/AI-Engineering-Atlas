const fs = require("node:fs");
const path = require("node:path");
const vm = require("node:vm");

const root = path.join(__dirname, "..");
const read = file => fs.readFileSync(path.join(root, file), "utf8");
const home = read("index.html");
const template = read("risorsa.html");
const analytics = "<!-- Cloudflare Web Analytics --><script type='module' src='https://static.cloudflareinsights.com/beacon.min.js' data-cf-beacon='{\"token\": \"17604e0471a343fab559277b7fdf230e\", \"spa\": false}'></script><!-- End Cloudflare Web Analytics -->";
const {resources} = JSON.parse(home.match(/<script id="atlas-data"[^>]*>([\s\S]*?)<\/script>/)[1]);
const context = vm.createContext({document: {getElementById: () => null}, resources, URL});
vm.runInContext(read("assets/atlas.js"), context);
const ids = vm.runInContext("resources.map(resourceId)", context);
if (new Set(ids).size !== ids.length || ids.some(id => !/^[a-z0-9-]+$/.test(id))) {
  throw new Error("Invalid or duplicate resource identifiers");
}

const articleIds = new Set(ids.filter((id, index) => resources[index].sections?.length));
const readmeIds = new Set(vm.runInContext("resources.filter(resource => githubReadmeTarget(resource.url)).map(resourceId)", context));
for (const id of ids) {
  let pageTemplate = articleIds.has(id) ? template.replace(/atlas\.js\?v=[^"]+/, "atlas.js?v=jepa-practice-1") : template;
  if (readmeIds.has(id)) {
    pageTemplate = pageTemplate
      .replace(/atlas\.js\?v=[^"]+/, "atlas.js?v=github-readme-1")
      .replace(/atlas\.css\?v=[^"]+/, "atlas.css?v=github-readme-1");
  }
  const page = pageTemplate
    .replace("<head>", '<head>\n  <base href="../../">')
    .replace("<body>", '<body data-resource-id="' + id + '">')
    .replace('href="#main"', 'href="risorse/' + id + '/#main"')
    .replace("</body>", analytics + "\n</body>");
  const directory = path.join(root, "risorse", id);
  fs.mkdirSync(directory, {recursive: true});
  fs.writeFileSync(path.join(directory, "index.html"), page);
}
console.log("Generated " + ids.length + " resource pages");
