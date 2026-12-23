package sim

import (
	"encoding/binary"
	"hash/fnv"
	"math"
)

// DT is the fixed time step.
const DT = 1.0 / 60

// Input bits.
const (
	Left = 1 << iota
	Right
	Thrust
	Fire
	Shield
	Hook
	Aimed // Aim holds the wanted heading (touch stick, gamepad stick)
)

// Input is what one player does during one tick. It is small and exact so
// that co-op machines can exchange it.
type Input struct {
	Bits uint8
	Aim  uint8 // heading in 1/256 turns
}

// Kind of entity.
type Kind int

const (
	KNone Kind = iota
	KTurret
	KFuel
	KReactor
	KCore
	KBoulder
	KGate
	KBulkhead
	KTrap
	KSwitch
	KDrone
	KMine
	KSilo
	KLaser
	KMagnet
	KMiner
	KIcicle
	KHole
	KFan
	KLamp
	KGem
	KBoss
	KStand
)

var kindOf = map[string]Kind{"turret": KTurret, "fuel": KFuel, "reactor": KReactor, "core": KCore, "boulder": KBoulder,
	"gate": KGate, "bulkhead": KBulkhead, "trap": KTrap, "switch": KSwitch, "drone": KDrone, "mine": KMine, "silo": KSilo,
	"laser": KLaser, "magnet": KMagnet, "miner": KMiner, "icicle": KIcicle, "hole": KHole, "fan": KFan, "lamp": KLamp,
	"gem": KGem, "boss": KBoss}

// Ev is a cosmetic event for sound and particles.
type Ev struct {
	Kind int
	P    V
	A    float64
}

const (
	EvShoot = iota + 1
	EvEnemyShoot
	EvSpark
	EvBoom
	EvBigBoom
	EvWall
	EvHook
	EvCut
	EvPickup
	EvShield
	EvDoor
	EvSwitch
	EvAlarm
	EvBeep
	EvBossHit
	EvPling
	EvBossDie
	EvWin
	EvDie
	EvRespawn
	EvSplash
	EvIcicle
	EvMiner
	EvGem
	EvFlip
	EvCoreWall
	EvLaunch
	EvLoadHit
	EvCrumble
	EvBossAct
	EvFlipWarn
	EvLost
)

// Ship is a player's craft.
type Ship struct {
	P, Vel         V
	Ang, Spin      float64 // heading: 0 = up, clockwise
	Hull, HullMax  float64
	Fuel, FuelMax  float64
	Alive          bool
	Thrust, Shield bool
	Cable          int // id of the towed load, 0 = none
	Len            float64
	Cool, Invuln   float64
	Respawn        float64
	Idle           float64
	hookHeld       bool
	InWater        bool
	Tension        float64
}

// Ent is anything else in the cave.
type Ent struct {
	Kind   Kind
	ID     int
	P, Vel V
	Home   V
	N      V // wall normal, or half size for doors
	Ang    float64
	HP     float64
	HPMax  float64
	R      float64
	State  int
	T      float64
	A, B   float64
	Hidden bool
	Mass   float64
	Dead   bool
}

// Bullet kinds.
const (
	BPlayer = iota
	BPlasma
	BRock
	BMissile
	BIce
	BWeb
)

// Bullet is a projectile.
type Bullet struct {
	P, Vel V
	Kind   int
	Life   float64
	Owner  int
	Dmg    float64
}

// World states.
const (
	Playing = iota
	Won
	Lost
)

// Options are everything besides the map that shapes a game.
type Options struct {
	Difficulty int     `json:"difficulty"`
	Players    int     `json:"players"`
	Stamina    float64 `json:"stamina"`
	Strength   float64 `json:"strength"`
	Lives      int     `json:"lives"` // 0 = the difficulty's default
	Seed       uint64  `json:"seed"`
}

// Stats collect the bonuses of a level.
type Stats struct {
	Kills, Miners, Gems, Smashes, Deaths int
	MinersMax, GemsMax                   int
	Reactor                              bool
}

// World is one running level.
type World struct {
	L     *Level
	Opt   Options
	D     Diff
	Cave  *Cave
	Ships []*Ship
	Ents  []*Ent
	Shots []Bullet
	Ev    []Ev
	Stats Stats

	Tick    int
	State   int
	StateT  float64
	Time    float64
	Score   int
	Lives   int
	Fuse    float64 // seconds left, < 0 = reactor fine
	Grav    V
	GravDir float64
	FlipT   float64
	Gust    V
	WaterY  float64 // 0 = none
	Shake   float64

	byID    map[int]*Ent
	nextID  int
	pos     []V
	dirs    []V
	rng     *Rand
	spawns  []V
	Towed   bool // the core has been lifted once
	refills []refill
}

