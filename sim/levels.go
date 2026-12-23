package sim

import (
	"math"
	"strconv"
	"strings"
	"sync"
)

// NumLevels is the length of the campaign: eight moons, five levels each,
// the fifth being the moon's boss.
const NumLevels = 40

// spec is the compact, hand-written description of a built-in level. All
// coordinates are cave nodes (Cell units apart).
type spec struct {
	name  string
	w, h  int
	path  string  // tunnels "x,y[,halfwidth] x,y ...; ..."
	rooms string  // ellipses "x,y,rx,ry; ..."
	rocks string  // rock islands put back, same format
	items string  // "kind:x,y[,dir][/p0/p1...] ..."
	auto  string  // "kindN ..." scattered by the level's own seed
	g     float64 // gravity
	flip  float64
	water float64
	mass  float64
}

var specs = [NumLevels]spec{
	// ---- 1. Pebble: low gravity -------------------------------------------
	{name: "First Haul", w: 38, h: 30, path: "19,6,4 19,16,3 15,21", rooms: "15,23,8,3.4", items: "core:12,23",
		auto: "turret1 fuel2 gem3 miner1", g: 28, mass: 0.6},
	{name: "Dogleg", w: 44, h: 35, path: "31,6,4 31,16 13,18 13,27", rooms: "17,28,9,3.6;31,17,4,4", items: "core:22,28",
		auto: "turret3 fuel2 gem3 miner2", g: 30, mass: 0.65},
	{name: "The Cellar Door", w: 46, h: 40, path: "10,6,4 10,19 33,20 33,30", rooms: "28,32,10,3.6;10,19,4,4",
		items: "core:21,32 gate:22,19,V switch:16,19,U", auto: "turret3 fuel3 gem3 miner2 mine2", g: 32, mass: 0.7},
	{name: "Wrecking Practice", w: 54, h: 40, path: "27,6,4 27,20 11,20 10,31;27,20 43,22 43,31", rooms: "11,32,7,3.6;43,32,7,3.4;27,20,4,4",
		items: "core:9,32 bulkhead:17,20,V boulder:43,32", auto: "turret4 fuel3 gem4 miner2 mine2", g: 33, mass: 0.75},
	{name: "Old Clamps", w: 46, h: 36, path: "23,6,4 23,18", rooms: "23,24,17,8", items: "boss:23,24/16/7 boulder:10,20 boulder:36,20 fuel:14,24 fuel:32,24",
		auto: "gem4 miner2", g: 34, mass: 0.7},
	// ---- 2. Zephyra: wind --------------------------------------------------
	{name: "Updraft", w: 40, h: 42, path: "20,6,4 20,31,3.4", rooms: "20,34,10,4;20,21,6,3", items: "core:14,34 fan:20,24/7/14/0/-62",
		auto: "turret4 fuel3 gem3 miner2", g: 48, mass: 0.75},
	{name: "Crosswind", w: 54, h: 42, path: "9,6,4 9,19 44,22 44,32", rooms: "40,34,10,4;26,20,5,4", items: "core:33,34 fan:18,20/11/9/48/0 fan:35,21/11/9/-48/0",
		auto: "turret5 fuel3 gem4 miner2 mine2", g: 46, mass: 0.8},
	{name: "The Chimneys", w: 52, h: 46, path: "12,6,4 12,33 26,37;40,6,4 40,33 26,37", rooms: "26,38,12,4", items: "core:26,38 fan:12,22/6/20/0/44 fan:40,22/6/20/0/-60",
		auto: "turret6 fuel4 gem4 miner3 mine3", g: 46, mass: 0.85},
	{name: "Bellows", w: 48, h: 50, path: "24,6,4 24,16 9,18 9,28 16,29 32,29 38,30 38,40", rooms: "33,42,11,4;24,29,4,4",
		items: "core:25,42 trap:24,29,V fan:9,23/7/12/0/-58 fan:38,35/7/12/0/52", auto: "turret6 fuel4 gem4 miner3 drone1 mine2", g: 48, mass: 0.85},
	{name: "Madame Gale", w: 48, h: 38, path: "24,6,4 24,18", rooms: "24,25,18,9.5", items: "boss:24,24/17/9 boulder:12,28 boulder:36,28 fuel:18,28 fuel:30,28 fan:11,24/8/14/0/-44 fan:37,24/8/14/0/-44",
		auto: "gem4 miner2", g: 48, mass: 0.75},
	// ---- 3. Drench: water --------------------------------------------------
	{name: "Wading Pool", w: 42, h: 38, path: "14,6,4 14,20 26,24 26,28", rooms: "24,29,13,5.5", items: "core:30,30", water: 27,
		auto: "turret4 fuel3 gem4 miner2 mine2", g: 50, mass: 0.85},
	{name: "The Sump", w: 54, h: 44, path: "11,6,4 11,30 24,36 38,33 40,24", rooms: "41,23,9,4;22,35,8,4", items: "core:45,23 fuel:37,23", water: 27.5,
		auto: "turret5 fuel4 gem4 miner2 mine3", g: 50, mass: 0.85},
	{name: "Flooded Vault", w: 54, h: 48, path: "40,6,4 40,18 14,21 14,34 34,39", rooms: "36,40,12,4.5;40,18,4,4", items: "core:43,40 gate:27,19,V switch:33,18,U", water: 30,
		auto: "turret6 fuel4 gem4 miner3 mine4 silo1", g: 52, mass: 0.9},
	{name: "Undertow", w: 56, h: 50, path: "28,6,4 28,20 10,24 10,38 46,42;28,20 46,24 46,42", rooms: "28,42,8,4.5;28,20,5,4", items: "core:28,42 fan:18,40/14/9/40/0 fan:46,33/7/15/0/-46", water: 26,
		auto: "turret7 fuel5 gem5 miner3 mine4 drone1", g: 52, mass: 0.9},
	{name: "The Dredger", w: 48, h: 40, path: "24,6,4 24,18", rooms: "24,26,18,10", items: "boss:24,26/17/9 boulder:9,24 boulder:39,24 fuel:9,27 fuel:39,27", water: 28,
		auto: "gem4 miner2", g: 50, mass: 0.75},
	// ---- 4. Flipside: reversed gravity -------------------------------------
	{name: "Falling Up", w: 48, h: 38, path: "11,6,4 11,27 32,29 34,23", rooms: "33,21,10,4", items: "core:38,21,U",
		auto: "turret4 fuel3 gem4 miner2", g: -40, mass: 0.8},
	{name: "Seesaw", w: 48, h: 42, path: "36,6,4 36,20 12,23 12,33", rooms: "18,34,11,4;36,20,5,4", items: "core:24,34", flip: 14,
		auto: "turret5 fuel4 gem4 miner2 mine2", g: 40, mass: 0.8},
	{name: "Upside Downtown", w: 56, h: 46, path: "10,6,4 10,36 24,38 28,26 40,26 44,36", rooms: "44,34,8,4.4;26,36,5,4", items: "core:48,34,U gate:34,26,H", // the gate item is adjusted below
		auto: "turret6 fuel4 gem5 miner3 silo1", g: -42, mass: 0.85},
	{name: "Tumble Dryer", w: 52, h: 48, path: "26,6,4 26,18", rooms: "26,30,18,13", rocks: "26,30,8,4.6", items: "core:26,41 fuel:12,30", flip: 9,
		auto: "turret7 fuel4 gem5 miner3 mine3 drone1", g: 42, mass: 0.85},
	{name: "The Ceiling Widow", w: 46, h: 40, path: "23,6,4 23,18", rooms: "23,26,17,9.5", items: "boss:23,26/16/9 boulder:10,28 boulder:36,28 fuel:16,28 fuel:30,28", flip: 12,
		auto: "gem4 miner2", g: 42, mass: 0.75},
	// ---- 5. Ferrum: magnets --------------------------------------------------
	{name: "Attraction", w: 44, h: 40, path: "12,6,4 12,20 30,22 30,30", rooms: "26,32,10,4;30,22,4,4", items: "core:19,32 magnet:20,22,D magnet:33,27,R",
		auto: "turret4 fuel4 gem4 miner2", g: 50, mass: 0.8},
	{name: "Fridge Door", w: 52, h: 44, path: "40,6,4 40,20 12,23 12,34", rooms: "19,35,12,4;40,20,4,4", items: "core:27,35 magnet:30,21,U magnet:20,22,D magnet:9,29,L trap:26,21,V",
		auto: "turret5 fuel4 gem4 miner3 silo1", g: 52, mass: 0.85},
	{name: "Opposites", w: 54, h: 50, path: "27,6,4 27,17 10,21 10,32 27,38 44,32 44,24", rooms: "44,24,7,4;27,38,8,4", items: "core:47,24 magnet:10,27,L magnet:20,36,D/-1 magnet:36,36,D magnet:46,30,R/-1",
		auto: "turret6 fuel5 gem5 miner3 mine3 laser1", g: 52, mass: 0.85},
	{name: "Lodestone Alley", w: 58, h: 52, path: "10,6,4 10,18 46,20 46,30 12,34 12,42", rooms: "20,43,13,4;46,20,4,4", items: "core:29,43 magnet:22,18,U magnet:32,20,D magnet:49,26,R magnet:30,32,D magnet:9,38,L gate:28,31,V switch:36,30,U",
		auto: "turret7 fuel6 gem5 miner3 drone2 silo1", g: 54, mass: 0.9},
	{name: "Magnus Ferrox", w: 48, h: 40, path: "24,6,4 24,18", rooms: "24,26,18,10", items: "boss:24,25/17/9.5 boulder:11,28 boulder:37,28 fuel:17,30 fuel:31,30",
		auto: "gem4 miner2", g: 50, mass: 0.75},
	// ---- 6. Shiver: ice --------------------------------------------------------
	{name: "Thin Ice", w: 44, h: 42, path: "32,6,4 32,20 14,23 14,32", rooms: "20,34,11,4;32,20,4,4", items: "core:26,34",
		auto: "turret4 fuel4 gem4 miner2 icicle7", g: 48, mass: 0.8},
	{name: "Curling Rink", w: 60, h: 40, path: "9,6,4 9,20 50,22 50,30", rooms: "46,31,10,4;28,21,8,4.4", items: "core:39,31 bulkhead:20,20,V boulder:9,20",
		auto: "turret5 fuel4 gem4 miner3 icicle8 mine2", g: 48, mass: 0.85},
	{name: "Icebox", w: 54, h: 52, path: "27,6,4 27,18 44,22 44,32 10,36 10,43", rooms: "17,44,12,4;27,18,5,4", items: "core:25,44 gate:27,34,V switch:36,33,U",
		auto: "turret6 fuel5 gem5 miner3 icicle9 laser2 drone1", g: 50, mass: 0.85},
	{name: "Glacier Throat", w: 48, h: 60, path: "24,6,4 24,16 12,22 12,30 36,34 36,42 14,48", rooms: "17,51,11,4.4;24,33,4,4", items: "core:10,51 trap:24,32,V",
		auto: "turret7 fuel6 gem5 miner3 icicle12 silo2 mine3", g: 50, mass: 0.9},
	{name: "The Frostwyrm", w: 52, h: 42, path: "26,6,4 26,18", rooms: "26,27,20,10.5", items: "boss:26,27/19/10 boulder:11,29 boulder:41,29 fuel:20,29 fuel:32,29",
		auto: "gem4 miner2 icicle5", g: 48, mass: 0.75},
	// ---- 7. Umbra: darkness ------------------------------------------------------
	{name: "Lights Out", w: 44, h: 42, path: "12,6,4 12,20 32,24 32,32", rooms: "27,34,10,4;12,20,4,4", items: "core:21,34",
		auto: "turret4 fuel4 gem4 miner2 lamp7", g: 52, mass: 0.85},
	{name: "Bump in the Night", w: 54, h: 46, path: "27,6,4 27,19 9,24 9,34 24,37;27,19 45,24 45,34 24,37", rooms: "27,38,10,4;27,19,5,4", items: "core:27,38",
		auto: "turret6 fuel5 gem5 miner3 lamp8 drone2 mine3", g: 54, mass: 0.85},
	{name: "Black Box", w: 56, h: 52, path: "46,6,4 46,18 12,21 12,32 20,34 36,34 44,36 44,43", rooms: "38,44,12,4;46,18,4,4", items: "core:29,44 gate:28,19,V switch:35,18,U trap:28,34,V",
		auto: "turret7 fuel6 gem5 miner3 lamp9 laser2 silo1", g: 54, mass: 0.9},
	{name: "The Long Dark", w: 60, h: 62, path: "12,6,4 12,18 48,22 48,32 12,37 12,46 20,51 34,51 40,52", rooms: "42,53,12,4.4;30,34,5,4", items: "core:49,53 bulkhead:26,51,V boulder:12,46",
		auto: "turret8 fuel8 gem6 miner4 lamp11 drone3 mine4", g: 54, mass: 0.9},
	{name: "The Lantern", w: 50, h: 40, path: "25,6,4 25,18", rooms: "25,26,19,10", items: "boss:25,26/18/9.5 boulder:11,28 boulder:39,28 fuel:18,30 fuel:32,30",
		auto: "gem4 miner2 lamp5", g: 52, mass: 0.75},
	// ---- 8. Maw: the black hole ---------------------------------------------------
	{name: "Event Horizon", w: 50, h: 44, path: "10,6,4 10,30,3 28,36", rooms: "30,25,12,8;32,36,10,4", items: "core:37,36 hole:31,23/0.8",
		auto: "turret5 fuel4 gem5 miner2", g: 40, mass: 0.85},
	{name: "Slingshot", w: 56, h: 48, path: "10,6,4 10,20 46,36 46,40;10,20 28,25", rooms: "28,28,14,11;44,40,9,4", items: "core:39,40 hole:27,28/1",
		auto: "turret6 fuel5 gem5 miner3 silo1", g: 40, mass: 0.85},
	{name: "Binary", w: 60, h: 54, path: "30,6,4 30,18 12,24 12,42 30,46;30,18 48,24 48,42 30,46", rooms: "30,32,11,8;30,47,10,4", items: "core:30,47 hole:30,32/0.9/3 trap:20,45,V",
		auto: "turret8 fuel6 gem6 miner3 drone2 laser1 mine2", g: 42, mass: 0.9},
	{name: "Point of No Return", w: 60, h: 66, path: "48,6,4 48,18 12,22 12,34 22,36 38,36 46,38 46,50 16,55", rooms: "20,57,13,4.4;26,29,6,4;46,44,6,6", items: "core:12,57 hole:26,28/0.4 gate:30,20,V switch:38,19,U trap:33,37,V",
		auto: "turret9 fuel9 gem6 miner4 drone3 silo2 laser2 mine3", g: 44, mass: 0.95},
	{name: "The Singularity Engine", w: 54, h: 44, path: "27,6,4 27,18", rooms: "27,28,21,11.5", items: "boss:27,27/20/11 boulder:11,31 boulder:43,31 fuel:19,33 fuel:35,33 fuel:9,30 hole:9,20/0.35 hole:45,20/0.35",
		auto: "gem6 miner3", g: 44, mass: 0.75},
}

