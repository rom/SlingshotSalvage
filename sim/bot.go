package sim

import (
	"math"
)

// Bot is the autopilot: it flies the demo mode and proves in the tests that
// the levels can be won. It sees the world exactly as a player's machine
// does and answers with ordinary inputs.
type Bot struct {
	W      *World
	I      int
	field  []float64
	clear  []float64
	gw, gh int
	key    int
	pwm    float64
	aimT   float64
	Goal   V
	ram    bool
	replan int
	held   int
	noFuel int
	mode   int
	target int
}

const botCell = 20.0

// NewBot makes an autopilot for ship i.
func NewBot(w *World, i int) *Bot { return &Bot{W: w, I: i, key: -1} }

type node struct {
	i int
	d float64
}

// pq is a binary min-heap without interface overhead: the demo plans routes
// while it flies.
type pq []node

func (q *pq) push(n node) {
	h := append(*q, n)
	i := len(h) - 1
	for i > 0 {
		p := (i - 1) / 2
		if h[p].d <= n.d {
			break
		}
		h[i] = h[p]
		i = p
	}
	h[i] = n
	*q = h
}

func (q *pq) pop() node {
	h := *q
	top, n := h[0], h[len(h)-1]
	h = h[:len(h)-1]
	i := 0
	for {
		c := 2*i + 1
		if c >= len(h) {
			break
		}
		if c+1 < len(h) && h[c+1].d < h[c].d {
			c++
		}
		if h[c].d >= n.d {
			break
		}
		h[i] = h[c]
		i = c
	}
	if len(h) > 0 {
		h[i] = n
	}
	*q = h
	return top
}

func (b *Bot) at(p V) int {
	x, y := int(p.X/botCell), int(p.Y/botCell)
	x, y = max(0, min(x, b.gw-1)), max(0, min(y, b.gh-1))
	return y*b.gw + x
}

func (b *Bot) pt(i int) V {
	return V{(float64(i%b.gw) + 0.5) * botCell, (float64(i/b.gw) + 0.5) * botCell}
}

func (b *Bot) measure() {
	c := b.W.Cave
	b.gw, b.gh = c.W*2, c.H*2
	b.clear = make([]float64, b.gw*b.gh)
	for i := range b.clear {
		p := b.pt(i)
		if c.Solid(p) {
			continue
		}
		r := 120.0
		c.segs(p, 120, func(s *Seg) {
			ab := s.B.Sub(s.A)
			t := clamp(p.Sub(s.A).Dot(ab)/math.Max(ab.Dot(ab), 1e-9), 0, 1)
			r = math.Min(r, p.Dist(s.A.Add(ab.Mul(t))))
		})
		b.clear[i] = r
	}
}

