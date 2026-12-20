# Games site

A static website for browser games. Everything in `public/` is the finished site: upload that
folder to any static host. The tool needs Node.js 20.12 or newer and has nothing to install.

## Preview

```powershell
node manage.mjs serve
```

Then open http://localhost:8080. Opening the HTML files directly won't run most games.

## Add a game

Export it for the web, then point to the folder that contains the exported `index.html`:

```powershell
node manage.mjs add "C:\path\to\web build" --title "My Game" --description "What it is." --controls "WASD to move" --cover "C:\path\to\cover.png"
```

Covers look best at 1280x720. Without one, the title is shown on the game's colour.
The build is copied, so your original folder is never changed.

| Task | Command |
| --- | --- |
| Copy in a new version of a build | `node manage.mjs update gravity-well` |
| Remove a game | `node manage.mjs remove gravity-well` |
| Regenerate pages after editing the files below | `node manage.mjs build` |

- `site.json`: site name, tagline, and `url`. Set `url` to the site's public address once you have
  one, so links shared in chats show the cover image.
- `games.json`: the text and colour of each game. The order here is the order on the home page.
- `public/assets/style.css`: the look of the site.

Don't edit the `index.html` files in `public/`; they are regenerated.

## Export settings

- **Godot 4**: in the Web export preset, leave Thread Support off.
- **Unity**: any compression setting works. Brotli and Gzip files are unpacked when added, because
  they otherwise need special server settings.
- **Anything else** (three.js, Phaser, plain JavaScript): it needs an `index.html` and relative
  file paths (`js/game.js`, not `/js/game.js`).

## Hosting

Pushing to the `main` branch on GitHub publishes `public/` through `.github/workflows/pages.yml`.
In the repository, Settings > Pages > Source must be set to **GitHub Actions** once.

After adding or updating a game:

```powershell
git add -A
git commit -m "Update games"
git push
```

`.gitignore` is an allowlist: game source folders kept here are not published.

The site works from a domain root or a subfolder. Check the host's limit per file: Godot's
`.wasm` is about 38 MB, which fits GitHub Pages (100 MB) but not Cloudflare Pages (25 MB).

Games share the site's address, and so its browser storage. Only add games you trust, and give
each its own save key.
