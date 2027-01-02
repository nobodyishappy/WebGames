# Games site

A website for browser games. Everything in `public/` is the finished site, and works on any static
host; only ratings and comments need the small server in `server/`. The tool needs Node.js 20.12 or
newer (22.13 to try ratings in the preview) and has nothing to install.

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

`--spine` is the picture on the spine of the case, with the title drawn into it running downwards.
Make it 148x652: it fills everything below the white "Nobody's" label, and the small mark covers the
bottom tenth. Without one, the title is printed on the game's colour.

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

## Ratings and comments

Players can give each game 1 to 5 stars and leave a comment, below the game on its page. Comments are
public at once. The average also shows inside the game's case on the home page.

Your own page is https://webgames.nobodys.workers.dev/owner/. It lists every game, lowest rated first,
and every rating and comment, with buttons to delete them. To set or change its password: open the
`webgames` Worker in the Cloudflare dashboard, go to Settings > Variables and Secrets, and add a secret
named `OWNER_PASSWORD` with at least 12 characters. Use one you use nowhere else.

- There are no accounts. Each browser gets a random id, which lets that player change or remove their
  rating. Someone who clears their browser data can rate again.
- Each network can make 60 changes a day. IP addresses are only kept as a hash that is useless the next
  day. Comments can't contain links.
- Everything is stored in a Durable Object, Cloudflare's small database, on the free plan. The rules are
  in `server/ratings.mjs`; run their tests with `node --test server/ratings.test.mjs`.
- Ratings made in the preview go to `preview-ratings.sqlite` on this computer, never to the live site.

## Hosting

The site is at https://webgames.nobodys.workers.dev, on Cloudflare Workers. Pushing to the `main` branch
publishes `public/` and `server/` there, with the settings in `wrangler.jsonc`. Its `name` must match
the project's name in the Cloudflare dashboard, or the build fails. Don't rename or remove
`SiteRatings` in that file: the ratings are stored under it.

After adding or updating a game:

```powershell
git add -A
git commit -m "Update games"
git push
```

`.gitignore` is an allowlist: game source folders kept here are not published.

The site works from a domain root or a subfolder. Check the host's limit per file: Godot's
`.wasm` is about 38 MB, which is over Cloudflare's 25 MB. `add` and `update` warn about files that
are too big.

Games share the site's address, and so its browser storage. Only add games you trust, and give
each its own save key.

### The old address

The site used to be at https://nobodyishappy.github.io/WebGames/. `.github/workflows/pages.yml` now
publishes `moved/` there, which takes visitors to the same page at the new address. Keep GitHub Pages
on for as long as old links and saves matter.

Browsers keep saves per address, so `moved/move.js` sends them along in the link and
`public/assets/saves.js` takes them in, once per browser. If both addresses have progress in a game,
the player chooses. Saves at the old address are never deleted. Both files list the games that were
there before the move; new games don't need adding.

Moving again, such as to a domain of your own, needs the same steps from this address. Do it before
many people play here.
