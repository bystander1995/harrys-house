# Harry's House

My personal web hub: every app I build, in one place, in Brighton & Hove Albion
blue and white. It's plain HTML, CSS and JavaScript with no build step, hosted
free on GitHub Pages.

**Live at:** https://bystander1995.github.io/harrys-house/

> This repository is public. Never put passwords or API keys in it.

## How it works

- The hub is a **shell**: a sidebar (a slide-out menu on phones) plus a main area
  that shows the chosen app inside the page, so you never leave the hub.
- Each app lives in **its own repo** with its own deployment. The hub only keeps a
  list of them in `apps.json` and never copies their code, so when an app is
  updated, the hub shows the new version straight away.
- Each app has its own address, e.g. `…/harrys-house/#/news`, so you can bookmark
  it. Opening the hub with no address takes you back to the app you had open last.
- Switching between apps keeps each one where you left it.

| File | What it does |
| --- | --- |
| `index.html`, `hub.css`, `hub.js` | The hub shell |
| `apps.json` | **The app list.** Add an app here. |
| `backup.js` | One **Backup & restore** for everything the hub saves on a device |
| `sync.js` | **🔄 Sync** between devices. Off until connected |
| `cloudflare/worker.js` | The tiny sync server you paste into Cloudflare (see `docs/CLOUDFLARE-SETUP.md`) |
| `pins.js` | Pinned favourites (☆), shown at the top of the home screen and of each Vault list |
| `sw.js` | Keeps a copy of the hub on the phone so it opens with no signal |
| `house.css` | Shared colours and styles any app can use (see below) |
| `apps/vault/` | The Vault app (projects, my GitHub apps, project ideas, toolkit and hub upgrades), kept inside this repo for now. It used to be called Lists |
| `apps/vault/projects-store.js` | Saves my projects (on each device for now). The Inbox uses it too |
| `apps/vault/ideas.json`, `apps/vault/toolkit.json`, `apps/vault/upgrades.json` | The Vault's data. Edit freely. |
| `apps/inbox/` | The Inbox: every new idea lands here, unsorted. `store.js` saves them, and the hub's big **Add idea** button uses it too |
| `apps/inbox/sorter.js`, `apps/inbox/capture.js` | The sorting rules (no AI): short titles, "to-do …" / "project …" commands, splitting a ramble, and answering questions in search |
| `apps/todo/` | The To-do app. `store.js` saves tasks; `starter.json` holds tasks added once on each device (new ones show up even on devices that already have a list) |
| `scripts/check-embeds.js` | Checks that each app allows being shown inside the hub |
| `embed-status.json` | Results of that check (written automatically) |
| `.github/workflows/check-embeds.yml` | Runs the check weekly and when `apps.json` changes |
| `manifest.json`, `icons/` | Let you add the hub to your Android home screen |

### Why plain HTML and no framework?

It's the same setup as the news app: nothing to install, nothing to build, and you
can edit any file right on GitHub and see it live a minute later. The hub is small
(a menu, some cards and frames), so a framework like React would add tools to learn
without making anything better. If it ever grows a lot, moving to Vite is easy.

## Adding a new app

1. Put the app online (for example its own repo on GitHub Pages).
2. Open `apps.json` on GitHub, click the pencil ✏️ and add an entry:

   ```json
   {
     "id": "recipes",
     "name": "Recipes",
     "icon": "🍲",
     "url": "https://bystander1995.github.io/recipes/",
     "description": "One line about what it does.",
     "repo": "https://github.com/bystander1995/recipes"
   }
   ```

   `id` is the address (`#/recipes`): lowercase letters, numbers and dashes only.
   `url` must start with `https://`, or be a folder inside this repo like `apps/vault/`.
   Remember the comma between entries.
3. Click **Commit changes**. In about a minute it's in the menu and on the home page.

The **Check apps** Action then runs by itself. If the new app refuses to be shown
inside other pages, you'll see a yellow warning in the Actions tab, and the hub
shows that app with an "Open in new tab" button and exactly what to change.

Apps on `bystander1995.github.io` (any of my GitHub Pages sites) always work,
because they're on the same site as the hub.

## Using the shared look in another app

Add this to the app's `<head>`:

```html
<link rel="stylesheet" href="https://bystander1995.github.io/harrys-house/house.css">
```