// NewWorld starts a level.
func NewWorld(l *Level, o Options) *World {
	if o.Players < 1 {
		o.Players = 1
	}
	if o.Players > 2 {
		o.Players = 2
	}
	o.Difficulty = max(0, min(o.Difficulty, len(Diffs)-1))
	o.Stamina, o.Strength = clamp(o.Stamina, 0, 100), clamp(o.Strength, 0, 100)
	w := &World{L: l, Opt: o, D: Diffs[o.Difficulty], rng: NewRand(o.Seed + uint64(l.ID)*977 + 5)}
	w.Cave, w.pos, w.dirs = l.place()
	w.Lives = o.Lives
	if w.Lives <= 0 {
		w.Lives = w.D.Lives
	}
	w.build()
	return w
}

func (w *World) build() {
	w.Ents, w.Shots, w.byID, w.nextID, w.spawns, w.refills = nil, nil, map[int]*Ent{}, 1, nil, nil
	w.Fuse, w.GravDir, w.Towed = -1, 1, false
	w.FlipT = w.L.Flip
	w.Stats.MinersMax, w.Stats.GemsMax, w.Stats.Miners, w.Stats.Gems, w.Stats.Reactor = 0, 0, 0, 0, false
	w.WaterY = w.L.Water * Cell
	var gates, switches []*Ent
	for i, it := range w.L.Items {
		p, n := w.pos[i], w.dirs[i].Mul(-1)
		par := func(k int, def float64) float64 {
			if k < len(it.P) {
				return it.P[k]
			}
			return def
		}
		if it.T == "spawn" {
			w.spawns = append(w.spawns, p)
			continue
		}
		e := &Ent{Kind: kindOf[it.T], P: p, N: n, HP: 1, R: 14, T: w.rng.In(0, 2)}
		e.Ang = math.Atan2(n.X, -n.Y)
		off := 0.0
		switch e.Kind {
		case KTurret:
			e.HP, e.R, off = w.D.TurretHP, 15, 10
			e.B = par(0, 0) // 1 = spread turret
		case KFuel:
			e.R, off = 14, 14
			e.HP, e.A = 1, 25
		case KReactor:
			e.HP, e.R, off = 6, 34, 32
		case KCore:
			st := &Ent{Kind: KStand, P: p, N: n, Ang: e.Ang, HP: 1, R: 1}
			w.add(st)
			e.R, off, e.HP, e.Mass = 15, 33, 100, w.L.Mass
			if w.Opt.Players > 1 {
				e.Mass *= 1.9
			}
		case KBoulder:
			e.R, off, e.HP, e.Mass = 17, 17.5, 1, par(0, 0.85)
		case KGate, KBulkhead, KTrap:
			e.N, e.R = w.door(&e.P, it.D), 0
			e.HP = w.D.DoorHP
			if e.Kind == KTrap {
				e.State = 1 // open until the core is lifted
				e.A = 1
			}
			if e.Kind == KGate {
				gates = append(gates, e)
			}
		case KSwitch:
			e.R, off = 14, 8
			switches = append(switches, e)
		case KDrone:
			e.R, e.HP = 14, w.D.TurretHP
			e.A, e.B = par(0, 3)*Cell, par(1, 0)*Cell
		case KMine:
			e.R = 13
		case KSilo:
			e.R, off, e.HP = 16, 12, w.D.TurretHP+1
		case KLaser:
			q, _ := w.Cave.cast(p.Add(n.Mul(6)), n, 14*Cell)
			e.A, e.B = p.Dist(q), par(0, 1.6)
			e.R = 9
		case KMagnet:
			e.R, off = 18, 10
			e.A = par(0, 1) // -1 repels
		case KMiner:
			e.R, off = 12, 10
			w.Stats.MinersMax++
		case KIcicle:
			e.R, off = 11, 16
		case KHole:
			e.R, e.A = 26, par(0, 1)
			e.B = par(1, 0) // orbit radius in cells
		case KFan:
			// P: width, height (cells), force x, force y
			e.N = V{par(0, 6) * Cell / 2, par(1, 6) * Cell / 2}
			e.Vel = V{par(2, 0), par(3, -60)}
		case KLamp:
			off = 8
		case KGem:
			w.Stats.GemsMax++
			e.R = 12
		case KBoss:
			e.Vel = V{par(0, 9) * Cell, par(1, 5) * Cell}
			initBoss(w, e)
		}
		e.P = e.P.Add(n.Mul(off))
		if e.Kind == KGate || e.Kind == KBulkhead || e.Kind == KTrap || e.Kind == KFan || e.Kind == KBoss {
			e.P = e.P.Sub(n.Mul(off))
		}
		e.Home = e.P
		e.HPMax = e.HP
		w.add(e)
	}
	for i, s := range switches {
		if i < len(gates) {
			s.A = float64(gates[i].ID)
		}
	}
	if len(w.spawns) == 0 { // an unfinished cave in the editor
		w.spawns = []V{{float64(w.L.W) * Cell / 2, 5 * Cell}}
	}
	w.Ships = nil
	for i := 0; i < w.Opt.Players; i++ {
		s := &Ship{}
		s.HullMax = 100 + 2*w.Opt.Stamina
		s.FuelMax = 100 + 2*w.Opt.Stamina
		s.Fuel = s.FuelMax
		w.Ships = append(w.Ships, s)
		w.respawn(i)
	}
	w.gravity()
}

