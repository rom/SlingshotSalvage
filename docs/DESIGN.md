# Slingshot Salvage: design and architecture

## The idea in one paragraph

Most shooters are about aiming and dodging. This one is about gravity,
inertia and a heavy thing on a rope. Every rule serves that: fuel makes
hovering expensive, the load decides which way you are going, and the load is
also the only weapon that hurts a boss.

## Overview

```text
 browser                                          server (Go, one static binary)
 ┌──────────────────────────────────────────┐     ┌─────────────────────────────┐
 │ web/js: input, drawing, sound, menus     │     │ static client (go:embed)    │
 │        │ input bits        ▲ snapshot    │ GET │ /api/config                 │
 │        ▼                   │             │◄───►│ /api/scores  -> scores.json │
 │ game.wasm (Go): sim, 60 fixed ticks/s    │     │ /api/coop    -> relay, rooms│
 └──────────────────────────────────────────┘     │ /healthz                    │
                                                  └─────────────────────────────┘
```

| Path | Contents |
| --- | --- |
| `sim/` | the game rules: physics, enemies, bosses, levels, difficulties, scoring, autopilot |
| `cmd/client/` | the thin WebAssembly layer over `sim` (`window.SlingshotCore`) |
| `cmd/slingshot/` | the server program |
| `internal/server/` | HTTP, security headers, rate limits, the co-op relay |
| `internal/config/`, `store/`, `rules/`, `sandbox/` | options, the score file, plausibility limits for scores, Landlock/seccomp/capabilities |
| `web/js/` | the client: plain ES modules and Canvas 2D, no build step and no libraries |
| `web/js/art/` | all artwork, drawn by code |
| `deploy/`, `scripts/`, `configs/` | systemd, SELinux, AppArmor, launcher entry, certificates, sample configuration |
| `tests/` | client tests and the screenshot script |

## The simulation (`sim/`)

`World.Step(inputs)` advances 1/60 second. It uses no clock, no global state
and no random source but its own seeded generator. The same level, options
and inputs always give the same flight. Three features stand on that:

* **Tests** play all 40 levels in a few seconds, natively.
* **Demo mode** is the same autopilot flying the real game.
* **Online co-op** sends only key presses.

**Flight.** A ship has position, velocity, heading, hull and fuel. Gravity
comes from the level (and flips on the fourth moon). Wind, magnets and black
holes add a force that depends on position, with magnets pulling loads far
harder than ships.

**Cable.** A cable is a distance constraint between a ship and a load, solved
several times per tick with the masses of both ends. That is what makes the
core drag the ship. In two-player games two constraints share one load and
the load is heavier.

**Loads.** Cores and iron balls collide with walls, doors, enemies and
bosses. Damage depends on speed at impact. The core has its own health, the
ball does not. A load that was just cut loose keeps its velocity, so a throw
needs no special case.

**Doors.** Gates open with a switch, bulkheads yield only to a heavy hit, and
trap doors shut behind you when the core leaves its stand.

**Levels** (`levels.go`) are text maps plus a list of things, in the same JSON
form that the editor exports. `ParseLevel` checks a level completely: size,
one start, a load that can leave, and so on. `ParseDraft` is lenient, so the
editor can draw a half-finished cave.

**Autopilot** (`bot.go`) plans a path with a grid search that knows the width
of a ship with a load, follows it with a velocity controller, swings loads at
doors and bosses, and replans when it is stuck. `go test ./sim` fails if it
cannot win a level, so no level can be shipped broken.

### The moons

| # | Moon | Rule | Boss |
| --- | --- | --- | --- |
| 1 | Pebble | low gravity | Old Clamps |
| 2 | Zephyra | wind | Madame Gale |
| 3 | Drench | water | The Dredger |
| 4 | Flipside | gravity turns over | The Ceiling Widow |
| 5 | Ferrum | magnets | Magnus Ferrox |
| 6 | Shiver | ice | The Frostwyrm |
| 7 | Umbra | darkness | The Lantern |
| 8 | Maw | a black hole | The Singularity Engine |