// plan fills the distance field towards goal. doors says whether closed
// doors block.
func (b *Bot) plan(goal V, tow, doors bool) {
	if b.clear == nil {
		b.measure()
	}
	w := b.W
	n := b.gw * b.gh
	cost := make([]float64, n)
	g := w.Grav.Norm()
	want := 46.0
	for i := range cost {
		cl := b.clear[i]
		p := b.pt(i)
		if tow {
			for _, k := range []float64{35, 70, 105} {
				cl = math.Min(cl, b.clear[b.at(p.Add(g.Mul(k)))]+14)
			}
		}
		switch {
		case b.clear[i] < 14:
			cost[i] = math.Inf(1)
		case cl < want:
			d := (want - cl) / want
			cost[i] = 1 + 9*d*d
		default:
			cost[i] = 1
		}
	}
	add := func(p V, r, c float64) {
		for y := -r; y <= r; y += botCell {
			for x := -r; x <= r; x += botCell {
				if d := math.Sqrt(x*x + y*y); d < r {
					cost[b.at(p.Add(V{x, y}))] += c * (1 - d/r)
				}
			}
		}
	}
	for _, e := range w.Ents {
		switch e.Kind {
		case KMine:
			add(e.P, 80, 14)
		case KHole:
			add(e.Home, 300+e.B*Cell, 30)
		case KTurret:
			add(e.P, 90, 3)
		case KReactor:
			add(e.P, 60, 8)
		case KIcicle:
			add(e.P, 60, 5)
		case KMagnet:
			add(e.P, 130, 8)
		case KGate, KBulkhead, KTrap:
			if doors && e.A < 0.5 && e.State == 0 {
				c, h := doorRect(e)
				for y := -h.Y - 12; y <= h.Y+12; y += 10 {
					for x := -h.X - 12; x <= h.X+12; x += 10 {
						cost[b.at(c.Add(V{x, y}))] = math.Inf(1)
					}
				}
			}
		}
	}
	// a goal inside or close to rock: take the best spot around it
	if b.clear[b.at(goal)] < 20 {
		best, o := math.Inf(1), goal
		for y := -110.0; y <= 110; y += botCell {
			for x := -110.0; x <= 110; x += botCell {
				p := o.Add(V{x, y})
				if i := b.at(p); b.clear[i] >= 20 && w.Cave.Clear(p, o) {
					if d := p.Dist(o); d < best {
						best, goal = d, p
					}
				}
			}
		}
	}
	b.field = make([]float64, n)
	for i := range b.field {
		b.field[i] = math.Inf(1)
	}
	q := &pq{{b.at(goal), 0}}
	b.field[b.at(goal)] = 0
	for len(*q) > 0 {
		c := q.pop()
		if c.d > b.field[c.i] {
			continue
		}
		x, y := c.i%b.gw, c.i/b.gw
		for dy := -1; dy <= 1; dy++ {
			for dx := -1; dx <= 1; dx++ {
				nx, ny := x+dx, y+dy
				if (dx == 0 && dy == 0) || nx < 0 || ny < 0 || nx >= b.gw || ny >= b.gh {
					continue
				}
				j := ny*b.gw + nx
				l := 1.0
				if dx != 0 && dy != 0 {
					l = 1.4142
				}
				if d := c.d + l*cost[j]; d < b.field[j] {
					b.field[j] = d
					q.push(node{j, d})
				}
			}
		}
	}
	b.Goal = goal
}

// next walks down the field while it stays in sight.
func (b *Bot) next(p V, far float64) V {
	i := b.at(p)
	best := p
	for k := 0; k < int(far/botCell); k++ {
		x, y := i%b.gw, i/b.gw
		bi, bd := i, b.field[i]
		for dy := -1; dy <= 1; dy++ {
			for dx := -1; dx <= 1; dx++ {
				nx, ny := x+dx, y+dy
				if nx < 0 || ny < 0 || nx >= b.gw || ny >= b.gh {
					continue
				}
				if j := ny*b.gw + nx; b.field[j] < bd {
					bi, bd = j, b.field[j]
				}
			}
		}
		if bi == i {
			return b.Goal
		}
		i = bi
		q := b.pt(i)
		if !b.W.Cave.Clear(p, q) {
			break
		}
		best = q
	}
	return best
}

// unblock deals with closed doors in the way: find a switch, else a door to
// wreck, else a ball to wreck it with.
func (b *Bot) unblock(s *Ship, tow bool) {
	w := b.W
	for _, e := range w.Ents {
		if e.Kind == KSwitch && e.State == 0 {
			b.plan(e.P.Add(e.N.Mul(105)), tow, true)
			if !math.IsInf(b.field[b.at(s.P)], 1) {
				b.mode, b.target = 2, e.ID
				return
			}
		}
	}
	if !tow {
		for _, e := range w.Ents {
			if e.Kind == KBoulder {
				b.plan(e.P.Sub(w.Grav.Norm().Mul(70)), false, true)
				if !math.IsInf(b.field[b.at(s.P)], 1) {
					b.mode, b.target = 5, e.ID
					return
				}
			}
		}
		return
	}
	for _, e := range w.Ents {
		if (e.Kind == KBulkhead || e.Kind == KTrap) && e.State == 0 {
			side := math.Copysign(1, s.P.X-e.P.X)
			b.plan(e.P.Add(V{side * 170, 0}), tow, true)
			if !math.IsInf(b.field[b.at(s.P)], 1) {
				b.mode, b.target = 3, e.ID
				return
			}
			b.plan(e.P.Add(V{-side * 170, 0}), tow, true)
			if !math.IsInf(b.field[b.at(s.P)], 1) {
				b.mode, b.target = 3, e.ID
				return
			}
		}
	}
}