// door stretches a door from its position to the walls on both sides.
func (w *World) door(p *V, d string) V {
	a, b := V{0, -1}, V{0, 1}
	if d == "H" || d == "L" || d == "R" {
		a, b = V{-1, 0}, V{1, 0}
	}
	q0, _ := w.Cave.cast(*p, a, 12*Cell)
	q1, _ := w.Cave.cast(*p, b, 12*Cell)
	*p = q0.Add(q1).Mul(0.5)
	h := q0.Dist(q1)/2 + 10
	if a.X != 0 {
		return V{h, 12}
	}
	return V{12, h}
}

func (w *World) add(e *Ent) *Ent {
	e.ID = w.nextID
	w.nextID++
	w.Ents = append(w.Ents, e)
	w.byID[e.ID] = e
	return e
}

func (w *World) ev(k int, p V, a float64) {
	if len(w.Ev) < 200 {
		w.Ev = append(w.Ev, Ev{k, p, a})
	}
}

func (w *World) respawn(i int) {
	s := w.Ships[i]
	p := w.spawns[min(i, len(w.spawns)-1)]
	if i > 0 && len(w.spawns) < 2 {
		p.X += 70
	}
	s.P, s.Vel, s.Ang, s.Spin = p, V{}, 0, 0
	s.Hull, s.Alive, s.Invuln, s.Respawn, s.Cable, s.Idle = s.HullMax, true, 2.5, 0, 0, 0
	s.Fuel = math.Max(s.Fuel, s.FuelMax*0.7)
	w.ev(EvRespawn, s.P, float64(i))
	// a pilot who starts over must be able to get back to the core
	for _, o := range w.Ships {
		if o != s && o.Alive {
			return
		}
	}
	w.Towed = false
	for _, e := range w.Ents {
		if e.Kind == KTrap {
			e.State = 1
		}
	}
}

func (w *World) gravity() {
	w.Grav = V{0, w.L.Gravity * w.D.Gravity * w.GravDir}
}

// Core returns the core, or nil while a boss still holds it.
func (w *World) Core() *Ent {
	for _, e := range w.Ents {
		if e.Kind == KCore && !e.Dead {
			return e
		}
	}
	return nil
}

func isLoad(k Kind) bool { return k == KCore || k == KBoulder }

// forceAt is the field acceleration at a point: gravity, wind, black holes.
func (w *World) forceAt(p V) V {
	g := w.Grav
	if w.WaterY > 0 && p.Y > w.WaterY {
		g = g.Mul(0.3)
	}
	for _, e := range w.Ents {
		switch e.Kind {
		case KFan:
			if math.Abs(p.X-e.P.X) < e.N.X && math.Abs(p.Y-e.P.Y) < e.N.Y {
				g = g.Add(e.Vel.Mul(w.D.Hazard))
			}
		case KHole:
			d := e.P.Sub(p)
			r := math.Max(d.Len(), 30)
			if r < 420 {
				k := 620000 * e.A * w.D.Hazard / (r * r)
				k = math.Min(k, 210) * (1 - r/420)
				g = g.Add(d.Mul(k / r))
			}
		}
	}
	return g
}

// Step advances the world by one tick.
func (w *World) Step(in []Input) {
	w.Tick++
	w.Ev = w.Ev[:0]
	w.Shake *= 0.9
	if w.State != Playing {
		w.StateT += DT
	} else {
		w.Time += DT
	}
	w.weather()
	for i, s := range w.Ships {
		var k Input
		if i < len(in) && w.State == Playing {
			k = in[i]
		}
		w.stepShip(i, s, k)
	}
	w.stepLoads()
	w.cables()
	for i := 0; i < len(w.Ents); i++ {
		if e := w.Ents[i]; !e.Dead {
			w.stepEnt(e)
		}
	}
	w.stepShots()
	n := 0
	for _, e := range w.Ents {
		if e.Dead {
			delete(w.byID, e.ID)
			if e.Kind == KFuel && w.L.Has("boss") {
				w.refills = append(w.refills, refill{e.Home, e.N, 18})
			}
			continue
		}
		w.Ents[n] = e
		n++
	}
	w.Ents = w.Ents[:n]
	w.refuel()
	w.judge()
}

