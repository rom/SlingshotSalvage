// Package sim is the complete, deterministic Slingshot Salvage simulation:
// flight, gravity, cables, caves, enemies, bosses, the built-in levels and
// the autopilot. It has no dependencies outside the standard library and no
// notion of a screen. The browser client runs it as WebAssembly, the tests
// run it natively, and online co-op runs it in lockstep on two machines, so
// nothing in here may depend on map order, wall-clock time or global
// randomness.
package sim

import "math"

// V is a 2D vector. Y points down, like the screen.
type V struct{ X, Y float64 }

func (a V) Add(b V) V               { return V{a.X + b.X, a.Y + b.Y} }
func (a V) Sub(b V) V               { return V{a.X - b.X, a.Y - b.Y} }
func (a V) Mul(k float64) V         { return V{a.X * k, a.Y * k} }
func (a V) Dot(b V) float64         { return a.X*b.X + a.Y*b.Y }
func (a V) Len() float64            { return math.Sqrt(a.X*a.X + a.Y*a.Y) }
func (a V) Dist(b V) float64        { return a.Sub(b).Len() }
func (a V) Angle() float64          { return math.Atan2(a.Y, a.X) }
func polar(ang, r float64) V        { return V{math.Cos(ang) * r, math.Sin(ang) * r} }
func clamp(x, a, b float64) float64 { return math.Max(a, math.Min(b, x)) }

func (a V) Norm() V {
	l := a.Len()
	if l < 1e-9 {
		return V{0, -1}
	}
	return V{a.X / l, a.Y / l}
}

// wrap brings an angle into (-pi, pi].
func wrap(a float64) float64 {
	for a > math.Pi {
		a -= 2 * math.Pi
	}
	for a <= -math.Pi {
		a += 2 * math.Pi
	}
	return a
}

// Rand is a small deterministic generator (splitmix64).
type Rand struct{ s uint64 }

func NewRand(seed uint64) *Rand { return &Rand{seed} }

func (r *Rand) Uint() uint64 {
	r.s += 0x9e3779b97f4a7c15
	z := r.s
	z = (z ^ (z >> 30)) * 0xbf58476d1ce4e5b9
	z = (z ^ (z >> 27)) * 0x94d049bb133111eb
	return z ^ (z >> 31)
}

// F returns a float in [0,1).
func (r *Rand) F() float64 { return float64(r.Uint()>>11) / (1 << 53) }

// In returns a float in [a,b).
func (r *Rand) In(a, b float64) float64 { return a + (b-a)*r.F() }

// N returns an int in [0,n).
func (r *Rand) N(n int) int { return int(r.Uint() % uint64(n)) }

// ---------------------------------------------------------------------------
// The cave: a grid of solid/empty nodes turned into jagged vector outlines.

// Cell is the distance between two cave nodes in world units.
const Cell = 40.0

// Seg is one wall segment; N points into the open cave.
type Seg struct{ A, B, N V }

// Cave is the collision and drawing geometry of a level.
type Cave struct {
	W, H  int       // nodes
	dens  []float64 // node densities, > 0.5 is rock
	cells [][]Seg   // wall segments per grid cell
}

func (c *Cave) d(x, y int) float64 {
	if y < 0 {
		return 0 // open sky
	}
	if x < 0 || x >= c.W || y >= c.H {
		return 1
	}
	return c.dens[y*c.W+x]
}

// Sample is the interpolated density at a point.
func (c *Cave) Sample(p V) float64 {
	fx, fy := p.X/Cell, p.Y/Cell
	x, y := int(math.Floor(fx)), int(math.Floor(fy))
	fx -= float64(x)
	fy -= float64(y)
	return (c.d(x, y)*(1-fx)+c.d(x+1, y)*fx)*(1-fy) + (c.d(x, y+1)*(1-fx)+c.d(x+1, y+1)*fx)*fy
}

// Solid reports whether a point is inside rock.
func (c *Cave) Solid(p V) bool { return c.Sample(p) > 0.5 }

// newCave builds the outlines. solid holds W*H nodes; flat marks nodes whose
// walls stay straight because something stands on them.
func newCave(w, h int, solid, flat []bool, seed uint64) *Cave {
	c := &Cave{W: w, H: h, dens: make([]float64, w*h)}
	r := NewRand(seed*7919 + 17)
	for i, s := range solid {
		n := r.F()
		if flat[i] {
			n = 0
		}
		if s {
			c.dens[i] = 1 - 0.36*n
		} else {
			c.dens[i] = 0.36 * n
		}
	}
	c.cells = make([][]Seg, w*h)
	for y := -1; y < h; y++ {
		for x := -1; x < w; x++ {
			if s := c.march(x, y); len(s) > 0 && x >= 0 && y >= 0 {
				c.cells[y*w+x] = s
			}
		}
	}
	return c
}

