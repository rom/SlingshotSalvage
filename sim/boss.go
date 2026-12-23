package sim

import "math"

// The eight bosses. None of them has a health bar: guns bounce off, and only
// the swinging load hurts them. Every hit breaks off a piece (HP counts the
// pieces left) and makes the boss angrier.
//
// Ent fields: Home = arena centre, Vel = arena half size, HP = pieces left,
// State = bossX constant, T = time to the next act, A = phase clock,
// B = facing / aux value, N = last velocity (for drawing).

const (
	bossClosed = iota // armour closed: hits only pling
	bossOpen          // vulnerable
	bossHurt          // reeling, invulnerable for a moment
	bossDead
)

// EngineGap is half the opening angle in the shield of the last boss.
const EngineGap = 1.0

var bossPieces = [9]int{0, 3, 3, 3, 4, 3, 4, 4, 4}
var bossRadius = [9]float64{0, 52, 46, 54, 44, 52, 34, 56, 64}

func initBoss(w *World, e *Ent) {
	m := w.L.Moon
	e.R = bossRadius[m]
	e.HP = float64(max(2, bossPieces[m]+w.D.BossHP))
	e.State = bossOpen
	e.T = 3
}

func (w *World) rage(e *Ent) float64 {
	return (1 + 0.16*(e.HPMax-e.HP)) * (0.75 + 0.25*w.D.FireRate)
}