// refill is a fuel tank on its way back into a boss arena, so that a long
// fight cannot run dry.
type refill struct {
	p, n V
	t    float64
}

func (w *World) refuel() {
	k := 0
	for _, r := range w.refills {
		if r.t -= DT; r.t > 0 {
			w.refills[k] = r
			k++
			continue
		}
		w.add(&Ent{Kind: KFuel, P: r.p, Home: r.p, N: r.n, Ang: math.Atan2(r.n.X, -r.n.Y), R: 14, HP: 1, HPMax: 1, A: 25})
		w.ev(EvRespawn, r.p, 2)
	}
	w.refills = w.refills[:k]
}

func (w *World) weather() {
	if w.L.Flip > 0 && w.State == Playing {
		before := w.FlipT
		w.FlipT -= DT
		if before > 2 && w.FlipT <= 2 {
			w.ev(EvFlipWarn, V{}, 0)
		}
		if w.FlipT <= 0 {
			w.FlipT = w.L.Flip
			w.GravDir = -w.GravDir
			w.gravity()
			w.ev(EvFlip, V{}, w.GravDir)
		}
	}
	if w.Fuse >= 0 && w.State == Playing {
		b := math.Ceil(w.Fuse)
		w.Fuse -= DT
		if math.Ceil(w.Fuse) != b {
			w.ev(EvBeep, V{}, b)
		}
		if w.Fuse <= 0 {
			w.Shake = 40
			w.Fuse = 0
			for i, s := range w.Ships {
				if s.Alive {
					w.kill(i)
				}
				s.Respawn = 99
			}
			w.ev(EvBigBoom, w.Ships[0].P, 3)
			w.Lives--
			w.State, w.StateT = Lost, 0
			if w.Lives > 0 {
				w.State = blown
			} else {
				w.ev(EvLost, V{}, 0)
			}
		}
	}
	if w.State == blown && w.StateT > 3 {
		w.State, w.StateT = Playing, 0
		w.build()
	}
}

// blown is the short pause after a reactor explosion before the level
// starts over.
const blown = 3

const (
	thrustAcc = 300.0
	shipR     = 12.0
	cableLen  = 92.0
	hookRange = 150.0
	// SmashSpeed is the relative speed at which a swinging load wrecks things.
	SmashSpeed = 85.0
)

