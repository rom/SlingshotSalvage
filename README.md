# Slingshot Salvage

A gravity-and-towing cave flyer for the browser, in the spirit of *Thrust*
(1986) and *Gravitar* (1982). Fly down into the cave, shoot the turrets, hook
the core with your tow cable and haul it out. The core swings, drags you
around and hits walls. It is also your wrecking ball.

![Title screen](docs/images/title.jpg)

Written in Go: one small server binary, and a simulation that runs in the
browser as WebAssembly. No accounts, no trackers, no external resources.
**English and Swedish** (pick a flag in the top right corner).

## Start it

You need Go 1.26 or newer, `make` and a modern browser.

```bash
git clone https://github.com/rom/SlingshotSalvage.git && cd SlingshotSalvage
```

```bash
make build
```

```bash
./bin/slingshot -port 8080
```

Open <http://localhost:8080/> and press **Play**.

| | Keys | Player 2 | Gamepad | Touch |
| --- | --- | --- | --- | --- |
| Turn | A D | ← → | left stick | stick |
| Thrust | W | ↑ | A, RT | ⌃⌃ |
| Fire | Space | Enter | X, RB | ✛ |
| Shield, tractor beam | S | ↓ | B, LT | shield |
| Hook on / cut the cable | E | right Shift | Y, LB | anchor |

When you play alone both key sets work. Everything can be rebound in
*Settings → Controls*.

## What is in it

* **The haul.** Thrust and shield drink from the same tank. The load has real
  weight, and what goes into the cave has to come out again.
* **The wrecking ball.** Swing the core, or a loose iron ball, into turrets,
  doors and bosses. Cut the cable mid-swing to throw it.
* **The reactor.** Damage it and a countdown starts. Get out in time for a
  large bonus.
* **Forty levels on eight moons**, each with its own rule: low gravity, wind,
  water, reversed gravity, magnets, ice, darkness and a black hole.
* **Eight bosses** with no health bar. Bullets bounce off. A swinging load
  does not.
* **Two players, one core, two cables**, on one screen or online with a
  four-letter room code.
* **A cave editor** with instant test flights, and import and export as text.
* **Career:** XP, stamina (more hull and fuel) and strength (stronger winch,
  harder hits) grow with every level won.
* **Six difficulties**, from Super easy to Insane, and a **Top 10** for each.
* **Six themes:** Modern, Neon, Vector '82, Micro '86, Amber monitor and High
  contrast.
* Films, music for every level, sound effects, a demo mode where the
  autopilot really flies, and built-in help.
* Phones, tablets, desktops and 4K televisions; keyboard, gamepad and touch.

| | |
| --- | --- |
| ![Hauling a core out of a windy cave](docs/images/haul.jpg) | ![Two ships carrying one core](docs/images/coop.jpg) |
| ![The Frostwyrm](docs/images/boss-frostwyrm.jpg) | ![The Ceiling Widow introduces herself, in Swedish](docs/images/boss-intro-sv.jpg) |
| ![Under water](docs/images/water.jpg) | ![In the dark](docs/images/dark.jpg) |

### The cast

![Choose your pilot](docs/images/pilots.jpg)

| | | |
| --- | --- | --- |
| ![Baron Magnus Klamp in the intro film](docs/images/film-klamp.jpg) | ![Auntie Ballast in the intro film](docs/images/film-ballast.jpg) | ![Juno in the hangar](docs/images/film-hangar.jpg) |

### As it might have looked

| Vector '82 | Micro '86 |
| --- | --- |
| ![Vector theme](docs/images/theme-vector.jpg) | ![Micro theme](docs/images/theme-micro.jpg) |

### Menus, editor and help

| | |
| --- | --- |
| ![Level map](docs/images/map.jpg) | ![Cave editor](docs/images/editor.jpg) |
| ![Settings](docs/images/settings.jpg) | ![Built-in help](docs/images/help.jpg) |

### On a phone

<img src="docs/images/phone-title-sv.jpg" width="260" alt="Title screen on a phone, in Swedish"> <img src="docs/images/phone-play-sv.jpg" width="260" alt="Playing on a phone, in Swedish">

## Documentation

* [docs/USAGE.md](docs/USAGE.md): installation, every option, certificates,
  the arcade launcher, how to play
* [docs/DESIGN.md](docs/DESIGN.md): design and architecture
* [docs/SECURITY.md](docs/SECURITY.md): the sandbox, systemd, SELinux and
  AppArmor

It runs on its own, or inside
[arcadelauncher](https://github.com/rom/arcadelauncher).

## Licence

See [LICENSE](LICENSE). The fonts Orbitron and Inter are under the SIL Open
Font License (`web/fonts/`).