func (c *Cave) march(x, y int) []Seg {
	// corners clockwise from top left
	cs := [4]V{{float64(x), float64(y)}, {float64(x + 1), float64(y)}, {float64(x + 1), float64(y + 1)}, {float64(x), float64(y + 1)}}
	ds := [4]float64{c.d(x, y), c.d(x+1, y), c.d(x+1, y+1), c.d(x, y+1)}
	var pts []V
	for i := 0; i < 4; i++ {
		j := (i + 1) % 4
		if (ds[i] > 0.5) != (ds[j] > 0.5) {
			t := (0.5 - ds[i]) / (ds[j] - ds[i])
			pts = append(pts, cs[i].Add(cs[j].Sub(cs[i]).Mul(t)).Mul(Cell))
		}
	}
	mk := func(a, b V) Seg {
		t := b.Sub(a).Norm()
		n := V{-t.Y, t.X}
		m := a.Add(b).Mul(0.5)
		if c.Sample(m.Add(n.Mul(1.5))) > c.Sample(m.Sub(n.Mul(1.5))) {
			n = n.Mul(-1)
		}
		return Seg{a, b, n}
	}
	switch len(pts) {
	case 2:
		return []Seg{mk(pts[0], pts[1])}
	case 4: // saddle: join so that the centre value decides
		if (c.Sample(V{(float64(x) + 0.5) * Cell, (float64(y) + 0.5) * Cell}) > 0.5) == (ds[0] > 0.5) {
			return []Seg{mk(pts[0], pts[1]), mk(pts[2], pts[3])}
		}
		return []Seg{mk(pts[3], pts[0]), mk(pts[1], pts[2])}
	}
	return nil
}

// Segs calls f for every segment near p.
func (c *Cave) segs(p V, r float64, f func(s *Seg)) {
	x0, x1 := int((p.X-r)/Cell), int((p.X+r)/Cell)
	y0, y1 := int((p.Y-r)/Cell), int((p.Y+r)/Cell)
	for y := max(y0, 0); y <= min(y1, c.H-1); y++ {
		for x := max(x0, 0); x <= min(x1, c.W-1); x++ {
			l := c.cells[y*c.W+x]
			for i := range l {
				f(&l[i])
			}
		}
	}
}

// Contact finds the deepest wall contact of a circle.
func (c *Cave) Contact(p V, r float64) (n V, depth float64, hit bool) {
	if c.Solid(p) {
		// centre inside the rock: walk out along the density gradient
		const e = 8
		g := V{c.Sample(V{p.X + e, p.Y}) - c.Sample(V{p.X - e, p.Y}), c.Sample(V{p.X, p.Y + e}) - c.Sample(V{p.X, p.Y - e})}
		return g.Mul(-1).Norm(), r + 2, true
	}
	c.segs(p, r, func(s *Seg) {
		ab := s.B.Sub(s.A)
		t := clamp(p.Sub(s.A).Dot(ab)/math.Max(ab.Dot(ab), 1e-9), 0, 1)
		q := s.A.Add(ab.Mul(t))
		d := p.Dist(q)
		if d < r && r-d > depth {
			depth, hit = r-d, true
			if d > 0.01 {
				n = p.Sub(q).Mul(1 / d)
			} else {
				n = s.N
			}
		}
	})
	return
}

// Clear reports whether the straight line from a to b stays in the open.
func (c *Cave) Clear(a, b V) bool {
	d := b.Sub(a)
	n := int(d.Len()/7) + 1
	for i := 1; i < n; i++ {
		if c.Solid(a.Add(d.Mul(float64(i) / float64(n)))) {
			return false
		}
	}
	return true
}

// cast walks from p in direction dir until rock and returns the wall point.
func (c *Cave) cast(p, dir V, far float64) (V, bool) {
	for d := 0.0; d < far; d += 2 {
		if q := p.Add(dir.Mul(d)); c.Solid(q) {
			return q, true
		}
	}
	return p, false
}

// Outlines joins the wall segments into polylines for drawing. A closed loop
// repeats its first point.
func (c *Cave) Outlines() [][]V {
	type key [2]int
	k := func(p V) key { return key{int(math.Round(p.X * 16)), int(math.Round(p.Y * 16))} }
	var all []Seg
	at := map[key][]int{}
	for _, l := range c.cells {
		for _, s := range l {
			at[k(s.A)] = append(at[k(s.A)], len(all))
			at[k(s.B)] = append(at[k(s.B)], len(all))
			all = append(all, s)
		}
	}
	used := make([]bool, len(all))
	grow := func(line []V) []V {
		for {
			end := k(line[len(line)-1])
			next := -1
			for _, i := range at[end] {
				if !used[i] {
					next = i
					break
				}
			}
			if next < 0 {
				return line
			}
			used[next] = true
			if k(all[next].A) == end {
				line = append(line, all[next].B)
			} else {
				line = append(line, all[next].A)
			}
		}
	}
	var out [][]V
	for i := range all {
		if used[i] {
			continue
		}
		used[i] = true
		line := grow([]V{all[i].A, all[i].B})
		if k(line[0]) != k(line[len(line)-1]) {
			for a, b := 0, len(line)-1; a < b; a, b = a+1, b-1 {
				line[a], line[b] = line[b], line[a]
			}
			line = grow(line)
		}
		out = append(out, line)
	}
	return out
}
