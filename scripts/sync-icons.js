// Adds icons that the upstream repos have and this repo does not.
// Existing icons are never changed. Run: node scripts/sync-icons.js [summary.md]
// .github/workflows/sync-icons.yml runs this every night and opens a pull request.
const fs = require("fs");
const path = require("path");
const { ALIASES, isolate } = require("../api/icons.js");

const ROOT = path.join(__dirname, "..");
const ASSETS = path.join(ROOT, "assets");
const README = path.join(ROOT, "README.md");
const IGNORE = path.join(__dirname, "ignore-icons.txt");

// In order of preference, for icons that both repos have.
const SOURCES = [
  { repo: "LelouchFR/skill-icons", folder: "assets" },
  { repo: "tandpfun/skill-icons", folder: "icons" },
];

const MAX_BYTES = 500_000;
// "Spotify-Dark.svg" -> name "Spotify", theme "Dark". The theme is optional.
const FILE_NAME = /^(.+?)(?:-(auto|light|dark))?\.svg$/i;
const SAFE_NAME = /^[a-z0-9]+$/;

function parse(file) {
  const match = FILE_NAME.exec(file);
  return match && { name: match[1].toLowerCase(), theme: (match[2] || "single").toLowerCase() };
}

async function github(url) {
  const headers = { Accept: "application/vnd.github+json", "User-Agent": "sync-icons" };
  if (process.env.GITHUB_TOKEN) headers.Authorization = `Bearer ${process.env.GITHUB_TOKEN}`;
  const res = await fetch(`https://api.github.com/repos/${url}`, { headers });
  if (!res.ok) throw new Error(`GitHub returned ${res.status} for ${url}`);
  return res.json();
}

// Returns Map(name -> { single, auto, light, dark }), where each value is a blob id.
async function listIcons({ repo, folder }) {
  const { tree, truncated } = await github(`${repo}/git/trees/HEAD?recursive=1`);
  if (truncated) throw new Error(`The file list of ${repo} is incomplete`);

  const icons = new Map();
  for (const { path: file, type, sha } of tree) {
    if (type !== "blob" || path.posix.dirname(file) !== folder) continue;
    const parsed = parse(path.posix.basename(file));
    if (!parsed) continue;
    if (!icons.has(parsed.name)) icons.set(parsed.name, {});
    icons.get(parsed.name)[parsed.theme] = sha;
  }
  // Fail loudly if the folder was moved, instead of finding nothing every night.
  if (!icons.size) throw new Error(`No icons found in ${repo}/${folder}`);
  return icons;
}

async function download(repo, sha) {
  const { content } = await github(`${repo}/git/blobs/${sha}`);
  return Buffer.from(content, "base64").toString("utf8");
}