func stepBoss(w *World, e *Ent) {
	if e.State == bossDead {
		if e.B -= DT; w.Tick%7 == 0 {
			w.ev(EvBoom, e.P.Add(V{w.rng.In(-60, 60), w.rng.In(-50, 50)}), 0)
		}
		if e.B <= 0 {
			e.Dead = true
			w.ev(EvBossDie, e.P, float64(w.L.Moon))
			w.Shake = 30
			p := e.P
			if n, d, ok := w.Cave.Contact(p, 20); ok {
				p = p.Add(n.Mul(d))
			}
			c := w.add(&Ent{Kind: KCore, P: p, Home: p, HP: 100, HPMax: 100, R: 15, Mass: w.L.Mass, State: 1})
			if w.Opt.Players > 1 {
				c.Mass *= 1.9
			}
			w.Towed = true
			w.closeTraps()
		}
		return
	}
	if w.State != Playing {
		return
	}
	rage := w.rage(e)
	e.A += DT * rage
	prev := e.P
	c, half := e.Home, e.Vel
	s, _ := w.target(e.P, 900)
	if s == nil { // bosses always know where you are
		for _, o := range w.Ships {
			if o.Alive {
				s = o
			}
		}
	}
	aim := -math.Pi / 2
	if s != nil {
		aim = s.P.Sub(e.P).Angle()
	}
	act := func(every float64) bool {
		if e.T > 0 || s == nil {
			return false
		}
		e.T = every / rage
		return true
	}
	if e.State == bossHurt {
		if e.B -= DT; e.B <= 0 {
			e.State = bossOpen
		}
	}
	open := func(v bool) {
		if e.State != bossHurt {
			e.State = bossClosed
			if v {
				e.State = bossOpen
			}
		}
	}
	// near reports whether the load or a ship is about to touch the boss.
	ground := c.Y + half.Y
	switch w.L.Moon {
	case 1: // Old Clamps, the crab excavator: walks, lobs rocks
		e.P = V{c.X + math.Sin(e.A*0.42)*(half.X-90), ground - 48 - math.Abs(math.Sin(e.A*3))*4}
		if act(2.7) {
			for k := -1.0; k <= 1; k++ {
				w.shoot(e.P.Add(V{k * 34, -40}), -math.Pi/2+k*0.3+w.rng.In(-0.1, 0.1), 255, BRock, 4)
			}
			w.ev(EvBossAct, e.P, 1)
		}
	case 2: // Madame Gale, the storm moth: flies figures of eight, blows
		e.P = c.Add(V{math.Sin(e.A*0.55) * (half.X - 80), math.Sin(e.A*1.1) * (half.Y - 80) * 0.8})
		if act(2.4) {
			n := 5.0
			for k := 0.0; k < n; k++ {
				w.shoot(e.P, aim+(k-(n-1)/2)*0.2, 170, BPlasma, 4)
			}
			w.ev(EvBossAct, e.P, 2)
		}
		if s != nil {
			if d := s.P.Sub(e.P); d.Len() < 260 {
				s.Vel = s.Vel.Add(d.Norm().Mul(65 * w.D.Hazard * DT))
			}
		}
	case 3: // The Dredger, an octopus that has to come up for air
		cyc := math.Mod(e.A, 8)
		up := clamp(math.Min(cyc-3, 8-cyc)*1.6, 0, 1)
		x := e.P.X
		if s != nil && up < 0.2 {
			x += clamp(s.P.X-x, -95*DT*rage, 95*DT*rage)
		}
		x = clamp(x, c.X-half.X+80, c.X+half.X-80)
		e.P = V{x, w.WaterY + 82 - 104*up}
		open(up > 0.5)
		if up > 0.8 && act(1.5) {
			for k := -1.0; k <= 1; k += 2 {
				w.shoot(e.P.Add(V{k * 30, -34}), -math.Pi/2+k*w.rng.In(0.15, 0.7), 260, BRock, 4)
			}
			w.shoot(e.P.Add(V{0, -40}), aim, 180, BPlasma, 4)
			w.ev(EvBossAct, e.P, 3)
		}
	case 4: // The Widow of the Ceiling: drops on a thread
		x := e.P.X
		drop := 0.5 - 0.5*math.Cos(e.A*0.9)
		if s != nil && drop < 0.35 {
			x += clamp(s.P.X-x, -80*DT*rage, 80*DT*rage)
		}
		x = clamp(x, c.X-half.X+70, c.X+half.X-70)
		e.P = V{x, c.Y - half.Y + 56 + drop*(half.Y*2-170)}
		if act(2.2) {
			for k := -1.0; k <= 1; k++ {
				w.shoot(e.P, aim+k*0.3, 160, BWeb, 4)
			}
			w.ev(EvBossAct, e.P, 4)
		}
	case 5: // Magnus Ferrox, the magnet golem: pulls the load, then repels
		e.P = c.Add(V{math.Sin(e.A*0.3) * (half.X - 110) * 0.8, math.Sin(e.A*0.5)*30 - 20})
		cyc := math.Mod(e.A, 8)
		was := e.Ang
		e.Ang = 0
		if cyc < 3.6 {
			e.Ang = 1 // pulling, coils open
		} else if cyc > 4.6 && cyc < 6.4 {
			e.Ang = -1
		}
		open(e.Ang == 1)
		if e.Ang != was {
			w.ev(EvBossAct, e.P, 5+e.Ang*0.1)
			if e.Ang == -1 {
				for k := 0.0; k < 8; k++ {
					w.shoot(e.P, k*math.Pi/4+e.A, 150, BPlasma, 4)
				}
			}
		}
	case 6: // The Frostwyrm: loops through the ice
		a := e.A * 0.8
		e.P = c.Add(V{math.Cos(a) * (half.X - 60), math.Sin(a*2) * (half.Y - 50) * 0.75})
		e.Ang = a
		if act(2.0) {
			for k := -1.0; k <= 1; k++ {
				w.shoot(e.P, aim+k*0.16, 190, BIce, 4)
			}
			w.ev(EvBossAct, e.P, 6)
		}
		// the body: hurts, but cannot be hurt
		for k := 1; k <= 7; k++ {
			q := WyrmSeg(e, k)
			for i, s := range w.Ships {
				if s.Alive && s.P.Dist(q) < shipR+20 {
					s.Vel = s.Vel.Add(s.P.Sub(q).Norm().Mul(50))
					if !s.Shield {
						w.hurt(i, 60*DT*w.D.Damage*4)
					}
				}
			}
		}
	case 7: // The Lantern: lurks in the dark, then lunges with an open mouth
		switch {
		case e.T > 1.1: // drift
			to := c.Add(V{math.Sin(e.A*0.5) * (half.X - 90), math.Sin(e.A*0.8) * (half.Y - 90)})
			e.P = e.P.Add(to.Sub(e.P).Mul(0.9 * DT))
			open(false)
			e.B = math.Max(e.B, 0)
		case e.T > 0: // telegraph
			if e.N.X == 0 && e.N.Y == 0 && s != nil {
				e.N = s.P
				w.ev(EvBossAct, e.P, 7)
			}
			open(true)
		case e.T > -1.5: // lunge
			open(true)
			if e.State != bossHurt {
				d := e.N.Sub(e.P)
				e.P = e.P.Add(d.Mul(3.2 * DT * math.Min(1.4, rage)))
			}
		default:
			e.T, e.N = 4.2/rage, V{}
		}
		e.P.X = clamp(e.P.X, c.X-half.X+70, c.X+half.X-70)
		e.P.Y = clamp(e.P.Y, c.Y-half.Y+60, c.Y+half.Y-60)
	case 8: // Baron Klamp's Singularity Engine: a rotating shield with a gap
		e.P = c.Add(V{math.Sin(e.A*0.25) * half.X * 0.25, math.Sin(e.A*0.4) * 24})
		dir := 1.0
		if int(e.HP)%2 == 0 {
			dir = -1
		}
		e.Ang = wrap(e.Ang + dir*0.42*rage*DT)
		if act(2.3) {
			for k := -1.0; k <= 1; k++ {
				w.shoot(e.P.Add(polar(aim, 60)), aim+k*0.14, 185, BPlasma, 4)
			}
			if int(e.A)%3 == 0 {
				w.shoot(e.P.Add(polar(aim+1, 60)), aim+1, 90, BMissile, 5)
			}
			w.ev(EvBossAct, e.P, 8)
		}
	}
	if w.L.Moon != 7 {
		e.N = e.P.Sub(prev).Mul(1 / DT)
	}
	// touching a boss hurts
	for i, s := range w.Ships {
		if !s.Alive {
			continue
		}
		if d := s.P.Sub(e.P); d.Len() < e.R*0.85+shipR {
			n := d.Norm()
			s.P = e.P.Add(n.Mul(e.R*0.85 + shipR))
			if v := s.Vel.Dot(n); v < 130 {
				s.Vel = s.Vel.Add(n.Mul(130 - v))
			}
			if s.Shield {
				w.ev(EvShield, s.P, 0)
				s.Fuel = math.Max(0, s.Fuel-2)
			} else {
				w.hurt(i, 22*w.D.Damage)
			}
		}
	}
}

