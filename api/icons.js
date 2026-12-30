// GET /api/icons?i=python,go,c&theme=dark&perline=10  -> one combined SVG
// GET /api/icons                                      -> JSON list of icon names
const fs = require("fs");
const path = require("path");

const ASSETS = path.join(__dirname, "..", "assets");
const THEMES = ["auto", "light", "dark"];
const DEFAULT_PER_LINE = 15;
const MAX_PER_LINE = 50;
const MAX_ICONS = 100;
const MAX_BYTES = 4_000_000; // Vercel rejects responses over 4.5 MB
const ICON = 256; // icon size in SVG units
const CELL = 300; // icon plus gap
const SCALE = 48 / ICON; // icons are shown at 48px

const ALIASES = {
  "js": "javascript",
  "ts": "typescript",
  "py": "python",
  "tailwind": "tailwindcss",
  "vue": "vuejs",
  "nuxt": "nuxtjs",
  "go": "golang",
  "cf": "cloudflare",
  "wasm": "webassembly",
  "postgres": "postgresql",
  "k8s": "kubernetes",
  "next": "nextjs",
  "mongo": "mongodb",
  "md": "markdown",
  "ps": "photoshop",
  "ai": "illustrator",
  "pr": "premiere",
  "ae": "aftereffects",
  "scss": "sass",
  "sc": "scala",
  "net": "dotnet",
  "gatsbyjs": "gatsby",
  "gql": "graphql",
  "vlang": "v",
  "amazonwebservices": "aws",
  "bots": "discordbots",
  "express": "expressjs",
  "googlecloud": "gcp",
  "mui": "materialui",
  "windi": "windicss",
  "unreal": "unrealengine",
  "nest": "nestjs",
  "ktorio": "ktor",
  "pwsh": "powershell",
  "au": "audition",
  "rollup": "rollupjs",
  "rxjs": "reactivex",
  "rxjava": "reactivex",
  "ghactions": "githubactions",
  "sklearn": "scikitlearn",
  "vb": "visualbasic",
  "an": "animate",
  "ca": "capture",
  "cc": "creativecloud",
  "ch": "characteranimator",
  "me": "mediaencoder",
  "pl": "prelude",
  "ru": "premiererush",
  "fs": "fuse",
  "id": "indesign",
  "ic": "incopy",
  "sp": "adobespark",
  "dw": "dreamweaver",
  "dn": "dimension",
  "ar": "aero",
  "psc": "photoshopclassic",
  "psx": "photoshopexpress",
  "lr": "lightroom",
  "lrc": "lightroomclassic",
  "fr": "fresco",
  "pf": "portfolio",
  "st": "stock",
  "be": "behance",
  "br": "bridge",
  "million": "millionjs",
  "asm": "assembly",
  "pop": "popos",
  "nix": "nixos",
  "hc": "holyc",
  "yml": "yaml",
  "twitter": "x",
  "arc": "arcbrowser",
  "hf": "huggingface",
  "sqla": "sqlalchemy",
  "notepad++": "notepadpp",
  "jq": "jqlang",
};

const files = new Set(
  fs.readdirSync(ASSETS).filter((f) => f.endsWith(".svg")).map((f) => f.slice(0, -4))
);
const names = [...new Set([...files].map((f) => f.replace(/-(auto|light|dark)$/, "")))].sort();
const themed = names.filter((n) => !files.has(n)); // have auto, light and dark files
const known = new Set(names);

function resolve(input) {
  const name = input.trim().toLowerCase();
  if (known.has(name)) return name;
  return Object.hasOwn(ALIASES, name) ? ALIASES[name] : null;
}

