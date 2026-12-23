package sim

import (
	"encoding/json"
	"errors"
	"fmt"
	"math"
	"strings"
	"unicode"
	"unicode/utf8"
)

// Sky is the number of node rows above ground.
const Sky = 9

// EscapeY is the height (world units) at which ship and core are safe.
const EscapeY = 2.2 * Cell

// Limits for levels made in the editor.
const (
	MinW, MaxW = 24, 90
	MinH, MaxH = 22, 90
	MaxItems   = 150
	MaxJSON    = 48 << 10
)

// Item is one thing placed in a cave. X and Y are node coordinates of open
// space; D is the wall it sits on: D(own), U(p), L(eft), R(ight).
type Item struct {
	T string    `json:"t"`
	X float64   `json:"x"`
	Y float64   `json:"y"`
	D string    `json:"d,omitempty"`
	P []float64 `json:"p,omitempty"`
}

// Level is a playable map; it is also the file format of the level editor.
type Level struct {
	V       int      `json:"v"`
	ID      int      `json:"id"` // 1..40, 0 = custom
	Name    string   `json:"name"`
	Moon    int      `json:"moon"` // 1..8
	W       int      `json:"w"`
	H       int      `json:"h"`
	Rows    []string `json:"rows"` // '#' rock, '.' open
	Items   []Item   `json:"items"`
	Gravity float64  `json:"gravity"`         // units/s², negative = upwards
	Flip    float64  `json:"flip,omitempty"`  // seconds between gravity reversals
	Water   float64  `json:"water,omitempty"` // node row of the water surface
	Mass    float64  `json:"mass,omitempty"`  // core mass, ship = 1
	Time    float64  `json:"time,omitempty"`  // par time in seconds
	Fuse    float64  `json:"fuse,omitempty"`  // reactor countdown in seconds
}

// ItemKinds are the item types a level may contain, with the maximum count.
var ItemKinds = map[string]int{
	"spawn": 2, "core": 1, "boulder": 4, "turret": 40, "fuel": 30, "reactor": 3,
	"gate": 6, "bulkhead": 6, "trap": 4, "switch": 6, "drone": 14, "mine": 24,
	"silo": 10, "laser": 10, "magnet": 14, "miner": 20, "icicle": 30, "hole": 4,
	"fan": 12, "lamp": 30, "gem": 30, "boss": 1,
}

// onWall says which items need a wall to sit on.
var onWall = map[string]bool{"core": true, "boulder": true, "turret": true, "fuel": true, "reactor": true,
	"switch": true, "silo": true, "laser": true, "magnet": true, "miner": true, "icicle": true, "lamp": true}

func dirV(d string) V {
	switch d {
	case "U":
		return V{0, -1}
	case "L":
		return V{-1, 0}
	case "R":
		return V{1, 0}
	}
	return V{0, 1}
}

// Has reports whether the level contains an item of type t.
func (l *Level) Has(t string) bool {
	for _, it := range l.Items {
		if it.T == t {
			return true
		}
	}
	return false
}

func (l *Level) rock(x, y int) bool {
	if y < 0 {
		return false
	}
	if x < 0 || x >= l.W || y >= l.H {
		return true
	}
	return l.Rows[y][x] == '#'
}

func finite(xs ...float64) bool {
	for _, x := range xs {
		if math.IsNaN(x) || math.IsInf(x, 0) {
			return false
		}
	}
	return true
}

// ParseLevel reads and validates an editor level. It never trusts its input:
// levels arrive from files, clipboards and co-op partners.
func ParseLevel(b []byte) (*Level, error) {
	l, n, err := parse(b)
	if err != nil {
		return nil, err
	}
	if n["core"]+n["boss"] == 0 {
		return nil, errors.New("a level needs a core")
	}
	if n["boss"] > 0 && n["boulder"] == 0 {
		return nil, errors.New("a boss needs a wrecking ball (boulder)")
	}
	if n["spawn"] == 0 {
		return nil, errors.New("a level needs a start point")
	}
	if e := l.checkReach(); e != nil {
		return nil, e
	}
	return l, nil
}

// ParseDraft reads a level that may still lack a start, a core or a way out.
// The editor draws its preview with it.
func ParseDraft(b []byte) (*Level, error) {
	l, _, err := parse(b)
	return l, err
}