// Returns the reason an SVG is not acceptable, or null.
function problem(svg) {
  if (Buffer.byteLength(svg) > MAX_BYTES) return "file is too large";
  const root = /^\s*(?:<\?xml[^>]*>\s*)?(?:<!--[\s\S]*?-->\s*)*<svg\b[^>]*>/.exec(svg);
  if (!root || !/<\/svg>\s*$/.test(svg)) return "not a plain SVG file";
  if (!/\sviewBox="/.test(root[0])) return "no viewBox";
  if (/<(script|iframe|object|embed)\b/i.test(svg)) return "contains a script or embedded page";
  if (/\son[a-z]+\s*=/i.test(svg) || /javascript:/i.test(svg)) return "contains a script";
  if (/<!(DOCTYPE|ENTITY)/i.test(svg)) return "contains a DOCTYPE or ENTITY";
  if (/@import/i.test(svg)) return "loads an external file";
  const links = [
    ...svg.matchAll(/\b(?:href|src)\s*=\s*["']\s*([^"']*)/gi),
    ...svg.matchAll(/url\(\s*["']?\s*([^"')]*)/gi),
  ];
  if (links.some(([, link]) => !/^(#|data:image\/(png|jpeg|webp);)/i.test(link))) {
    return "loads an external file";
  }
  return null;
}

// Combines a light and a dark file into one that follows the viewer's theme.
function makeAuto(name, light, dark) {
  const part = (theme, svg) => {
    const id = `${name}-${theme}`;
    const inner = isolate(svg.slice(svg.indexOf("<svg")).trim(), id).replace(/<svg[^>]*>/, (tag) =>
      tag.replace(/\s(width|height)="[^"]*"/g, "").replace("<svg", '<svg width="256" height="256"')
    );
    return `<g id="${id}">${inner}</g>`;
  };
  return `<svg xmlns="http://www.w3.org/2000/svg" xmlns:xlink="http://www.w3.org/1999/xlink" width="256" height="256" viewBox="0 0 256 256" fill="none">
<style>
#${name}-light {display: none}
@media (prefers-color-scheme: light) {
    #${name}-light {display: inline}
    #${name}-dark {display: none}
}
</style>
${part("dark", dark)}
${part("light", light)}
</svg>
`;
}

// Returns { files: { fileName: content } } or { reason }.
async function prepare(repo, name, blobs) {
  if (!SAFE_NAME.test(name)) return { reason: "name has unsupported characters" };

  const themed = blobs.light && blobs.dark;
  if (!themed && !blobs.single) return { reason: "light or dark version is missing" };

  const files = {};
  for (const theme of themed ? ["light", "dark", "auto"] : ["single"]) {
    if (!blobs[theme]) continue;
    const svg = await download(repo, blobs[theme]);
    const reason = problem(svg);
    if (reason) return { reason };
    files[theme === "single" ? `${name}.svg` : `${name}-${theme}.svg`] = svg;
  }
  if (themed && !blobs.auto) {
    files[`${name}-auto.svg`] = makeAuto(name, files[`${name}-light.svg`], files[`${name}-dark.svg`]);
  }
  return { files };
}

async function main() {
  const svgFiles = () => fs.readdirSync(ASSETS).filter((f) => f.endsWith(".svg"));
  const have = new Set(svgFiles().map((f) => parse(f).name));
  const ignored = new Set(
    fs.readFileSync(IGNORE, "utf8").split("\n").map((l) => l.replace(/#.*/, "").trim().toLowerCase()).filter(Boolean)
  );
  const known = (name) =>
    have.has(name) || ignored.has(name) || (Object.hasOwn(ALIASES, name) && have.has(ALIASES[name]));

  const added = [];
  const skipped = [];
  for (const source of SOURCES) {
    for (const [name, blobs] of await listIcons(source)) {
      if (known(name)) continue;
      const { files, reason } = await prepare(source.repo, name, blobs);
      if (reason) {
        // Names come from other repos: keep only plain characters in the report.
        skipped.push({ name: name.replace(/[^\w.+-]/g, "?"), repo: source.repo, reason });
        continue;
      }
      for (const [file, svg] of Object.entries(files)) fs.writeFileSync(path.join(ASSETS, file), svg);
      have.add(name);
      added.push({ name, repo: source.repo, files: Object.keys(files).sort() });
    }
  }

  if (added.length) {
    const readme = fs.readFileSync(README, "utf8");
    fs.writeFileSync(README, readme.replace(/holds \d+ SVG files/, `holds ${svgFiles().length} SVG files`));
  }

  const lines = [`New icons: ${added.length}`, ""];
  if (added.length) {
    lines.push("| Icon | Source | Files |", "|---|---|---|");
    for (const a of added) {
      lines.push(`| ${a.name} | [${a.repo}](https://github.com/${a.repo}) | ${a.files.map((f) => `\`${f}\``).join(", ")} |`);
    }
    lines.push("", "Look at the images in the **Files changed** tab before you merge.");
    lines.push("To reject an icon for good, add its name to `scripts/ignore-icons.txt` on `main`.");
  }
  if (skipped.length) {
    lines.push("", "Not added:", "");
    for (const s of skipped) lines.push(`- \`${s.name}\` from ${s.repo}: ${s.reason}`);
  }
  const summary = lines.join("\n") + "\n";
  console.log(summary);
  if (process.argv[2]) fs.writeFileSync(process.argv[2], summary);
}

main().catch((error) => {
  console.error(error.message);
  process.exit(1);
});