Each boss has a moment when it is open to a swing. The game tells you with
its pose, not with a bar.

## The client (`web/js/`)

| Module | Task |
| --- | --- |
| `main.js` | screens, the run (films, levels, results), the frame loop |
| `engine.js` | loads the WebAssembly, steps it in fixed ticks, decodes snapshots |
| `render.js` | camera, scene, particles, darkness, water, shake |
| `hud.js`, `film.js` | instruments and radio messages; film scenes and the title picture |
| `art/` | characters, ships and things, bosses, caves, and the wire-frame context |
| `audio.js` | synthesised effects, speech babble and composed music |
| `input.js` | keyboard, gamepads and touch, all reduced to the same input bits |
| `coop.js`, `editor.js` | lockstep link; cave workshop |
| `settings.js`, `profile.js`, `i18n.js` | stored choices, career, all text in both languages |

**Snapshots.** Go writes the state into one flat byte array each frame, which
costs far less than passing objects between Go and JavaScript. Drawing
interpolates between ticks, so motion is smooth at any refresh rate.

**Artwork** is code: gradients, curves and layers at whatever resolution the
screen has, so it is as sharp on a 4K television as on a phone. Characters
blink, breathe, look and talk. Rock is painted once in tiles and cached.

**Themes.** The three wire themes do not have artwork of their own.
`art/wire.js` wraps the drawing context and turns each filled shape into a
black shape with a bright outline. So everything in the game, including the
characters in the instruments, exists as 1982 vectors.

**Music.** Each level has its own piece, composed from the level number and
the moon (scale, tempo, instruments) with a fixed seed. A countdown adds a
layer of tension.

**Quality.** *Auto* starts high and steps down if frames take too long.

## Online co-op

1. The first player opens a WebSocket to `/api/coop` and gets a room code. The
   second joins with it.
2. The host sends the level, difficulty, seed and its career values.
3. Both machines run the same simulation. Inputs are sent six ticks ahead to
   hide the network delay, and a tick runs when both inputs are in.
4. A hash of the state is compared now and then. If the machines ever
   disagree, the host restarts the level for both without losing a ship.

The server only passes messages on. It limits size, rate, rooms and waiting
time, and never reads the contents.

## Progress and scores

A won level pays targets, time left, fuel left, core condition, reactor
bonus, miners, crystals and a bonus for losing no ship, all times the
difficulty's factor. Stars: one for winning, one for no ship lost and a core
in decent shape, one for beating the time (or escaping a meltdown).

A first win gives +3 stamina and +3 strength, a repeat +1, up to 100. Career,
settings and caves stay in the browser's `localStorage`. The server stores
the submitted runs in `scores.json`, written atomically. It checks that each
one is possible for its level and difficulty; it cannot prove that it was
played.

## Decisions

* **WebAssembly for the rules, JavaScript for the picture.** The rules need
  tests and determinism. The picture needs the canvas, and calling it from Go
  is slow.
* **No client framework and no bundler.** The client is served as written,
  under a Content-Security-Policy that allows no inline code.
* **Two small Go dependencies:** `golang.org/x/sys` for the sandbox and
  `github.com/coder/websocket` for co-op.
* **Where things come from:** rotate-and-thrust flight and the Go/WebAssembly
  setup build on *Stars 'n' Asteroids*, the editor on *Star Defender*, online
  rooms on *Wizard Pinball*, and the hardened server on *Laser Cats*.

## Tests

| Command | Checks |
| --- | --- |
| `make test` | physics, maps, every level won by the autopilot, server, co-op relay, store, config, sandbox |
| `make check-js`, `make test-js` | client syntax; both languages complete |
| `make smoke` | the autopilot flies all 40 levels in a real browser, in all themes |
| `node tests/screenshots.mjs URL` | makes the pictures in `docs/images` again |