var (
	builtOnce sync.Once
	built     [NumLevels]*Level
)

// Builtin returns campaign level n (1..NumLevels).
func Builtin(n int) *Level {
	builtOnce.Do(func() {
		for i := range specs {
			built[i] = specs[i].build(i + 1)
		}
	})
	if n < 1 || n > NumLevels {
		n = 1
	}
	return built[n-1]
}

func nums(s string) []float64 {
	var out []float64
	for _, f := range strings.FieldsFunc(s, func(r rune) bool { return r == ',' || r == '/' }) {
		v, err := strconv.ParseFloat(f, 64)
		if err != nil {
			panic("bad number in built-in level: " + s)
		}
		out = append(out, v)
	}
	return out
}

func (s *spec) build(id int) *Level {
	l := &Level{ID: id, Name: s.name, Moon: (id-1)/5 + 1, W: s.w, H: s.h, Gravity: s.g, Flip: s.flip, Water: s.water, Mass: s.mass}
	r := NewRand(uint64(id)*101 + 3)
	g := make([][]byte, s.h)
	ph := r.In(0, 6)
	for y := range g {
		g[y] = make([]byte, s.w)
		for x := range g[y] {
			g[y][x] = '#'
			top := Sky + 1.2*math.Sin(float64(x)*0.45+ph) + 0.9*math.Sin(float64(x)*0.17+ph*2)
			if float64(y) < top {
				g[y][x] = '.'
			}
		}
	}
	set := func(c byte, f func(p V) bool) {
		for y := 0; y < s.h-2; y++ {
			for x := range g[y] {
				if (y < Sky-2 || x >= 2 && x < s.w-2) && f(V{float64(x), float64(y)}) {
					g[y][x] = c
				}
			}
		}
	}
	var line []V // points along the tunnels
	for _, st := range strings.Split(s.path, ";") {
		var prev V
		pw := 0.0
		for i, f := range strings.Fields(st) {
			n := nums(f)
			hw := 2.6
			if len(n) > 2 {
				hw = n[2]
			}
			p := V{n[0], n[1]}
			if i > 0 {
				a, b, wa, wb := prev, p, pw, hw
				set('.', func(q V) bool {
					ab := b.Sub(a)
					t := clamp(q.Sub(a).Dot(ab)/ab.Dot(ab), 0, 1)
					return q.Dist(a.Add(ab.Mul(t))) < wa+(wb-wa)*t+0.35*math.Sin(q.X*1.7+q.Y*2.3+ph)
				})
				for t := 0.0; t < 1; t += 0.05 {
					line = append(line, a.Add(b.Sub(a).Mul(t)))
				}
			}
			prev, pw = p, hw
		}
	}
	ell := func(c byte, list string) {
		for _, e := range strings.Split(list, ";") {
			if n := nums(strings.TrimSpace(e)); len(n) == 4 {
				set(c, func(q V) bool {
					dx, dy := (q.X-n[0])/n[2], (q.Y-n[1])/n[3]
					return dx*dx*dx*dx+dy*dy < 1+0.12*math.Sin(q.X*1.3+ph)
				})
			}
		}
	}
	ell('.', s.rooms)
	ell('#', s.rocks)
	for y := range g {
		l.Rows = append(l.Rows, string(g[y]))
	}
	sx := line[0].X
	l.Items = append(l.Items, Item{T: "spawn", X: sx, Y: 5})
	for _, f := range strings.Fields(s.items) {
		k := strings.SplitN(f, ":", 2)
		it := Item{T: k[0]}
		pr := strings.Split(k[1], "/")
		xy := strings.Split(pr[0], ",")
		p := nums(xy[0] + "," + xy[1])
		it.X, it.Y = p[0], p[1]
		it.D = "D"
		if len(xy) > 2 {
			it.D = xy[2]
		}
		if len(pr) > 1 {
			it.P = nums(strings.Join(pr[1:], ","))
		}
		l.Items = append(l.Items, it)
	}
	l.scatter(s.auto, line, r)
	l.defaults()
	l.ID = id
	return l
}

