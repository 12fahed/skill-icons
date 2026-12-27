// Links use the address this page is served from. When testing on your own
// machine they use the public address instead.
const PUBLIC_URL = "https://skill-icons-free.vercel.app";
const BASE = ["localhost", "127.0.0.1"].includes(location.hostname) ? PUBLIC_URL : location.origin;
const MAX_ICONS = 100;

const $ = (id) => document.getElementById(id);
const tabs = [...document.querySelectorAll("[data-format]")];

let selected = [];
let format = "url";
let icons = []; // { name, terms, button }
let previewTimer;

function perLine() {
  const n = Math.round(Number($("perline").value));
  return n >= 1 ? Math.min(n, 50) : 15;
}

function query(theme) {
  let q = `/api/icons?i=${selected.map(encodeURIComponent).join(",")}`;
  if (theme !== "auto") q += `&theme=${theme}`;
  if (perLine() !== 15) q += `&perline=${perLine()}`;
  return q;
}

function snippet() {
  const theme = $("theme").value;
  const url = BASE + query(theme);
  if (format === "url") return url;
  const alt = selected.join(", ");
  if (format === "markdown") return `![${alt}](${url})`;
  if (theme !== "auto") return `<div>\n  <img src="${url}" alt="${alt}">\n</div>`;
  return [
    "<div>",
    "  <picture>",
    `    <source media="(prefers-color-scheme: dark)" srcset="${BASE + query("dark")}">`,
    `    <img src="${BASE + query("light")}" alt="${alt}">`,
    "  </picture>",
    "</div>",
  ].join("\n");
}

function hint() {
  if (format === "html") return "Works in a README and on any web page.";
  if ($("theme").value === "auto") {
    return "Auto follows the viewer's system theme. To follow their GitHub theme, use HTML.";
  }
  return format === "url" ? "Use this as the src of any image." : "Paste this into your README.";
}

function render() {
  const any = selected.length > 0;
  for (const icon of icons) icon.button.setAttribute("aria-pressed", selected.includes(icon.name));

  $("selected").replaceChildren(...selected.map(chip));
  for (const id of ["selected-area", "output", "clear"]) $(id).hidden = !any;
  $("empty").hidden = any;
  $("empty").textContent = "Choose an icon to start.";

  for (const tab of tabs) tab.setAttribute("aria-pressed", tab.dataset.format === format);
  $("code").textContent = any ? snippet() : "";
  $("hint").textContent = hint();
  $("copy").textContent = "Copy";

  // The preview is the real image. Wait for quick clicks to finish first.
  clearTimeout(previewTimer);
  if (!any) $("preview").hidden = true;
  else previewTimer = setTimeout(() => { $("preview").src = query($("theme").value); }, 200);
}

function toggle(name) {
  if (selected.includes(name)) selected = selected.filter((n) => n !== name);
  else if (selected.length < MAX_ICONS) selected.push(name);
  render();
}

function move(from, to) {
  if (to < 0 || to >= selected.length || from === to) return;
  selected.splice(to, 0, ...selected.splice(from, 1));
  render();
  $("selected").children[to].firstChild.focus();
}

function chip(name, index) {
  const button = document.createElement("button");
  button.type = "button";
  button.draggable = true;
  button.textContent = name;
  button.setAttribute("aria-label", `${name}, position ${index + 1}. Remove`);
  button.onclick = () => {
    toggle(name);
    const next = $("selected").children[Math.min(index, selected.length - 1)];
    (next ? next.firstChild : $("search")).focus();
  };
  button.onkeydown = (e) => {
    const step = { ArrowLeft: -1, ArrowRight: 1 }[e.key];
    if (step) { e.preventDefault(); move(index, index + step); }
  };
  button.ondragstart = (e) => {
    e.dataTransfer.setData("text/plain", String(index));
    e.dataTransfer.effectAllowed = "move";
    button.classList.add("dragging");
  };
  button.ondragend = () => button.classList.remove("dragging");

  const item = document.createElement("li");
  item.ondragover = (e) => e.preventDefault();
  item.ondrop = (e) => {
    e.preventDefault();
    const from = Number.parseInt(e.dataTransfer.getData("text/plain"), 10);
    if (from >= 0 && from < selected.length) move(from, index);
  };
  item.append(button);
  return item;
}

function filter() {
  const term = $("search").value.trim().toLowerCase();
  let shown = 0;
  for (const icon of icons) {
    const match = icon.terms.some((t) => t.includes(term));
    icon.button.hidden = !match;
    if (match) shown++;
  }
  $("message").textContent = shown ? "" : "No icons match your search.";
}

async function load() {
  const res = await fetch("/api/icons");
  if (!res.ok) throw new Error(`HTTP ${res.status}`);
  const { icons: names, aliases, themed } = await res.json();
  const isThemed = new Set(themed);

  icons = names.map((name) => {
    const button = document.createElement("button");
    button.type = "button";
    button.title = name;
    button.onclick = () => toggle(name);

    const img = document.createElement("img");
    img.loading = "lazy";
    img.width = img.height = 48;
    img.alt = "";
    img.src = `/assets/${name}${isThemed.has(name) ? "-auto" : ""}.svg`;

    const label = document.createElement("span");
    label.textContent = name;
    button.append(img, label);

    const short = Object.keys(aliases).filter((a) => aliases[a] === name);
    return { name, terms: [name, ...short], button };
  });
  $("grid").replaceChildren(...icons.map((i) => i.button));
  filter();
  render();
}

$("search").oninput = filter;
$("theme").onchange = render;
$("perline").oninput = render;
$("perline").onblur = () => { $("perline").value = perLine(); };
$("clear").onclick = () => { selected = []; render(); };
$("preview").onload = () => { $("preview").hidden = selected.length === 0; };
$("preview").onerror = () => {
  $("preview").hidden = true;
  $("empty").hidden = false;
  $("empty").textContent = "The preview could not load. Try fewer icons.";
};
for (const tab of tabs) tab.onclick = () => { format = tab.dataset.format; render(); };

$("copy").onclick = async () => {
  try {
    await navigator.clipboard.writeText($("code").textContent);
    $("copy").textContent = "Copied";
    setTimeout(() => { $("copy").textContent = "Copy"; }, 1500);
  } catch {
    // Clipboard blocked: select the text so that it can be copied by hand.
    getSelection().selectAllChildren($("code"));
  }
};

load().catch(() => {
  $("message").textContent = "The icons could not load. Reload the page to try again.";
});