func (w *World) stepShip(i int, s *Ship, in Input) {
	if !s.Alive {
		s.Thrust, s.Shield = false, false
		if s.Respawn > 0 && w.State == Playing {
			if s.Respawn -= DT; s.Respawn <= 0 && w.Lives > 0 {
				w.respawn(i)
			}
		}
		return
	}
	s.Cool -= DT
	s.Invuln -= DT
	ice := w.L.Moon == 6
	// steering
	want := 0.0
	const turn = 4.1
	if in.Bits&Aimed != 0 {
		d := wrap(float64(in.Aim)/256*2*math.Pi - s.Ang)
		want = clamp(d*9, -turn*1.25, turn*1.25)
	} else {
		if in.Bits&Left != 0 {
			want -= turn
		}
		if in.Bits&Right != 0 {
			want += turn
		}
	}
	resp := 0.45
	if ice {
		resp = 0.16
	}
	s.Spin += (want - s.Spin) * resp
	s.Ang = wrap(s.Ang + s.Spin*DT)
	up := V{math.Sin(s.Ang), -math.Cos(s.Ang)}

	s.Shield = in.Bits&Shield != 0 && s.Fuel > 0
	s.Thrust = in.Bits&Thrust != 0 && s.Fuel > 0
	acc := w.forceAt(s.P)
	wet := w.WaterY > 0 && s.P.Y > w.WaterY
	if wet != s.InWater {
		s.InWater = wet
		w.ev(EvSplash, V{s.P.X, w.WaterY}, s.Vel.Len())
	}
	if s.Thrust {
		k := thrustAcc
		if wet {
			k *= 0.85
		}
		acc = acc.Add(up.Mul(k))
		s.Fuel -= 1.7 * w.D.Fuel * DT
	}
	if s.Shield {
		s.Fuel -= 4.2 * w.D.Fuel * DT
		w.tractor(i, s)
	}
	s.Fuel = math.Max(0, s.Fuel)
	drag := 0.12 + w.D.Assist*0.5
	if wet {
		drag = 1.5
	}
	s.Vel = s.Vel.Add(acc.Mul(DT))
	s.Vel = s.Vel.Mul(1 - drag*DT)
	if l := s.Vel.Len(); l > 430 {
		s.Vel = s.Vel.Mul(430 / l)
	}
	s.P = s.P.Add(s.Vel.Mul(DT))
	w.bounds(&s.P, &s.Vel, shipR)

	// walls and doors
	hit := func(n V, depth float64) {
		s.P = s.P.Add(n.Mul(depth))
		vn := s.Vel.Dot(n)
		if vn >= 0 {
			return
		}
		e := 0.25
		if s.Shield {
			e = 0.6
		}
		if ice {
			e = 0.75
		}
		s.Vel = s.Vel.Sub(n.Mul((1 + e) * vn))
		if !ice {
			s.Vel = s.Vel.Mul(0.985)
		}
		imp := -vn
		if imp > 26 {
			w.ev(EvWall, s.P.Sub(n.Mul(shipR)), imp)
		}
		if safe := 58.0 + 14*w.D.Assist; imp > safe && !s.Shield {
			w.hurt(i, (imp-safe)*0.62*w.D.Damage)
		} else if s.Shield && imp > safe {
			s.Fuel -= imp * 0.02
		}
	}
	if n, d, ok := w.Cave.Contact(s.P, shipR); ok {
		hit(n, d)
	}
	for _, e := range w.Ents {
		if isDoor(e) && e.A < 0.95 {
			if n, d, ok := rectHit(e, s.P, shipR); ok {
				hit(n, d)
			}
		}
	}
	// weapons
	if in.Bits&Fire != 0 && s.Cool <= 0 {
		s.Cool = 0.17
		w.Shots = append(w.Shots, Bullet{P: s.P.Add(up.Mul(17)), Vel: up.Mul(430).Add(s.Vel), Kind: BPlayer, Life: 1.25, Owner: i, Dmg: 1})
		w.ev(EvShoot, s.P.Add(up.Mul(17)), float64(i))
	}
	// cable
	if in.Bits&Hook != 0 {
		if !s.hookHeld {
			if s.Cable != 0 {
				w.ev(EvCut, s.P, float64(i))
				s.Cable = 0
			} else if e := w.Hookable(s); e != nil {
				s.Cable = e.ID
				s.Len = math.Max(s.P.Dist(e.P), 50)
				w.ev(EvHook, e.P, float64(i))
			}
		}
		s.hookHeld = true
	} else {
		s.hookHeld = false
	}
	if s.Cable != 0 {
		if w.byID[s.Cable] == nil {
			s.Cable = 0
		} else if s.Len < cableLen {
			s.Len = math.Min(cableLen, s.Len+60*DT)
		} else {
			s.Len = math.Max(cableLen, s.Len-60*DT)
		}
	}
	// stranded without fuel
	if s.Fuel <= 0 && s.Vel.Len() < 12 {
		if s.Idle += DT; s.Idle > 4 {
			w.kill(i)
		}
	} else {
		s.Idle = 0
	}
}

// Hookable is the nearest load the ship could hook now.
func (w *World) Hookable(s *Ship) *Ent {
	var best *Ent
	bd := hookRange
	for _, e := range w.Ents {
		if isLoad(e.Kind) && !e.Dead {
			if d := s.P.Dist(e.P); d < bd && w.Cave.Clear(s.P, e.P.Add(s.P.Sub(e.P).Norm().Mul(e.R))) {
				best, bd = e, d
			}
		}
	}
	return best
}

func (w *World) bounds(p, v *V, r float64) {
	if p.Y < r+4 {
		p.Y = r + 4
		v.Y = math.Max(0, v.Y)
	}
	mx := float64(w.L.W-1) * Cell
	if p.X < r {
		p.X, v.X = r, math.Abs(v.X)*0.4
	}
	if p.X > mx-r {
		p.X, v.X = mx-r, -math.Abs(v.X)*0.4
	}
}

func isDoor(e *Ent) bool { return e.Kind == KGate || e.Kind == KBulkhead || e.Kind == KTrap }

// doorRect is the part of a door that is still in the way. Doors slide into
// one wall; A is how far they are open (0..1).
func doorRect(e *Ent) (c, h V) {
	c, h = e.P, e.N
	if h.X > h.Y {
		l := h.X * (1 - e.A)
		c.X -= h.X - l
		h.X = l
	} else {
		l := h.Y * (1 - e.A)
		c.Y -= h.Y - l
		h.Y = l
	}
	return
}

func rectHit(e *Ent, p V, r float64) (n V, depth float64, hit bool) {
	c, h := doorRect(e)
	q := V{clamp(p.X, c.X-h.X, c.X+h.X), clamp(p.Y, c.Y-h.Y, c.Y+h.Y)}
	d := p.Sub(q)
	l := d.Len()
	if l >= r {
		return V{}, 0, false
	}
	if l > 0.01 {
		return d.Mul(1 / l), r - l, true
	}
	dx, dy := h.X-math.Abs(p.X-c.X), h.Y-math.Abs(p.Y-c.Y)
	if dx < dy {
		return V{math.Copysign(1, p.X-c.X), 0}, dx + r, true
	}
	return V{0, math.Copysign(1, p.Y-c.Y)}, dy + r, true
}