// scatter places the "auto" items with the level's own seed.
func (l *Level) scatter(auto string, line []V, r *Rand) {
	near := func(x, y int, d float64) bool {
		for _, it := range l.Items {
			if it.T != "fan" && it.T != "boss" && math.Hypot(it.X-float64(x), it.Y-float64(y)) < d {
				return true
			}
		}
		return false
	}
	path := func(x, y int) float64 {
		m := 99.0
		for _, p := range line {
			m = math.Min(m, p.Dist(V{float64(x), float64(y)}))
		}
		return m
	}
	open := func(x, y, k int) bool {
		for a := -k; a <= k; a++ {
			for b := -k; b <= k; b++ {
				if l.rock(x+a, y+b) {
					return false
				}
			}
		}
		return true
	}
	floor := "D"
	if l.Gravity < 0 {
		floor = "U"
	}
	for _, f := range strings.Fields(auto) {
		i := strings.IndexAny(f, "0123456789")
		kind := f[:i]
		n, _ := strconv.Atoi(f[i:])
		for tries := 0; n > 0 && tries < 6000; tries++ {
			x, y := 3+r.N(l.W-6), Sky+5+r.N(l.H-Sky-7)
			if l.rock(x, y) {
				continue
			}
			it := Item{T: kind, X: float64(x), Y: float64(y)}
			gap := 3.2
			if tries > 3000 {
				gap = 2.1
			}
			if onWall[kind] {
				d := floor
				switch kind {
				case "turret", "silo", "laser", "lamp", "magnet":
					d = string("DULR"[r.N(4)])
				case "icicle":
					d = "U"
				}
				v := dirV(d)
				dx, dy := int(v.X), int(v.Y)
				ok := l.rock(x+dx, y+dy)
				for k := -1; k <= 1; k++ {
					ok = ok && !l.rock(x+k*abs(dy), y+k*abs(dx)) && l.rock(x+dx+k*abs(dy), y+dy+k*abs(dx))
				}
				far := 0 // free space in front
				for far < 14 && !l.rock(x-dx*far, y-dy*far) {
					far++
				}
				switch kind {
				case "laser":
					ok = ok && far >= 4 && far <= 8 && path(x, y) < 3.4
				case "icicle":
					ok = ok && far >= 5
				case "turret", "silo":
					ok = ok && far >= 3
				}
				if !ok || near(x, y, gap) {
					continue
				}
				it.D = d
				if kind == "turret" && l.Moon >= 4 && r.F() < 0.3 {
					it.P = []float64{1}
				}
			} else {
				k := 1
				if kind == "drone" {
					k = 2
				}
				if !open(x, y, k) || near(x, y, gap) || kind == "mine" && path(x, y) < 1.5 {
					continue
				}
				if kind == "drone" {
					it.P = []float64{1.5 + r.F()*2, r.F()}
				}
			}
			l.Items = append(l.Items, it)
			n--
		}
	}
	// every third level ends in a race: it has a reactor
	if l.ID%5 == 2 || l.ID%5 == 4 {
		for tries := 0; tries < 6000; tries++ {
			x, y := 5+r.N(l.W-10), Sky+8+r.N(l.H-Sky-9)
			dy := 1
			if floor == "U" {
				dy = -1
			}
			ok := true
			for k := -2; k <= 2; k++ {
				ok = ok && !l.rock(x+k, y) && l.rock(x+k, y+dy) && !l.rock(x+k, y-dy)
			}
			if ok && !near(x, y, 3.5) {
				l.Items = append(l.Items, Item{T: "reactor", X: float64(x), Y: float64(y), D: floor})
				break
			}
		}
	}
}
