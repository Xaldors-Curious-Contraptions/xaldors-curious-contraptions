# Xaldor's Curious Contraptions — site scaffold

A plain HTML/CSS static site, ready for GitHub Pages. No build step, no
external assets (all decoration is CSS/SVG-free shapes in `style.css`).

## Files

| File         | What it is                                             |
|--------------|--------------------------------------------------------|
| `index.html` | Workshop home page: hero, featured project, other work |
| `fly.html`   | Smart Fly USB specimen page (summary + honesty label)  |
| `style.css`  | The whole look: PS1/N64 retro × esoteric lab notebook  |
| `README.md`  | This file                                              |

## The site name (single obvious place)

The site's name is **Xaldor's Curious Contraptions**. It lives in
`index.html`, marked with `<!-- SITE TITLE -->` comments in three spots
(the `<title>` tag, the big `<h1>` header, and the footer line), with
matching marked spots in `fly.html`.

To rename the site later:

1. In `index.html` and `fly.html`, search for `SITE TITLE` — change the
   name text at each marked spot (also the `<title>` tags).
2. Update the first line of this README to match.

That's it — the name appears nowhere else.

## Publishing on GitHub Pages

1. Create a new GitHub repository (for a user site, name it
   `<your-username>.github.io`; for a project site, any name works).
2. Push the contents of this folder to the repository root, so
   `index.html` sits at the top level.
3. In the repo: **Settings → Pages → Build and deployment → Source:
   Deploy from a branch**, pick your main branch and `/ (root)`, save.
4. GitHub Pages publishes within a minute or two at
   `https://<your-username>.github.io/` (user site) or
   `https://<your-username>.github.io/<repo>/` (project site).

To preview locally before pushing, just open `index.html` in a browser —
everything is relative paths and plain files.

## Adding a project card

On `index.html`, copy one of the `<article class="card"> … </article>`
blocks in the "Also From the Workshop" section (or replace one of the
dashed "SPECIMEN SLOT RESERVED" cards) and edit:

- `<h3>` — the project name
- the `<p>` — one honest line about what it is
- optionally add `<span class="status">…</span>` for its state
  (e.g. `IN PRODUCTION`, `LIVE`), or `class="status planned"` for a
  dashed, not-yet outline

If the project gets its own page, copy `fly.html` as the template:
keep the header/footer, swap the hero and the specimen-notes table,
and add a nav link in both pages' `<nav class="site">`.

## House rules for copy on this site

- No invented download links, prices, or release dates. A project is
  described as it actually is (Smart Fly USB: "in production, launching
  the week of Jan 2, 2027").
- Every claim about the fly brain stays inside its honesty label:
  reduced circuit edition, the brain does not learn, the attachment learns.

## Support

If you enjoy Xaldor's Curious Contraptions, you can support the work here:

- Ko-fi: https://ko-fi.com/xsaltbath/shop
- itch.io: https://modernized-mages.itch.io