// Step decides the input for the next tick.
func (b *Bot) Step() Input {
	w := b.W
	s := w.Ships[b.I]
	if !s.Alive || w.State != Playing {
		b.key = -1
		return Input{}
	}
	var in Input
	core := w.Core()
	load := w.byID[s.Cable]
	tow := load != nil
	// ---- what next? -----------------------------------------------------
	var fuel *Ent
	if s.Fuel < s.FuelMax*0.45 && w.Tick > b.noFuel {
		bd := 1e9
		for _, e := range w.Ents {
			if e.Kind == KFuel && b.field != nil {
				if d := e.P.Dist(s.P); d < bd && d < 520 && w.Cave.Clear(s.P, e.P.Add(e.N.Mul(20))) {
					fuel, bd = e, d
				}
			}
		}
	}
	goal := V{w.spawns[0].X, EscapeY - 30}
	mode, id := 0, 0 // mode: 0 go home, 1 fetch core, 2 switch, 3 wreck, 4 fuel, 5 fetch ball
	if (!tow || load.Kind == KBoulder) && core != nil {
		n := core.N
		if core.State != 0 {
			n = w.Grav.Mul(-1).Norm()
		}
		goal, mode = core.P.Add(n.Mul(72)), 1
	}
	var boss *Ent
	for _, e := range w.Ents {
		if e.Kind == KBoss {
			boss = e
		}
	}
	if core == nil && boss != nil {
		if tow {
			// a launching spot on the roomier side of the boss
			side := 1.0
			if s.P.X < boss.P.X {
				side = -1
			}
			if math.Abs(boss.P.X+side*220-boss.Home.X) > boss.Vel.X-50 {
				side = -side
			}
			goal, mode = V{boss.P.X + side*220, clamp(boss.P.Y-70, boss.Home.Y-boss.Vel.Y+50, boss.Home.Y+boss.Vel.Y-130)}, 6
		} else {
			bd := math.Inf(1)
			for _, e := range w.Ents {
				if e.Kind == KBoulder {
					d := e.P.Dist(s.P)
					if e.P.Dist(boss.P) < 150 {
						d += 400
					}
					if d < bd {
						bd = d
						goal, mode, id = e.P.Sub(w.Grav.Norm().Mul(72)), 5, e.ID
					}
				}
			}
		}
	}
	doorsShut := 0
	for _, e := range w.Ents {
		if isDoor(e) && e.State == 0 {
			doorsShut += e.ID
		}
	}
	key := mode*1000003 + doorsShut*101 + int(goal.X/16)*7 + int(goal.Y/16)*7919
	if w.GravDir < 0 {
		key++
	}
	if fuel != nil {
		mode = 4
		goal = fuel.P.Add(fuel.N.Mul(60))
		key = 77777777 + fuel.ID
	}
	held := 0
	if load != nil {
		held = load.ID
	}
	key = key*31 + held
	if b.replan--; (key != b.key && b.replan < 75) || b.replan <= 0 || held != b.held {
		b.key, b.replan, b.held = key, 90, held
		b.mode, b.target = mode, id
		b.plan(goal, tow, true)
		if math.IsInf(b.field[b.at(s.P)], 1) && b.clear[b.at(s.P)] >= 14 && doorsShut > 0 {
			b.unblock(s, tow)
		}
	}
	if b.mode == 4 && math.IsInf(b.field[b.at(s.P)], 1) {
		b.noFuel, b.key = w.Tick+900, -1 // behind a door
	}
	mode = b.mode
	target := w.byID[b.target]
	if mode == 5 && target != nil && target.P.Dist(s.P) < 118 && w.Hookable(s) == target {
		in.Bits |= Hook
	}
	if load != nil && load.Kind == KBoulder && mode != 3 && mode != 6 {
		in.Bits |= Hook // door is open: drop the ball
		b.key = -1
	}
	// ---- steering ---------------------------------------------------------
	vmax := 125.0
	if tow {
		vmax = 78
	}
	to := b.next(s.P, 170)
	d := to.Sub(s.P)
	left := s.P.Dist(b.Goal)
	v := math.Min(vmax, 18+left*0.75)
	if cl := b.clear[b.at(s.P)]; cl < 40 {
		v = math.Min(v, 70)
	}
	vd := d.Norm().Mul(v)
	if d.Len() < 8 {
		vd = V{}
	}
	if mode == 3 && target != nil && target.N.X < target.N.Y {
		// throw the load at the door: back off, run up, cut the cable
		dir := math.Copysign(1, s.P.X-target.P.X)
		y := target.P.Y - 56
		run := 0.0
		for d := 120.0; d <= 270; d += 15 {
			if b.clear[b.at(V{target.P.X + dir*d, y})] < 24 {
				break
			}
			run = d
		}
		near := math.Abs(s.P.X-target.P.X) < run+60 && w.Cave.Clear(s.P, V{target.P.X + dir*24, target.P.Y})
		if near && run > 0 {
			toward := -s.Vel.X * dir
			gap := math.Abs(s.P.X - target.P.X)
			if !b.ram {
				vd = V{clamp((target.P.X+dir*run-s.P.X)*1.5, -90, 90), clamp((y-s.P.Y)*2, -70, 70)}
				b.ram = math.Abs(gap-run) < 28 && s.Vel.Len() < 40 && load != nil && load.Vel.Len() < 45
			} else {
				vd = V{-dir * 200, clamp((y-s.P.Y)*2, -60, 60)}
				if load != nil && (gap < 100 || gap < 150 && toward > 105) {
					if toward > 60 {
						in.Bits |= Hook
					}
					b.ram = false
				}
			}
		} else {
			b.ram = false
		}
	}
	if mode == 6 && boss != nil && load != nil {
		gap := boss.P.Dist(s.P)
		rel := load.Vel.Sub(boss.N)
		to := boss.P.Sub(load.P)
		miss := math.Abs(rel.X*to.Y-rel.Y*to.X) / math.Max(rel.Len(), 1)
		closing := load.Vel.Sub(boss.N).Dot(boss.P.Sub(load.P).Norm())
		if !b.ram {
			b.ram = gap > 170 && gap < 300 && s.Vel.Len() < 70 && math.Abs(s.P.Y-boss.P.Y) < 130
			if w.L.Moon == 8 { // wait until the gap in the shield comes round
				dir := 1.0
				if int(boss.HP)%2 == 0 {
					dir = -1
				}
				b.ram = b.ram && math.Abs(wrap(boss.Ang+dir*0.46*w.rage(boss)-s.P.Sub(boss.P).Angle())) < 0.6
			}
		} else {
			lead := boss.P.Add(boss.N.Mul(0.4)).Add(V{0, -52})
			vd = lead.Sub(s.P).Norm().Mul(190)
			if gap < 155 {
				vd = s.P.Sub(boss.P).Norm().Mul(100)
			}
			if load.P.Dist(boss.P) < boss.R+150 && closing > 95 && miss < boss.R*0.8 && boss.State == bossOpen &&
				(w.L.Moon != 8 || math.Abs(wrap(load.P.Sub(boss.P).Angle()-boss.Ang)) < 0.9) {
				in.Bits |= Hook
				b.ram = false
			} else if gap < 110 {
				b.ram = false
			}
		}
	}
	if boss != nil && boss.State != bossDead && !b.ram { // keep out of its reach
		if d := s.P.Sub(boss.P); d.Len() < boss.R+95 {
			vd = vd.Add(d.Norm().Mul(130))
		}
		if w.L.Moon == 7 && boss.N != (V{}) && boss.T > -1.5 { // side-step the lunge
			d := s.P.Sub(boss.N)
			if d.Len() < 170 {
				if d.Len() < 5 {
					d = V{0, -1}
				}
				vd = d.Norm().Mul(170)
			}
			in.Bits |= Shield
		}
	}
	if load != nil && load.State != 0 { // calm the pendulum
		if mode != 3 && !b.ram {
			vd = vd.Add(V{(load.Vel.X - s.Vel.X) * 0.35, 0})
		}
	}
	for _, e := range w.Ents { // keep away from flying trouble
		if e.Kind == KDrone && e.P.Dist(s.P) < 100 {
			vd = vd.Add(s.P.Sub(e.P).Norm().Mul(60))
		}
	}
	m := 1.0
	if load != nil && load.State != 0 {
		m += load.Mass
	}
	f := vd.Sub(s.Vel).Mul(2.6).Sub(w.forceAt(s.P)).Mul(m)
	if s.InWater {
		f = f.Add(s.Vel.Mul(1.3 * m))
	}
	if n, dep, ok := w.Cave.Contact(s.P, 26); ok {
		f = f.Add(n.Mul(dep * 9 * m))
	}
	mag := f.Len()
	head := f
	if mag < 30 {
		head = w.Grav.Mul(-1)
	}
	// ---- shooting ------------------------------------------------------------
	b.aimT -= DT
	shootAt := func(p V, far float64) bool {
		return s.P.Dist(p) < far && w.Cave.Clear(s.P, p.Add(s.P.Sub(p).Norm().Mul(8)))
	}
	var prey *Ent
	if mode == 2 && target != nil && shootAt(target.P.Add(target.N.Mul(6)), 240) {
		prey = target
	}
	if prey == nil {
		bd := 330.0
		for _, e := range w.Ents {
			if e.Kind == KTurret || e.Kind == KSilo || e.Kind == KDrone || (e.Kind == KMine && e.P.Dist(s.P) < 170) {
				if l := e.P.Dist(s.P); l < bd && shootAt(e.P.Add(e.N.Mul(6)), 330) {
					prey, bd = e, l
				}
			}
		}
	}
	if prey != nil && b.aimT < -0.75 && (s.Vel.Len() < 95) {
		b.aimT = 0.85
	}
	if prey != nil && b.aimT > 0 {
		l := prey.P.Dist(s.P)
		a := prey.P.Add(prey.Vel.Mul(l / 430)).Sub(s.Vel.Mul(l / 430)).Sub(s.P)
		head = a
		ha := math.Atan2(a.X, -a.Y)
		if math.Abs(wrap(ha-s.Ang)) < 0.09+12/l {
			in.Bits |= Fire
		}
	}
	ha := math.Atan2(head.X, -head.Y)
	in.Bits |= Aimed
	in.Aim = uint8(int(math.Round(wrap(ha)/(2*math.Pi)*256)) & 255)
	fa := math.Atan2(f.X, -f.Y)
	if e := math.Abs(wrap(fa - s.Ang)); e < 0.6 && mag > 30 {
		b.pwm += math.Min(1, mag/thrustAcc*math.Cos(e))
		if b.pwm >= 1 {
			b.pwm = math.Min(b.pwm-1, 0.5)
			in.Bits |= Thrust
		}
	}
	// ---- shield, tractor beam, cable --------------------------------------------
	if s.Fuel > 8 {
		for i := range w.Shots {
			q := &w.Shots[i]
			if q.Owner < 0 {
				r := s.P.Sub(q.P)
				rv := q.Vel.Sub(s.Vel)
				t := r.Dot(rv) / math.Max(rv.Dot(rv), 1)
				if t > 0 && t < 0.28 && r.Sub(rv.Mul(t)).Len() < 26 {
					in.Bits |= Shield
				}
			}
		}
		if n, _, ok := w.Cave.Contact(s.P.Add(s.Vel.Mul(0.12)), shipR); ok && -s.Vel.Dot(n) > 55 {
			in.Bits |= Shield
		}
		for _, e := range w.Ents {
			if (e.Kind == KFuel && s.Fuel < s.FuelMax-20 || e.Kind == KMiner) && e.P.Dist(s.P) < 105 && w.Cave.Clear(s.P, e.P) {
				in.Bits |= Shield
			}
			if e.Kind == KLaser && e.State != 0 {
				r := s.P.Sub(e.P)
				if t := r.Dot(e.N); t > 0 && t < e.A && math.Abs(r.X*e.N.Y-r.Y*e.N.X) < 24 {
					in.Bits |= Shield
				}
			}
		}
	}
	if mode == 1 && core != nil && s.P.Dist(core.P) < 112 && w.Hookable(s) == core {
		in.Bits |= Hook
	}
	return in
}