// Icons reuse ids ("Vector", "Group") and some have broad CSS rules ("path { ... }").
// Give each icon its own ids and nest its CSS under its own group, so that icons
// cannot change each other's colours.
function isolate(svg, scope) {
  const ids = new Set([...svg.matchAll(/\sid="([^"]+)"/g)].map((m) => m[1]));
  const rename = (id) => (ids.has(id) ? `${scope}-${id}` : id);

  return svg
    .replace(/(\sid=")([^"]+)"/g, (_, attr, id) => `${attr}${rename(id)}"`)
    .replace(/(href="#)([^"]+)"/g, (_, attr, id) => `${attr}${rename(id)}"`)
    .replace(/url\(#([^)]+)\)/g, (_, id) => `url(#${rename(id)})`)
    .replace(/(<style[^>]*>)([\s\S]*?)(<\/style>)/g, (_, open, css, close) => {
      const renamed = css.replace(/#([\w-]+)/g, (_, id) => `#${rename(id)}`);
      return `${open}#${scope} {${renamed}}${close}`;
    });
}

function combine(iconNames, theme, perLine) {
  const cells = iconNames.map((name, i) => {
    const file = files.has(name) ? name : `${name}-${theme}`;
    const scope = `i${i}`;
    const svg = isolate(fs.readFileSync(path.join(ASSETS, `${file}.svg`), "utf8"), scope)
      // Same size for every icon, whatever its file says.
      .replace(/<svg[^>]*>/, (tag) =>
        tag.replace(/\s(width|height)="[^"]*"/g, "").replace("<svg", `<svg width="${ICON}" height="${ICON}"`)
      );
    const x = (i % perLine) * CELL;
    const y = Math.floor(i / perLine) * CELL;
    return `<g id="${scope}" transform="translate(${x} ${y})">${svg}</g>`;
  });

  const gap = CELL - ICON;
  const width = Math.min(iconNames.length, perLine) * CELL - gap;
  const height = Math.ceil(iconNames.length / perLine) * CELL - gap;
  return (
    `<svg xmlns="http://www.w3.org/2000/svg" width="${width * SCALE}" height="${height * SCALE}" ` +
    `viewBox="0 0 ${width} ${height}" fill="none">${cells.join("")}</svg>`
  );
}

module.exports = (req, res) => {
  const query = new URL(req.url, "http://localhost").searchParams;

  // Vercel's CDN keeps good responses until the next deployment, so repeat views
  // of a README do not run this function. browserSeconds is how long a browser may
  // reuse its own copy without asking.
  const send = (status, type, body, browserSeconds = 86400) => {
    res.statusCode = status;
    res.setHeader("Content-Type", `${type}; charset=utf-8`);
    res.setHeader(
      "Cache-Control",
      status === 200 ? `public, max-age=${browserSeconds}, s-maxage=31536000` : "no-store"
    );
    res.end(body);
  };
  const fail = (status, message) => send(status, "text/plain", message);

  if (!query.has("i")) {
    // 0: the page always asks for the current list, so new icons show at once.
    return send(200, "application/json", JSON.stringify({ icons: names, themed, aliases: ALIASES }), 0);
  }

  const theme = query.get("theme") || "auto";
  if (!THEMES.includes(theme)) return fail(400, "theme must be auto, light or dark");

  const perLine = Number(query.get("perline") || DEFAULT_PER_LINE);
  if (!Number.isInteger(perLine) || perLine < 1 || perLine > MAX_PER_LINE) {
    return fail(400, `perline must be a whole number from 1 to ${MAX_PER_LINE}`);
  }

  const requested = query.get("i").split(",").filter((s) => s.trim());
  if (requested.length > MAX_ICONS) return fail(400, `Use at most ${MAX_ICONS} icons`);

  // Unknown names are skipped, so one typo does not break the whole image.
  const found = requested.map(resolve).filter(Boolean);
  if (!found.length) return fail(400, "No known icons in i");

  const svg = combine(found, theme, perLine);
  if (Buffer.byteLength(svg) > MAX_BYTES) return fail(413, "Image too large, use fewer icons");

  res.setHeader("Content-Security-Policy", "default-src 'none'; style-src 'unsafe-inline'");
  return send(200, "image/svg+xml", svg);
};

// Used by scripts/sync-icons.js
module.exports.ALIASES = ALIASES;
module.exports.isolate = isolate;