func (w *World) hurt(i int, dmg float64) {
	s := w.Ships[i]
	if s.Invuln > 0 || !s.Alive || w.State != Playing || dmg <= 0 {
		return
	}
	s.Hull -= dmg
	w.Shake = math.Max(w.Shake, math.Min(12, dmg*0.3))
	if s.Hull <= 0 {
		w.kill(i)
	}
}

func (w *World) kill(i int) {
	s := w.Ships[i]
	if !s.Alive {
		return
	}
	s.Alive, s.Cable, s.Respawn = false, 0, 2.4
	w.Shake = 18
	w.Stats.Deaths++
	w.ev(EvDie, s.P, float64(i))
	if w.Fuse == 0 {
		return
	}
	w.Lives--
	if w.Lives <= 0 {
		w.Lives = 0
		for _, o := range w.Ships {
			if o.Alive {
				return // the partner fights on
			}
		}
		w.State, w.StateT = Lost, 0
		w.ev(EvLost, V{}, 0)
	}
}

// tractor pulls fuel and miners to a shielded ship, like in Thrust.
func (w *World) tractor(i int, s *Ship) {
	for _, e := range w.Ents {
		if (e.Kind != KFuel && e.Kind != KMiner && e.Kind != KGem) || e.Dead {
			continue
		}
		d := s.P.Sub(e.P)
		l := d.Len()
		if l > 125 || !w.Cave.Clear(s.P, e.P) {
			continue
		}
		e.State = 1
		e.P = e.P.Add(d.Mul((70 + (125-l)*1.4) * DT / math.Max(l, 1)))
		if l < 26 {
			w.collect(i, e)
		}
	}
}

func (w *World) collect(i int, e *Ent) {
	s := w.Ships[i]
	e.Dead = true
	switch e.Kind {
	case KFuel:
		s.Fuel = math.Min(s.FuelMax, s.Fuel+e.A)
		w.Score += 150
		w.ev(EvPickup, e.P, 0)
	case KMiner:
		w.Stats.Miners++
		w.Score += 500
		w.ev(EvMiner, e.P, 0)
	case KGem:
		w.Stats.Gems++
		w.Score += 250
		w.ev(EvGem, e.P, 0)
	}
}

func (w *World) stepLoads() {
	for _, e := range w.Ents {
		if !isLoad(e.Kind) || e.Dead {
			continue
		}
		held := w.held(e)
		if e.State == 0 { // at rest on its stand
			taut := false
			for _, s := range w.Ships {
				if s.Cable == e.ID && s.P.Dist(e.P) >= s.Len-0.5 {
					taut = true
				}
			}
			if !taut {
				continue
			}
			e.State = 1
		}
		if e.Kind == KCore && held && !w.Towed {
			w.Towed = true
			w.closeTraps()
		}
		acc := w.forceAt(e.P)
		drag := 0.1
		if held {
			drag = 0.22 + w.D.Assist*0.7
		}
		if w.WaterY > 0 && e.P.Y > w.WaterY {
			drag = 1.4
		}
		for _, m := range w.Ents {
			if m.Kind == KMagnet {
				d := m.P.Sub(e.P)
				if r := math.Max(d.Len(), 26); r < 300 {
					k := m.A * w.D.Hazard * math.Min(150, 1.9e6/(r*r)) * (1 - r/300)
					acc = acc.Add(d.Mul(k / r))
				}
			}
			if m.Kind == KBoss {
				acc = acc.Add(bossPull(w, m, e.P))
			}
		}
		e.Vel = e.Vel.Add(acc.Mul(DT)).Mul(1 - drag*DT)
		if l := e.Vel.Len(); l > 560 {
			e.Vel = e.Vel.Mul(560 / l)
		}
		e.P = e.P.Add(e.Vel.Mul(DT))
		e.Ang += e.Vel.X * DT / 30
		w.bounds(&e.P, &e.Vel, e.R)
		wall := func(n V, d float64) {
			e.P = e.P.Add(n.Mul(d))
			vn := e.Vel.Dot(n)
			if vn >= 0 {
				return
			}
			k := 0.35
			if w.L.Moon == 6 {
				k = 0.7
			}
			e.Vel = e.Vel.Sub(n.Mul((1 + k) * vn))
			t := e.Vel.Sub(n.Mul(e.Vel.Dot(n)))
			if w.L.Moon != 6 {
				e.Vel = e.Vel.Sub(t.Mul(0.05))
			}
			if vn < -30 {
				w.ev(EvCoreWall, e.P.Sub(n.Mul(e.R)), -vn)
			}
			if safe := 80 + 40*w.D.Assist; e.Kind == KCore && -vn > safe {
				w.hurtCore(e, (-vn-safe)*0.16*w.D.Damage)
			}
		}
		if n, d, ok := w.Cave.Contact(e.P, e.R); ok {
			wall(n, d)
		}
		w.loadHits(e, wall)
	}
}