Then use the colours, e.g. `color: var(--hh-blue);` or `background: var(--hh-bg);`,
and the ready-made classes `hh-card`, `hh-btn`, `hh-input`, `hh-pill` and `hh-stripes`.

| Token | Colour | Use |
| --- | --- | --- |
| `--hh-blue` | `#0057B8` | Buttons, links, active items |
| `--hh-blue-dark` | `#003F87` | Hover |
| `--hh-blue-tint` | `#E7EEF8` | Soft highlight |
| `--hh-bg` | `#F7F5F0` | Off-white page background |
| `--hh-surface` | `#FFFFFF` | Cards |
| `--hh-ink` | `#0B1F3A` | Dark navy text |
| `--hh-muted` | `#5A6478` | Secondary text |
| `--hh-line` | `#E3DFD6` | Borders |

## Editing the Vault

`apps/vault/ideas.json`, `apps/vault/toolkit.json` and `apps/vault/upgrades.json` hold the data, one `{ … }`
per row. Edit them on GitHub like `apps.json`. To change an idea's status, change
its `"status"` to `Not started`, `Exploring`, `In progress`, `Done` or `Dropped`.

## The home screen

One search box finds anything in the hub (apps, Inbox, to-dos, projects, ideas,
tools and upgrades). Below it: pinned favourites, the newest Inbox ideas, the top
to-dos and the latest AI news from the News tracker. Tap ☆ on any app card or
Vault item to pin it.

The Vault's **Apps** tab finds every app published with GitHub Pages by itself
(it leaves out this hub and the padel app). It asks GitHub at most once an hour.

## Sorting rules (no AI)

When you add an idea (with **+ Add idea** or in the Inbox):
- Start with **“to-do”** (or “remind me to”) and it goes straight to To-do. Start
  with **“project”** and it becomes a project. Everything else lands in the Inbox
  with a short title.
- Say several things at once with **“and also”**, **“oh and”**, a new line or
  “;” between them, and each becomes its own item.
- A message shows where it went, with **Undo**.

In the search box, ask a question like “what was that synth idea?” (or tap 🎤 and
say it) and the best matches come first. These are simple rules, so they're
rough. The AI options to review are #42 to #44 in Vault → Hub upgrades.

## Projects

In the **Vault**, the **Projects** tab lists my projects. Create one there, tap
**→ Project** on any project idea, or tap **→ Project** on an Inbox idea. Each
project has a status, notes, Edit, Delete and **+ To-do**. Like the to-do list,
projects are saved on each device, or on every device once sync is connected.

## The to-do list

Add tasks in **To-do**, or tap **+ To-do** on any idea, tool or upgrade in the **Vault** to send
it over (it remembers where it came from). Tick tasks off, edit them with ✎ and
reorder them with the arrows.

The list and the Inbox are saved **on each device** (in the browser), unless sync
is connected (below). To back up everything, or copy it to another device, open
the menu and tap **💾 Backup & restore**, tap **Back up everything**, then
**Restore from a backup file** on the other device. The home page reminds you if
you haven't backed up for a week.

## Sync between devices (optional)

Open the menu and tap **🔄 Sync**. Once connected, to-dos, Inbox ideas, projects
and pins stay the same on the phone and the computer. It uses a tiny free server
of your own on Cloudflare (`cloudflare/worker.js`). It's **off until you connect
it**, and the hub works the same without it. Set-up steps:
[docs/CLOUDFLARE-SETUP.md](docs/CLOUDFLARE-SETUP.md).

The Worker address and sync code are saved on each device only (never in a
backup file or this repo). If both devices change the same thing, the newest
change wins.

## Running it on your computer

You need any small web server (opening `index.html` directly won't load the JSON files):

```bash
python3 -m http.server 8000
# then open http://localhost:8000
```

Run the tests with `node --test scripts/*.test.*`.

## Deploying (one-time setup)

1. **Settings → General → Danger Zone → Change visibility → Public.**
   (Free GitHub Pages needs a public repo.)
2. **Settings → Pages → Build and deployment → Source: Deploy from a branch**,
   Branch: **main**, folder **/ (root)** → **Save**.
3. Wait a minute, then open https://bystander1995.github.io/harrys-house/.
4. Optional: **Actions → Check apps → Run workflow** to run the first embed check.

After that, every commit to `main` goes live by itself.

### On your Android phone

Open the link in Chrome, tap **⋮ → Add to Home screen**, and the hub opens like an app.