func parse(b []byte) (*Level, map[string]int, error) {
	if len(b) > MaxJSON {
		return nil, nil, errors.New("level too large")
	}
	l := &Level{}
	if err := json.Unmarshal(b, l); err != nil {
		return nil, nil, fmt.Errorf("bad level: %w", err)
	}
	l.ID = 0
	if l.Moon < 1 || l.Moon > 8 {
		return nil, nil, errors.New("moon must be 1-8")
	}
	if l.W < MinW || l.W > MaxW || l.H < MinH || l.H > MaxH || len(l.Rows) != l.H {
		return nil, nil, errors.New("bad level size")
	}
	for _, r := range l.Rows {
		if len(r) != l.W || strings.Trim(r, "#.") != "" {
			return nil, nil, errors.New("bad level rows")
		}
	}
	if utf8.RuneCountInString(l.Name) > 40 {
		return nil, nil, errors.New("name too long")
	}
	for _, r := range l.Name {
		if unicode.IsControl(r) || r == utf8.RuneError {
			return nil, nil, errors.New("bad name")
		}
	}
	if !finite(l.Gravity, l.Flip, l.Water, l.Mass, l.Time, l.Fuse) || len(l.Items) > MaxItems {
		return nil, nil, errors.New("bad level values")
	}
	l.Gravity = clamp(l.Gravity, -90, 90)
	l.Flip = clamp(l.Flip, 0, 60)
	l.Water = clamp(l.Water, 0, MaxH)
	n := map[string]int{}
	for i := range l.Items {
		it := &l.Items[i]
		m, ok := ItemKinds[it.T]
		if n[it.T]++; !ok || n[it.T] > m {
			return nil, nil, fmt.Errorf("item %q: unknown or too many", it.T)
		}
		if !finite(it.X, it.Y) || !finite(it.P...) || len(it.P) > 8 || it.X < 0 || it.Y < 0 || it.X >= float64(l.W) || it.Y >= float64(l.H) {
			return nil, nil, fmt.Errorf("item %q: bad position", it.T)
		}
		for j := range it.P {
			it.P[j] = clamp(it.P[j], -2000, 2000)
		}
	}
	l.defaults()
	return l, n, nil
}

// checkReach makes sure the core can be reached from the start.
func (l *Level) checkReach() error {
	var from, to *Item
	for i := range l.Items {
		switch l.Items[i].T {
		case "spawn":
			from = &l.Items[i]
		case "core", "boss":
			to = &l.Items[i]
		}
	}
	seen := make([]bool, l.W*l.H)
	q := [][2]int{{int(from.X), int(from.Y)}}
	for len(q) > 0 {
		p := q[len(q)-1]
		q = q[:len(q)-1]
		if p[0] < 0 || p[1] < 0 || p[0] >= l.W || p[1] >= l.H || seen[p[1]*l.W+p[0]] || l.rock(p[0], p[1]) {
			continue
		}
		seen[p[1]*l.W+p[0]] = true
		q = append(q, [2]int{p[0] + 1, p[1]}, [2]int{p[0] - 1, p[1]}, [2]int{p[0], p[1] + 1}, [2]int{p[0], p[1] - 1})
	}
	if !seen[int(to.Y)*l.W+int(to.X)] {
		return errors.New("the core cannot be reached from the start")
	}
	return nil
}

func (l *Level) defaults() {
	l.V = 1
	if l.Mass <= 0 {
		l.Mass = 0.9
	}
	l.Mass = clamp(l.Mass, 0.3, 2)
	if l.Time <= 0 {
		l.Time = 40 + float64(l.H)*1.6
		if l.Has("boss") {
			l.Time += 80
		}
	}
	if l.Fuse <= 0 {
		l.Fuse = 28 + float64(l.H)*0.55
	}
	l.Time, l.Fuse = clamp(l.Time, 10, 900), clamp(l.Fuse, 10, 300)
}

// place snaps the wall items of a level to their walls, levels the ground
// under them and returns the cave with each item's final world position.
func (l *Level) place() (*Cave, []V, []V) {
	solid := make([]bool, l.W*l.H)
	flat := make([]bool, l.W*l.H)
	for y, r := range l.Rows {
		for x := range r {
			solid[y*l.W+x] = r[x] == '#'
		}
	}
	at := func(x, y int) int {
		if x < 0 || y < 0 || x >= l.W || y >= l.H {
			return -1
		}
		return y*l.W + x
	}
	pos, dirs := make([]V, len(l.Items)), make([]V, len(l.Items))
	for i, it := range l.Items {
		pos[i] = V{it.X * Cell, it.Y * Cell}
		dirs[i] = dirV(it.D)
		if !onWall[it.T] {
			continue
		}
		x, y := int(it.X+0.5), int(it.Y+0.5)
		dx, dy := int(dirs[i].X), int(dirs[i].Y)
		for k := 0; k < 90; k++ {
			if j := at(x+dx, y+dy); j < 0 || solid[j] {
				break
			}
			x, y = x+dx, y+dy
		}
		wide := 1
		if it.T == "core" || it.T == "reactor" {
			wide = 2
		}
		for k := -wide; k <= wide; k++ {
			a, b := at(x+k*abs(dy), y+k*abs(dx)), at(x+dx+k*abs(dy), y+dy+k*abs(dx))
			if a >= 0 && (wide == 1 && k != 0) && solid[a] {
				a = -1 // leave narrow corners alone
			}
			if a >= 0 {
				solid[a], flat[a] = false, true
			}
			if b >= 0 {
				solid[b], flat[b] = true, true
			}
		}
		pos[i] = V{(float64(x) + 0.5*float64(dx)) * Cell, (float64(y) + 0.5*float64(dy)) * Cell}
	}
	return newCave(l.W, l.H, solid, flat, uint64(l.ID)*131+uint64(l.W*l.H)), pos, dirs
}

func abs(a int) int {
	if a < 0 {
		return -a
	}
	return a
}