func (w *World) held(e *Ent) bool {
	for _, s := range w.Ships {
		if s.Cable == e.ID {
			return true
		}
	}
	return false
}

func (w *World) closeTraps() {
	for _, d := range w.Ents {
		if d.Kind == KTrap {
			d.State = 0
			w.ev(EvDoor, d.P, 0)
		}
	}
	w.ev(EvAlarm, V{}, 0)
}

func (w *World) hurtCore(e *Ent, d float64) {
	if w.State != Playing {
		return
	}
	e.HP -= d
	if e.HP > 0 {
		return
	}
	if w.D.Assist >= 0.5 { // the gentle modes never break the core
		e.HP = 1
		return
	}
	w.ev(EvBigBoom, e.P, 2)
	w.Shake = 25
	for i, s := range w.Ships {
		if s.Alive && s.P.Dist(e.P) < 170 {
			s.Invuln = 0
			w.hurt(i, 999)
		}
	}
	for _, s := range w.Ships {
		if s.Cable == e.ID {
			s.Cable = 0
		}
	}
	// a fresh core is beamed to the stand
	e.P, e.Vel, e.State, e.HP = e.Home, V{}, 0, 100
}

// loadHits lets a moving load wreck things.
func (w *World) loadHits(l *Ent, wall func(V, float64)) {
	speed := l.Vel.Len()
	smash := SmashSpeed / (1 + 0.004*w.Opt.Strength)
	for _, e := range w.Ents {
		if e == l || e.Dead {
			continue
		}
		if isDoor(e) {
			if e.A >= 0.95 {
				continue
			}
			if n, d, ok := rectHit(e, l.P, l.R); ok {
				vn := -l.Vel.Dot(n)
				if e.Kind != KGate && vn > smash*0.8 && e.T <= 0 {
					e.HP--
					e.T = 0.25
					w.ev(EvLoadHit, l.P.Sub(n.Mul(l.R)), vn)
					w.Shake = math.Max(w.Shake, 8)
					if vn > smash*1.7 {
						e.HP--
					}
					if e.HP <= 0 {
						e.Dead = true
						w.Stats.Smashes++
						w.Score += 400
						w.ev(EvCrumble, e.P, math.Max(e.N.X, e.N.Y))
						l.Vel = l.Vel.Mul(0.7)
						continue
					}
				}
				wall(n, d)
			}
			continue
		}
		d := l.P.Dist(e.P)
		switch e.Kind {
		case KTurret, KSilo, KDrone, KMine, KReactor, KSwitch, KIcicle, KMagnet:
			if d < l.R+e.R && l.Vel.Sub(e.Vel).Len() > smash*0.6 && l.State != 0 {
				if e.Kind == KMagnet && speed < smash {
					continue
				}
				if e.Kind == KReactor && e.State != 0 {
					continue
				}
				w.ev(EvLoadHit, e.P, speed)
				if e.Kind != KSwitch && e.Kind != KReactor {
					w.Stats.Smashes++
					w.Score += 100 // smashing pays more than shooting
				}
				w.damage(e, 99)
				l.Vel = l.Vel.Mul(0.8)
			}
		case KBoss:
			bossHit(w, e, l, smash)
		}
	}
}

// cables solves the rope constraints between ships and loads.
func (w *World) cables() {
	pull := 1 + 0.006*w.Opt.Strength
	for _, s := range w.Ships {
		s.Tension = 0
	}
	for it := 0; it < 6; it++ {
		for _, s := range w.Ships {
			if s.Cable == 0 || !s.Alive {
				continue
			}
			e := w.byID[s.Cable]
			if e == nil {
				continue
			}
			d := e.P.Sub(s.P)
			l := d.Len()
			if l <= s.Len || l < 1 {
				continue
			}
			n := d.Mul(1 / l)
			im1, im2 := 1.0, pull/e.Mass
			if e.State == 0 {
				im2 = 0
			}
			corr := (l - s.Len) * 0.6 / (im1 + im2)
			s.P = s.P.Add(n.Mul(corr * im1))
			e.P = e.P.Sub(n.Mul(corr * im2))
			if rv := e.Vel.Sub(s.Vel).Dot(n); rv > 0 {
				j := rv / (im1 + im2)
				s.Vel = s.Vel.Add(n.Mul(j * im1))
				e.Vel = e.Vel.Sub(n.Mul(j * im2))
				s.Tension += j
			}
		}
	}
}

