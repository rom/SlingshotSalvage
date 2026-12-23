# Slingshot Salvage: installation and usage

* [Quick start](#quick-start)
* [Building](#building)
* [Running and configuration](#running-and-configuration)
* [TLS certificates](#tls-certificates)
* [Installing as a hardened service](#installing-as-a-hardened-service)
* [Arcade launcher](#arcade-launcher)
* [Playing](#playing)
* [Troubleshooting](#troubleshooting)

## Quick start

Requirements: Go 1.26 or newer, `make`, and a modern browser (Chrome,
Edge, Firefox, Safari; desktop, phone, tablet or TV).

```bash
git clone https://github.com/rom/SlingshotSalvage.git
cd SlingshotSalvage
make build
./bin/slingshot -port 8080
```

Open <http://localhost:8080/> and press **Play**. Scores are kept in
`./data/scores.json`.

## Building

| Command | What it does |
| --- | --- |
| `make build` | builds `bin/slingshot` (static, `CGO_ENABLED=0`, web client embedded) |
| `make wasm` | builds the simulation for the browser (`build` does it when needed) |
| `make test` | Go tests; the autopilot must win all 40 levels |
| `make test-js` | both translations are complete |
| `make smoke` | flies all 40 levels in a real browser (needs Playwright) |
| `make vet` | `go vet` + `gofmt` check |
| `make check-js` | syntax check of every client module (`node --check`) |
| `make run` | builds and runs on 127.0.0.1:8080 (`make run PORT=9000`) |
| `make dev` | runs with `-static-dir web` (edit the client and reload the browser) |
| `make release` | cross-builds linux/amd64 and linux/arm64 binaries into `dist/` with `SHA256SUMS` |
| `make install` | runs `scripts/install.sh` (see below) |
| `make clean` | removes build output |

The binary is built with `CGO_ENABLED=0`; the sandbox needs this.

## Running and configuration

Settings come from, in increasing priority:

1. built-in defaults,
2. a JSON configuration file (`-config FILE` or `SLINGSHOT_CONFIG`;
   `//` line comments allowed (see `configs/slingshot.json`)),
3. environment variables `SLINGSHOT_<NAME>`,
4. command-line flags.

```bash
slingshot -config /etc/slingshot/slingshot.json -check-config   # validate
slingshot -config /etc/slingshot/slingshot.json -print-config   # effective result
slingshot -version
```

### All options

| Flag | JSON key | Default | Meaning |
| --- | --- | --- | --- |
| `-listen` | `listen` | `0.0.0.0` | address to listen on (`127.0.0.1` = local only, `::` = all) |
| `-port` | `port` | `8080` | **game port** |
| `-trusted-proxies` | `trustedProxies` | | IPs/CIDRs whose `X-Forwarded-For` is trusted |
| `-frame-ancestors` | `frameAncestors` | `'self'` | origins allowed to frame the game (CSP) |
| `-tls-cert`, `-tls-key` | `tlsCert`, `tlsKey` | | PEM certificate chain and key: enables HTTPS |
| `-http-redirect-port` | `httpRedirectPort` | `0` | with TLS: HTTP port that redirects to HTTPS |
| `-acme-webroot` | `acmeWebroot` | | serves `/.well-known/acme-challenge/` on the redirect port |
| `-data-dir` | `dataDir` | `data` | where `scores.json` lives |
| `-static-dir` | `staticDir` | | serve the client from disk (development) |
| `-log-level` | `logLevel` | `info` | `debug`, `info`, `warn`, `error` |
| `-log-format` | `logFormat` | `text` | `text` or `json` |
| `-allow-scores` | `allowScores` | `true` | `false` makes the Top 10 read-only |
| `-max-scores` | `maxScores` | `100` | entries kept per difficulty |
| `-rate-limit` | `rateLimit` | `20` | API requests/second per client (burst 4×) |
| `-score-rate-limit` | `scoreRateLimit` | `6` | score submissions/minute per client |
| `-score-burst` | `scoreBurst` | `3` | submissions allowed in a burst |
| `-title` | `title` | `Slingshot Salvage` | name shown on the title screen |
| `-motd` | `motd` | | message on the title screen (≤ 200 chars) |
| `-default-difficulty` | `defaultDifficulty` | `normal` | `super-easy`, `easy`, `normal`, `hard`, `super-hard`, `insane` |
| `-default-theme` | `defaultTheme` | `modern` | `modern`, `neon`, `vector`, `beeb`, `amber`, `high-contrast` |
| `-demo-idle` | `demoIdle` | `45` | seconds idle on the title screen before the demo (0 = never) |
| `-online-coop` | `onlineCoop` | `true` | two players on different machines through this server |
| `-max-rooms` | `maxRooms` | `200` | online rooms open at the same time |
| `-unlock-all-levels` | `unlockAllLevels` | `false` | all 40 levels playable from the start |
| `-music-volume` | `musicVolume` | `70` | default music volume 0–100 |
| `-sfx-volume` | `sfxVolume` | `80` | default effects volume 0–100 |
| `-exit-url` | `exitUrl` | | where *Quit* goes outside the arcade (empty = no Quit) |
| `-sandbox` | `sandbox` | `true` | master switch for the built-in sandbox |
| `-sandbox-strict` | `sandboxStrict` | `false` | refuse to start if a mechanism is unavailable |
| `-landlock`, `-seccomp`, `-drop-caps`, `-no-new-privs` | same, camelCase | `true` | individual sandbox mechanisms |
| `-user`, `-group` | `user`, `group` | | when started as root: drop to this user after binding |

Every flag also works as an environment variable, e.g.
`SLINGSHOT_PORT=9000 SLINGSHOT_MOTD="LAN party tonight!" slingshot`.

Players' own choices (difficulty, theme, volumes, keys…) are saved in their
browser and override the server defaults.

Signals: `SIGTERM`/`SIGINT` shut down gracefully, `SIGHUP` reloads the TLS
certificate and key.

### Changing the port

```bash
slingshot -port 9000                 # flag
SLINGSHOT_PORT=9000 slingshot      # environment
# or "port": 9000 in the configuration file
```

Ports below 1024 need `CAP_NET_BIND_SERVICE` (see the comments in
`deploy/systemd/slingshot.service`) or a firewall redirect. Under
systemd also adjust `SocketBindAllow=`, and with SELinux label the port:
`sudo deploy/selinux/build.sh -p 9000`.

## TLS certificates

### Self-signed (LAN, testing)

```bash
sudo scripts/gen-selfsigned.sh -n game.lan,192.168.1.20
# -> /etc/slingshot/tls/cert.pem and key.pem (as a normal user: ./tls/)
```

Options: `-d DIR`, repeatable `-n NAMES`, `--days N` (default 397), `-f`
to replace. Then configure:

```json
"tlsCert": "/etc/slingshot/tls/cert.pem",
"tlsKey":  "/etc/slingshot/tls/key.pem",
"port": 8443,
"httpRedirectPort": 8080
```

Browsers warn once until you accept or import the certificate.

### Let's Encrypt

```bash
# 1. start the server with TLS (self-signed first) and the redirect port on 80
#    ("port": 443, "httpRedirectPort": 80, "acmeWebroot": "/var/lib/slingshot/acme")
# 2. request the certificate through the running server (no downtime):
sudo scripts/letsencrypt.sh -d game.example.org -m you@example.org
```

The script uses `certbot --webroot` by default (or `--standalone`),
installs the certificate into `/etc/slingshot/tls/`, adds a renewal
deploy hook and reloads the service. `--staging` tests against the staging
CA. Port 80 must be reachable from the internet. Enable the watcher that
reloads the server whenever the files change:

```bash
sudo systemctl enable --now slingshot-certs-reload.path
```

## Installing as a hardened service

```bash
make build
sudo scripts/install.sh            # --help for options, -n for a dry run
sudo systemctl status slingshot
```

`install.sh` creates the `slingshot` system user, installs the binary to
`/usr/local/bin`, the configuration to `/etc/slingshot/slingshot.json`
(kept if it exists), the documentation to
`/usr/local/share/doc/slingshot/`, the systemd units, and the SELinux
module or AppArmor profile. It is safe to run again for upgrades.
`scripts/uninstall.sh` removes it again (`--purge` also removes
configuration and scores).

Afterwards:

```bash
sudoedit /etc/slingshot/slingshot.json
sudo systemctl restart slingshot
journalctl -u slingshot -f
systemd-analyze security slingshot.service
```

See [SECURITY.md](SECURITY.md) for what each layer does.

### Behind a reverse proxy

Put the proxy's address in `trustedProxies` so rate limits see the real
client address, and proxy everything (`/`, `/api/`, `/healthz`) to the
game. Example (nginx):

```nginx
location / {
    proxy_pass http://127.0.0.1:8080;
    proxy_set_header Host $host;
    proxy_set_header X-Forwarded-For $remote_addr;
    proxy_http_version 1.1;                       # online co-op uses a WebSocket
    proxy_set_header Upgrade $http_upgrade;
    proxy_set_header Connection "upgrade";
    proxy_read_timeout 1h;
}
```

## Arcade launcher

Slingshot Salvage plugs into [arcadelauncher](https://github.com/rom/arcadelauncher):

1. Build and install the binary where the launcher can run it
   (`slingshot` in its `PATH`, or as described in its documentation).
2. Add `deploy/arcade/catalog-entry.json` to the launcher's catalog and copy
   `deploy/arcade/slingshot-salvage.jpg` to its cover images (`img/covers/`).

The launcher starts the game with
`-listen {address} -port {port} -data-dir {data} -trusted-proxies 127.0.0.1/32,::1/128`,
waits for `/healthz` and opens it in a frame. Inside the arcade:

* The game starts in the language chosen in the launcher.
* **Back to the arcade** appears in the title menu. The launcher's own ways
  out (hold Esc, Select + Start) also work.
* Runs go on the game's own Top 10, and the launcher reads them from there.
* The game handles gamepads itself (`nativeGamepad: true`).

Standalone, *Exit* is only shown when `exitUrl` is set.

## Playing

The game has its own help (*Help* on the title screen, or from the pause
menu). In short:

1. Fly into the cave. Things that shoot can be shot, or hit with a load.
2. Find the core. Fly close and press **Hook**. The cable goes tight when you
   climb.
3. Haul it up to the sky. The load keeps moving when you stop, so slow down
   early.

| Action | Player 1 | Player 2 | Gamepad | Touch |
| --- | --- | --- | --- | --- |
| Turn | A D | ← → | left stick, d-pad | stick |
| Thrust | W | ↑ | A, RT | double arrow |
| Fire | Space | Enter | X, RB | cross |
| Shield, tractor beam | S | ↓ | B, LT | shield |
| Hook on, cut the cable | E | right Shift | Y, LB | anchor |
| Pause | P, Esc | | Start | II |

Alone you can use both key sets. All keys can be changed in *Settings →
Controls*. With a stick you point the ship; *Stick steering* can be set to
turn it instead.

* **Fuel** feeds both engine and shield. Hold the shield near a fuel tank to
  drink it.
* **The core** breaks if it hits walls too hard. An iron ball never breaks.
* **The reactor** is optional. Damage it and a countdown starts, with a big
  bonus if you get out.
* **Bosses** only mind a swinging load. Hook the ball in the arena and swing,
  or cut the cable to throw it.
* **Miners** and **crystals** give extra points.

**Difficulties**

| | Ships | Score | |
| --- | --- | --- | --- |
| Super easy | 9 | ×0.5 | strong flight assistance, half the fuel use |
| Easy | 7 | ×0.75 | some assistance |
| Normal | 5 | ×1 | as designed |
| Hard | 4 | ×1.5 | faster shots, tougher bosses |
| Super hard | 3 | ×2.2 | thirsty engine, short countdown |
| Insane | 2 | ×3 | everything at once |

You get one more ship for each level won in a run.

**Two players.** *Same screen* uses the two key sets or two gamepads.
*Online*: one opens a room and reads the four letters to the other. The host
picks levels.

**Career.** Each win gives XP, stamina (more hull and fuel) and strength
(stronger winch, harder hits). A first win counts more than a repeat.

**Cave editor.** Draw rock or dig, place things, press *Test fly*. *Copy a
level* starts from one of the forty. *Export* gives a text that somebody else
can paste under *Import*. Arrow keys or two fingers move the view.

**Demo.** The *Demo* button, or waiting on the title screen (`demoIdle`). Any
key ends it. `http://host:8080/?demo=1` starts straight into the demo, and
`?demo=12` picks a level.

**Settings.** Language, difficulty, films, radio messages; keys, stick,
size and side of the touch controls, vibration; theme, accent colour, ship
colours, graphics quality, size of the instruments, screen shake, frame
counter; music, effects and voices. They are stored in the browser and win
over the server's defaults.

## Troubleshooting

| Symptom | Fix |
| --- | --- |
| `bind: permission denied` | port < 1024 without `CAP_NET_BIND_SERVICE`, or not in `SocketBindAllow=` / SELinux label |
| `sandbox: … not supported` | old kernel: run without `-sandbox-strict`, or disable that mechanism |
| `this binary was built with cgo` | rebuild with `make build` (`CGO_ENABLED=0`) |
| scores are not accepted | `allowScores` is false, the request is cross-origin, or rate-limited (HTTP 429) |
| no sound | browsers start audio after the first click/key; check *Settings → Sound* |
| slow on an old device or a 4K TV | *Settings → Look → Graphics quality*: *Auto* lowers it by itself, *Low* is lightest |
| online co-op does not connect | `onlineCoop` is false, or a reverse proxy does not pass WebSockets on (see the nginx example) |
| game in a frame shows a blank page | add the framing site to `frameAncestors` |
