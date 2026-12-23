package sim

import "math"

// target is the nearest living ship with a clear line of sight.
func (w *World) target(p V, far float64) (*Ship, int) {
	var best *Ship
	bi := -1
	for i, s := range w.Ships {
		if s.Alive && s.Invuln <= 0 {
			if d := s.P.Dist(p); d < far && w.Cave.Clear(p, s.P) {
				best, bi, far = s, i, d
			}
		}
	}
	return best, bi
}

func (w *World) shoot(p V, ang, speed float64, kind int, life float64) {
	d := w.D.BulletDmg
	switch kind {
	case BRock:
		d *= 1.2
	case BMissile:
		d *= 1.4
	}
	w.Shots = append(w.Shots, Bullet{P: p, Vel: polar(ang, speed*w.D.BulletSpeed), Kind: kind, Life: life, Owner: -1, Dmg: d})
}

func (w *World) stepEnt(e *Ent) {
	if w.State != Playing && e.Kind != KBoss {
		return
	}
	e.T -= DT
	switch e.Kind {
	case KTurret:
		s, _ := w.target(e.P.Add(e.N.Mul(12)), 430)
		if s == nil {
			return
		}
		d := s.P.Sub(e.P)
		if d.Dot(e.N) < -0.1*d.Len() {
			return // behind the turret
		}
		// lead the target a little on the harder settings
		lead := d.Len() / 190 * clamp(w.D.FireRate-0.6, 0, 1)
		a := d.Add(s.Vel.Mul(lead)).Angle()
		e.A += clamp(wrap(a-e.A), -2.6*DT, 2.6*DT)
		e.A = wrap(e.A)
		if e.T <= 0 && math.Abs(wrap(a-e.A)) < 0.25 {
			e.T = w.rng.In(1.5, 2.3) / w.D.FireRate
			m := e.P.Add(polar(e.A, 20))
			if e.B == 1 {
				for k := -1.0; k <= 1; k++ {
					w.shoot(m, e.A+k*0.22, 165, BPlasma, 4)
				}
			} else {
				w.shoot(m, e.A+w.rng.In(-0.05, 0.05), 185, BPlasma, 4)
			}
			e.State = 1 - e.State
			w.ev(EvEnemyShoot, m, e.A)
		}
	case KSilo:
		if e.T <= 0 {
			if s, _ := w.target(e.P.Add(e.N.Mul(14)), 520); s != nil {
				e.T = 4.6 / w.D.FireRate
				w.shoot(e.P.Add(e.N.Mul(20)), e.N.Angle(), 90, BMissile, 5)
				w.ev(EvLaunch, e.P, 0)
			}
		}
	case KDrone:
		e.B2()
		ph := float64(w.Tick)*DT*0.7 + float64(e.ID)
		to := e.Home.Add(V{math.Sin(ph) * e.A, math.Sin(ph*1.3) * e.B})
		if s, _ := w.target(e.P, 240); s != nil {
			to = s.P.Add(e.P.Sub(s.P).Norm().Mul(110))
			if e.T <= 0 {
				e.T = 2.4 / w.D.FireRate
				a := s.P.Sub(e.P).Angle()
				w.shoot(e.P.Add(polar(a, 16)), a, 170, BPlasma, 3)
				w.ev(EvEnemyShoot, e.P, a)
			}
		}
		d := to.Sub(e.P)
		if l := d.Len(); l > 1 {
			v := d.Mul(math.Min(l*1.6, 75) / l)
			e.Vel = e.Vel.Add(v.Sub(e.Vel).Mul(0.05))
		}
		e.P = e.P.Add(e.Vel.Mul(DT))
		if n, dep, ok := w.Cave.Contact(e.P, e.R); ok {
			e.P = e.P.Add(n.Mul(dep))
		}
		w.ram(e, 20)
	case KMine:
		ph := float64(w.Tick)*DT + float64(e.ID)*1.7
		e.P = e.Home.Add(V{math.Cos(ph*0.6) * 9, math.Sin(ph) * 7})
		for i, s := range w.Ships {
			if s.Alive && s.P.Dist(e.P) < shipR+e.R {
				if s.Shield {
					w.damage(e, 9)
				} else {
					w.ev(EvBoom, e.P, float64(KMine))
					e.Dead = true
					w.hurt(i, 34*w.D.Damage)
				}
			}
		}
	case KLaser:
		cyc := math.Mod(float64(w.Tick)*DT+float64(e.ID)*0.7, e.B*2.2)
		e.State = 0
		if cyc < e.B {
			e.State = 1
		} else if cyc > e.B*2.2-0.45 {
			e.State = 2 // about to fire
		}
		if e.State == 1 {
			for i, s := range w.Ships {
				d := s.P.Sub(e.P)
				if t := d.Dot(e.N); t > 0 && t < e.A && math.Abs(d.X*e.N.Y-d.Y*e.N.X) < shipR+2 {
					if s.Shield {
						s.Fuel = math.Max(0, s.Fuel-8*DT)
					} else {
						w.hurt(i, 75*w.D.Damage*DT)
					}
					if w.Tick%4 == 0 {
						w.ev(EvSpark, s.P, 1)
					}
				}
			}
		}
	case KIcicle:
		if e.State == 0 {
			trig := func(p V) bool {
				d := p.Sub(e.P)
				return math.Abs(d.X) < 30 && d.Y > 0 && d.Y < 380
			}
			for _, s := range w.Ships {
				if s.Alive && trig(s.P) && w.Cave.Clear(e.P.Add(V{0, 18}), s.P) {
					e.State, e.T = 1, 0.5
				}
			}
		} else if e.State == 1 {
			if e.T <= 0 {
				e.State = 2
			}
		} else {
			e.Vel.Y += 240 * DT
			e.P = e.P.Add(e.Vel.Mul(DT))
			if w.ram(e, 24) || w.Cave.Solid(e.P.Add(V{0, 12})) && e.P.Y > e.Home.Y+20 {
				e.Dead = true
				w.ev(EvIcicle, e.P, 0)
			}
		}
	case KHole:
		if e.B > 0 {
			ph := float64(w.Tick)*DT*0.35 + float64(e.ID)
			e.P = e.Home.Add(polar(ph, e.B*Cell))
		}
		for i, s := range w.Ships {
			if s.Alive && s.P.Dist(e.P) < e.R {
				s.Invuln = 0
				w.hurt(i, 999)
			}
		}
		for _, l := range w.Ents {
			if isLoad(l.Kind) && l.State != 0 && l.P.Dist(e.P) < e.R {
				if l.Kind == KCore {
					l.HP = 0.5
					w.hurtCore(l, 1)
				} else {
					l.P, l.Vel, l.State = l.Home, V{}, 0
				}
				for _, s := range w.Ships {
					if s.Cable == l.ID {
						s.Cable = 0
					}
				}
			}
		}
	case KFuel, KMiner:
		if e.State == 1 {
			// dropped by the tractor beam: fall back down
			e.Vel = e.Vel.Add(w.forceAt(e.P).Mul(DT)).Mul(0.98)
			e.P = e.P.Add(e.Vel.Mul(DT))
			if n, d, ok := w.Cave.Contact(e.P, 11); ok {
				e.P = e.P.Add(n.Mul(d))
				e.Vel = V{}
			}
		}
		for i, s := range w.Ships { // landing next to it works too
			if s.Alive && s.P.Dist(e.P) < 28 {
				w.collect(i, e)
				break
			}
		}
	case KGem:
		for i, s := range w.Ships {
			if s.Alive && s.P.Dist(e.P) < 26 {
				w.collect(i, e)
				break
			}
		}
	case KGate, KTrap:
		if e.State == 1 {
			e.A = math.Min(1, e.A+DT*1.4)
		} else {
			e.A = math.Max(0, e.A-DT*1.6)
		}
	case KReactor:
		if e.State == 1 && w.Tick%14 == 0 {
			w.ev(EvSpark, e.P.Add(V{w.rng.In(-24, 24), w.rng.In(-24, 10)}), 2)
		}
	case KBoss:
		stepBoss(w, e)
	}
}

