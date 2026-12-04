# Zap Village

A game-style 3D map of a Zapier account. Every Zap is a little robot, every folder is a district with its own workshop and robot design, and the robots work, idle or catch fire depending on how their Zap is doing.

**Live demo:** https://pedrocecc10.github.io/zap-village/

![Overview of the village](docs/overview.png)

Click a robot to see its pipeline, last runs and error messages. Click a workshop to see the whole folder.

![A robot's detail panel](docs/detail.png)

**The data in this repository is invented.** `data/snapshot.json` was written by a seeded random generator, [`scripts/make-demo-data.mjs`](scripts/make-demo-data.mjs), for a fictional online school. It does not come from any real account: the folder names, Zap titles, folder sizes, app mix and run histories all come from the tables and the random model in that script. The demo has **87 Zaps in 12 folders, using 33 apps**. Ids, run ids and timestamps are generated too, and the "Open Zap" and "Run history" links go nowhere. App names (Slack, Google Sheets, Mailchimp and so on) are the names of public products, used so the pipelines look real.

To make the demo data again (same seed, same file), or a different village with another seed:

```bash
node scripts/make-demo-data.mjs              # default seed 4242
node scripts/make-demo-data.mjs --seed 7     # another invented village
node scripts/check-data.mjs                  # checks the file against the schema and this README
```

Both scripts are plain Node (18 or newer) with no dependencies. With another seed the app count and all run numbers change (the Zap and folder counts are fixed in the script), so update the numbers above or the check will fail. The demo file also carries a `demo` block naming the generator and seed; the viewer ignores it.

## Run it

It is a plain static site with no build step and no dependencies to install. Serve the folder over HTTP (opening `index.html` as a file will not work, because the page fetches `data/snapshot.json`):

Clone this repository, then from its folder:

```bash
python3 -m http.server 8000
```

Then open <http://localhost:8000>.

It also works as-is on GitHub Pages: Settings → Pages → deploy from the `main` branch, root folder.

### Controls

| | |
|---|---|
| Drag | pan |
| Scroll | zoom |
| Click | open a robot or a workshop |
| `/` | search for a robot |
| `F` | fit the whole village on screen |
| `L` | folder legend |
| `M` | sound on or off |
| ⚠️ Problems | show only robots with problems |

The 3D view uses WebGL through [three.js](https://threejs.org) (vendored in `vendor/`). Browsers without WebGL get a simpler 2D canvas version; you can force it with `?renderer=2d`.

## Load your own data

The page reads one file, `data/snapshot.json`, and reloads it every 30 seconds. Write your own file in this shape and the village rebuilds itself around it. Districts are laid out in the order of `folders`, and each folder gets a robot design from its name (see `FOLDER_RULES` in `js/robots.js`).

```jsonc
{
  "version": 1,
  "generated_at": "2026-03-14T09:00:00Z",       // "now" for every "3h ago" label
  "folders": [
    {
      "id": "folder-01",
      "name": "Checkout",
      "kind": "shared",                          // or "personal"
      "zap_count": 5,
      "on": 5,
      "errors_24h": 0,
      "index": 0
    }
  ],
  "zaps": [
    {
      "id": 1001,
      "title": "New order → CRM contact",
      "state": "on",                             // "on" | "off"
      "on": true,
      "paused": false,
      "folder_id": "folder-01",
      "folder_name": "Checkout",
      "owner_id": null,
      "owner": "",
      "trigger_app": "Webhooks",
      "apps": ["Webhooks", "Google Sheets", "Slack"],
      "step_count": 3,
      "steps": [
        { "app": "Webhooks", "type": "read" },   // read | write | search | search_or_write | filter
        { "app": "Google Sheets", "type": "write" },
        { "app": "Slack", "type": "write" }
      ],
      "last_live_at": "2026-02-01T10:00:00Z",
      "last_changed": "2026-02-01T10:00:00Z",
      "editor_url": "#",
      "history_url": "#",
      "health": "ok",                            // ok | warn | error | idle | off
      "stats": {
        "last_run_at": "2026-03-14T08:12:00Z",
        "last_status": "success",
        "last_error_at": null,
        "last_error_message": null,
        "runs_24h": 4, "errors_24h": 0, "success_24h": 4, "filtered_24h": 0,
        "runs_7d": 21, "errors_7d": 1,
        "known_runs": 21
      },
      "runs": [                                  // newest first
        {
          "id": "run-00001",
          "status": "success",                   // success | error | halted | filtered | delayed
          "start_time": "2026-03-14T08:12:00Z",
          "end_time": "2026-03-14T08:12:05Z",
          "duration_ms": 5000,
          "tasks": 2,
          "message": null,                       // error text when status is "error"
          "failed_step": null,                   // or { "index": 2, "app": "Slack", "type": null }
          "steps_ok": null,
          "steps_total": null,
          "url": "#"
        }
      ]
    }
  ],
  "summary": {
    "zaps": 1, "on": 1, "off": 0,
    "error_now": 0, "warn": 0, "idle": 0,
    "runs_24h": 4, "errors_24h": 0,
    "runs_in_window": 21,
    "oldest_run_in_window": "2026-03-07T09:00:00Z"
  }
}
```

What the health values mean on the map:

| `health` | Robot |
|---|---|
| `ok` | green, working when it has run recently |
| `warn` | amber: errors in the last 24 hours, but the last run worked |
| `error` | red: the last run failed |
| `idle` | grey: no run for 7 days or more |
| `off` | dark grey: the Zap is switched off |

How you build the file is up to you: an export script against your own automation platform, a spreadsheet turned into JSON, or a cron job that rewrites it every few minutes. This repository only contains the viewer.

## Files

```
index.html          page shell; picks the 3D or 2D engine
css/game.css        HUD, panels, legend
js/game.js          3D engine (three.js): layout, camera, robots walking and working
js/robots.js        robot designs, workshop buildings, folder → design rules
js/game2d.js        2D canvas fallback
data/snapshot.json  invented demo data
scripts/            make-demo-data.mjs (writes the demo data), check-data.mjs (checks it)
vendor/             three.js r186 (MIT, see vendor/LICENSE-three.js.txt)
docs/               screenshots of the demo data for this README
```

## License

MIT for the code in this repository. See [LICENSE](LICENSE). three.js is © three.js authors, also MIT: [vendor/LICENSE-three.js.txt](vendor/LICENSE-three.js.txt).
