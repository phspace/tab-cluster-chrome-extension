# Domain Tab Grouper

A Manifest V3 extension for Chrome and Brave that automatically puts tabs into named tab groups based on domain rules you define.

For example, with these rules:

| Pattern              | Group name | Color |
| -------------------- | ---------- | ----- |
| `*.staging.example.com` | `staging` | blue  |
| `*.prod.example.com`    | `prod`    | green |

every tab on `*.staging.example.com` lands in one `staging` group, and every tab on `*.prod.example.com` lands in one `prod` group.

## Build

Requires [Node.js](https://nodejs.org/) (npm included).

```bash
git clone <repo-url>
cd tab-cluster
npm install
npm run build
```

This writes the unpacked extension into `dist/`.

Optional: create a zip for sharing or sideloading:

```bash
npm run package
```

That produces `domain-tab-grouper.zip` in the project root (same contents as `dist/`).

## Install in Chrome

1. Open `chrome://extensions`.
2. Enable **Developer mode** (toggle in the top right).
3. Click **Load unpacked**.
4. Select the `dist/` folder from this project.
5. Pin the extension if you want, then click its toolbar icon to open settings.

After you change code, run `npm run build` again, then click the refresh icon on the extension card in `chrome://extensions`.

## Install in Brave

1. Open `brave://extensions`.
2. Enable **Developer mode** (toggle in the top right).
3. Click **Load unpacked**.
4. Select the `dist/` folder from this project.
5. Pin the extension if you want, then click its toolbar icon to open settings.

After you change code, run `npm run build` again, then click the refresh icon on the extension card in `brave://extensions`.

## Usage

1. Open the settings page and add a rule: a domain pattern, an optional group name (defaults to the first non-wildcard label), and a color.
2. New tabs, tabs that navigate to a matching host, and tabs that are unpinned are grouped automatically. Saving rules also regroups open tabs. The "Group all open tabs" button does the same on demand.
3. The first matching rule wins. Use Up and Down to put specific patterns above general ones.

Pattern notes:

- `*` matches any characters, including dots, so `*.staging.example.com` matches `a.staging.example.com` and `x.y.staging.example.com`.
- A leading `*.` requires a subdomain. Add `staging.example.com` as a separate rule to include the bare host.
- Only the hostname is matched. Schemes, ports and paths in a pattern are ignored.

## Behavior and limits

- Groups are per window, so the same rule creates one group in each window that has matching tabs.
- Pinned tabs and non-http(s) pages (`chrome://`, `about:`) are never grouped.
- A tab you drag out of a group stays out until it navigates again.
- Rules are stored in `chrome.storage.sync`, so they follow your browser profile if sync is on.
- The `tabs` permission is needed to read tab URLs. Chrome describes it as "read your browsing history". The extension does not send data anywhere.
- Incognito windows are not covered unless you enable "Allow in Incognito" for the extension.

## Development

```bash
npm run watch      # rebuild src/ on change (public/ is copied once at start)
npm run typecheck
npm test           # unit tests for the rule engine
npm run package    # build and zip dist/ for distribution
```

Layout:

- `src/rules.ts`: glob matching, validation, rule sanitizing (pure, unit-tested)
- `src/grouping.ts`: tab grouping with Chrome APIs, serialized to avoid duplicate groups
- `src/background.ts`: service worker listeners
- `src/options.ts` and `public/options.html`: settings page
- `public/manifest.json`: extension manifest
