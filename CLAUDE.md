# Ground rules for Harry's House

The owner is a beginner and this repository is **public**.

## What this is
- A hub shell that shows Harry's apps inside the page (iframes). The app list is `apps.json`.
- The hub never copies an app's code. Each app has its own repo and deployment.
- Small apps may live in `apps/<name>/` until they need their own repo.
- Do not add the padel / Court Log app (`padel-tracker-app`) or anything about it. Harry asked for it to be left out.

## The code
- Plain HTML, CSS and JavaScript. No build tools, no frameworks, no npm packages.
- Relative paths everywhere: the site is served from `/harrys-house/`, not `/`.
- Colours and shared styles come from `house.css` tokens (Brighton & Hove Albion: `--hh-blue` #0057B8, off-white `--hh-bg` #F7F5F0, navy text). Don't hard-code new colours in apps.
- Must work well on an Android phone (the sidebar becomes a slide-out menu under 800px).
- Put text from data files into the page with `textContent`, never `innerHTML`, and only link to `https://` URLs.

## Cost and secrets
- Free only: GitHub Pages and GitHub Actions.
- Never put passwords, tokens or API keys in the repo.

## Working with the owner
- Explain changes in plain English and say how to check them on the phone.
- Ask before making big assumptions about Harry's other projects.