func (w *World) damage(e *Ent, d float64) {
	e.HP -= d
	if e.HP > 0 {
		w.ev(EvSpark, e.P, 0)
		return
	}
	pts := 0
	switch e.Kind {
	case KTurret:
		pts = 200
	case KSilo:
		pts = 350
	case KDrone:
		pts = 250
	case KMine:
		pts = 100
	case KMagnet:
		pts = 300
	case KFuel:
		pts = 25
		w.blast(e.P, 70, 30)
	case KReactor:
		if e.State == 0 {
			e.State = 1
			w.Score += 1000
			w.Stats.Reactor = true
			if w.Fuse < 0 {
				w.Fuse = w.L.Fuse * w.D.Fuse
			}
			w.ev(EvBigBoom, e.P, 1)
			w.ev(EvAlarm, e.P, 1)
			w.Shake = 14
		}
		e.HP = 1
		return
	case KSwitch:
		e.HP = 1
		if g := w.byID[int(e.A)]; g != nil && e.State == 0 {
			g.State = 1
			e.State = 1
			w.ev(EvSwitch, e.P, 0)
			w.ev(EvDoor, g.P, 1)
		}
		return
	case KIcicle:
		e.Dead = true
		w.ev(EvIcicle, e.P, 0)
		return
	default:
		return
	}
	e.Dead = true
	w.Stats.Kills++
	w.Score += pts
	w.ev(EvBoom, e.P, float64(e.Kind))
	if e.Kind == KMine {
		w.blast(e.P, 85, 34)
	}
}

// blast hurts everything near an explosion.
func (w *World) blast(p V, r, dmg float64) {
	for i, s := range w.Ships {
		if d := s.P.Dist(p); d < r && s.Alive {
			s.Vel = s.Vel.Add(s.P.Sub(p).Norm().Mul(120 * (1 - d/r)))
			if !s.Shield {
				w.hurt(i, dmg*w.D.Damage*(1.2-d/r))
			}
		}
	}
	for _, e := range w.Ents {
		if !e.Dead && (e.Kind == KMine || e.Kind == KTurret || e.Kind == KDrone) && e.P.Dist(p) < r {
			w.damage(e, 2)
		}
	}
}

func (w *World) judge() {
	if w.State != Playing {
		return
	}
	c := w.Core()
	if c == nil || c.P.Y > EscapeY+cableLen {
		return
	}
	for _, s := range w.Ships {
		if s.Alive && s.Cable == c.ID && s.P.Y < EscapeY {
			w.State, w.StateT = Won, 0
			w.ev(EvWin, s.P, 0)
			return
		}
	}
}

// Result is the bill after a level.
type Result struct {
	Base, Time, Fuel, Core, Reactor, Miners, Gems, Clean int
	Total, Stars, XP                                     int
}

// Finish computes the bonuses of a won level.
func (w *World) Finish() Result {
	k := w.D.Score
	c := w.Core()
	hp := 0.0
	if c != nil {
		hp = c.HP
	}
	f := 0.0
	for _, s := range w.Ships {
		f = math.Max(f, s.Fuel/s.FuelMax)
	}
	r := Result{Base: int(float64(w.Score) * k)}
	r.Time = int(math.Max(0, w.L.Time-w.Time) * 25 * k)
	r.Fuel = int(f * 1000 * k)
	r.Core = int(hp * 15 * k)
	if w.Fuse >= 0 {
		r.Reactor = int((2500 + w.Fuse*60) * k)
	}
	r.Miners = int(float64(w.Stats.Miners*300) * k)
	r.Gems = int(float64(w.Stats.Gems*150) * k)
	if w.Stats.Deaths == 0 {
		r.Clean = int(1500 * k)
	}
	r.Total = r.Base + r.Time + r.Fuel + r.Core + r.Reactor + r.Miners + r.Gems + r.Clean
	r.Stars = 1
	if w.Stats.Deaths == 0 && hp >= 40 {
		r.Stars++
	}
	if w.Time <= w.L.Time || w.Fuse >= 0 {
		r.Stars++
	}
	r.XP = int((100 + 12*float64(max(w.L.ID, 5)) + 40*float64(r.Stars)) * (0.7 + 0.3*k))
	return r
}

// Hash fingerprints the state, so that co-op machines can notice a desync.
func (w *World) Hash() uint32 {
	h := fnv.New32a()
	var b [8]byte
	f := func(xs ...float64) {
		for _, x := range xs {
			binary.LittleEndian.PutUint64(b[:], math.Float64bits(x))
			h.Write(b[:])
		}
	}
	f(float64(w.Tick), float64(w.Score), float64(w.State), float64(len(w.Shots)))
	for _, s := range w.Ships {
		f(s.P.X, s.P.Y, s.Vel.X, s.Vel.Y, s.Hull, s.Fuel)
	}
	for _, e := range w.Ents {
		f(float64(e.ID), e.P.X, e.P.Y, e.HP)
	}
	return h.Sum32()
}