// WyrmSeg is the position of the k-th body segment of the Frostwyrm.
func WyrmSeg(e *Ent, k int) V {
	a := e.Ang - float64(k)*0.13
	return e.Home.Add(V{math.Cos(a) * (e.Vel.X - 60), math.Sin(a*2) * (e.Vel.Y - 50) * 0.75})
}

// bossPull is the acceleration a boss gives a load.
func bossPull(w *World, e *Ent, p V) V {
	d := e.P.Sub(p)
	r := math.Max(d.Len(), 40)
	if w.L.Moon == 5 && e.State != bossDead {
		return d.Mul(e.Ang * 210 * clamp(1.4-r/420, 0, 1) / r)
	}
	return V{}
}

func bossHit(w *World, e, l *Ent, smash float64) {
	d := l.P.Sub(e.P)
	if e.State == bossDead || d.Len() > e.R+l.R || l.State == 0 {
		return
	}
	n := d.Norm()
	rel := -l.Vel.Sub(e.N.Mul(b2f(w.L.Moon != 7))).Dot(n)
	at := e.P.Add(n.Mul(e.R))
	bounce := func(k float64) {
		l.P = e.P.Add(n.Mul(e.R + l.R + 1))
		if v := l.Vel.Dot(n); v < k {
			l.Vel = l.Vel.Add(n.Mul(k - v))
		}
	}
	ok := e.State == bossOpen && rel > smash
	if w.L.Moon == 8 && math.Abs(wrap(d.Angle()-e.Ang)) > EngineGap {
		ok = false // hit the shield, not the gap
	}
	if !ok {
		if rel > 20 {
			w.ev(EvPling, at, 1)
		}
		bounce(60)
		return
	}
	e.HP--
	w.Score += 1500
	w.Shake = 16
	w.ev(EvBossHit, at, e.HP)
	bounce(170)
	e.State, e.B = bossHurt, 1.3
	if e.HP <= 0 {
		e.State, e.B = bossDead, 2.6
		w.Score += 5000
		w.Shots = w.Shots[:0]
	}
}

func b2f(b bool) float64 {
	if b {
		return 1
	}
	return 0
}
