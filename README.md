# Skill Icons (self-hosted)

SVG tech logos for GitHub profiles and project READMEs, with light and dark versions where needed.

<p>
  <img src="./assets/python-dark.svg" width="48" alt="Python">
  <img src="./assets/golang.svg" width="48" alt="Go">
  <img src="./assets/c.svg" width="48" alt="C">
  <img src="./assets/cpp.svg" width="48" alt="C++">
  <img src="./assets/ruby.svg" width="48" alt="Ruby">
  <img src="./assets/rust-dark.svg" width="48" alt="Rust">
  <img src="./assets/java-dark.svg" width="48" alt="Java">
</p>

## About

This repo holds 2179 SVG files, including theme variants. I host my own copy so that the icon links in my READMEs keep working if another repo or service changes or goes away.

It is a standalone copy of [LelouchFR/skill-icons](https://github.com/LelouchFR/skill-icons), an enhanced version of the original [tandpfun/skill-icons](https://github.com/tandpfun/skill-icons).

## Combined image

Use the [icon builder](https://skill-icons-free.vercel.app) to pick icons and copy one link that shows them all in a single SVG:

```md
![My skills](https://skill-icons-free.vercel.app/api/icons?i=python,golang,docker)
```

![My skills](https://skill-icons-free.vercel.app/api/icons?i=python,golang,docker)

| Option | What it does |
|---|---|
| `i` | Icon names, separated by commas (up to 100) |
| `theme` | `auto` (default), `light` or `dark` |
| `perline` | Icons per line, from 1 to 50 (default 15) |

## Single icons

Browse [`assets/`](./assets) to find an icon. File names are lowercase.

| File | Use it for |
|---|---|
| `name.svg` | Logos with one version for all backgrounds |
| `name-dark.svg` | Dark backgrounds |
| `name-light.svg` | Light backgrounds |
| `name-auto.svg` | Switching by the viewer's browser or system theme |

**One version:**

```html
<img src="https://raw.githubusercontent.com/12fahed/skill-icons/main/assets/golang.svg" width="48" alt="Go">
```

**Light and dark versions, matching the viewer's GitHub theme:**

```html
<picture>
  <source media="(prefers-color-scheme: dark)" srcset="https://raw.githubusercontent.com/12fahed/skill-icons/main/assets/python-dark.svg">
  <img src="https://raw.githubusercontent.com/12fahed/skill-icons/main/assets/python-light.svg" width="48" alt="Python">
</picture>
```

These links are for my own READMEs. For stable links of your own, copy or fork this repo.

## Credits

All credit for the icons goes to the original projects and their contributors:

- [tandpfun/skill-icons](https://github.com/tandpfun/skill-icons): the original project
- [LelouchFR/skill-icons](https://github.com/LelouchFR/skill-icons): the enhanced version this repo is based on

If you like the icons, please star their repos.

## License

The original license terms still apply. See [LICENSE](./LICENSE) (LelouchFR) and [LICENSE-tandpfun](./LICENSE-tandpfun) (tandpfun).

Logos and brand names belong to their respective owners.