// B2 keeps a drone's shot timer from running far below zero.
func (e *Ent) B2() { e.T = math.Max(e.T, -0.1) }

// ram hurts ships that touch an enemy; it reports a hit.
func (w *World) ram(e *Ent, dmg float64) bool {
	for i, s := range w.Ships {
		if !s.Alive || s.P.Dist(e.P) > shipR+e.R {
			continue
		}
		n := s.P.Sub(e.P).Norm()
		s.Vel = s.Vel.Add(n.Mul(60))
		if s.Shield {
			w.ev(EvShield, s.P, 0)
			if e.Kind == KDrone {
				w.damage(e, 1)
			}
		} else {
			w.hurt(i, dmg*w.D.Damage)
			w.ev(EvSpark, s.P, 1)
			if e.Kind == KDrone {
				w.damage(e, 9)
			}
		}
		return true
	}
	return false
}

func (w *World) stepShots() {
	k := 0
	for i := range w.Shots {
		b := w.Shots[i]
		if w.stepShot(&b) {
			w.Shots[k] = b
			k++
		}
	}
	w.Shots = w.Shots[:k]
}

func (w *World) stepShot(b *Bullet) bool {
	if b.Life -= DT; b.Life <= 0 {
		if b.Kind == BMissile {
			w.ev(EvBoom, b.P, 0)
		}
		return false
	}
	switch b.Kind {
	case BRock:
		b.Vel = b.Vel.Add(V{0, 150 * w.GravDir * DT})
	case BMissile:
		if s, _ := w.target(b.P, 600); s != nil {
			a := b.Vel.Angle()
			a += clamp(wrap(s.P.Sub(b.P).Angle()-a), -1.9*DT, 1.9*DT)
			b.Vel = polar(a, math.Min(b.Vel.Len()+110*DT, 175*w.D.BulletSpeed))
		}
	}
	for _, e := range w.Ents {
		if e.Kind == KHole {
			d := e.P.Sub(b.P)
			if r := d.Len(); r < 260 {
				b.Vel = b.Vel.Add(d.Mul(math.Min(420, 3e6/(r*r+1)) * DT / math.Max(r, 1)))
				if r < e.R {
					return false
				}
			}
		}
	}
	b.P = b.P.Add(b.Vel.Mul(DT))
	if w.Cave.Solid(b.P) {
		if b.Kind == BMissile {
			w.ev(EvBoom, b.P, 0)
		} else {
			w.ev(EvSpark, b.P, 0)
		}
		return false
	}
	if b.P.Y < -50 || b.P.X < -50 || b.P.X > float64(w.L.W)*Cell+50 {
		return false
	}
	if b.Owner >= 0 {
		for _, e := range w.Ents {
			if e.Dead {
				continue
			}
			if isDoor(e) {
				if _, _, ok := rectHit(e, b.P, 3); ok && e.A < 0.95 {
					w.ev(EvPling, b.P, 0)
					return false
				}
				continue
			}
			switch e.Kind {
			case KTurret, KSilo, KDrone, KMine, KReactor, KSwitch, KFuel, KIcicle, KMagnet:
				if b.P.Dist(e.P) < e.R+4 {
					w.damage(e, b.Dmg)
					return false
				}
			case KBoss:
				if e.State != bossDead && b.P.Dist(e.P) < e.R {
					w.ev(EvPling, b.P, 1)
					return false
				}
			case KBoulder:
				if b.P.Dist(e.P) < e.R {
					w.ev(EvPling, b.P, 0)
					return false
				}
			}
		}
		if b.Kind == BPlayer {
			for i := range w.Shots { // missiles can be shot down
				m := &w.Shots[i]
				if m.Kind == BMissile && m.Life > 0.1 && m.P.Dist(b.P) < 14 {
					m.Life = 0.01
					w.Score += 50
					return false
				}
			}
		}
		return true
	}
	for i, s := range w.Ships {
		if !s.Alive {
			continue
		}
		r := shipR
		if s.Shield {
			r = 24
		}
		if s.P.Dist(b.P) < r {
			if s.Shield {
				s.Fuel = math.Max(0, s.Fuel-0.6)
				w.ev(EvShield, b.P, 0)
			} else if s.Invuln <= 0 {
				w.hurt(i, b.Dmg)
				w.ev(EvSpark, b.P, 1)
				if b.Kind == BMissile {
					w.ev(EvBoom, b.P, 0)
				}
				if b.Kind == BWeb {
					s.Vel = s.Vel.Mul(0.4)
				}
				s.Vel = s.Vel.Add(b.Vel.Mul(0.12))
			}
			return false
		}
	}
	for _, e := range w.Ents { // the load blocks shots
		if isLoad(e.Kind) && e.State != 0 && b.P.Dist(e.P) < e.R {
			w.ev(EvPling, b.P, 0)
			return false
		}
	}
	return true
}
