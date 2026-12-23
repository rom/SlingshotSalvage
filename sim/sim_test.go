package sim

import (
	"encoding/json"
	"math"
	"strings"
	"testing"
)

// Online co-op depends on this: the same inputs give the same world.
func TestDeterministic(t *testing.T) {
	for _, id := range []int{4, 13, 19, 38, 40} {
		mk := func() (*World, *Bot, *Bot) {
			w := NewWorld(Builtin(id), Options{Difficulty: 3, Players: 2, Seed: 42})
			return w, NewBot(w, 0), NewBot(w, 1)
		}
		a, a0, a1 := mk()
		b, _, _ := mk()
		for i := 0; i < 3000; i++ {
			in := []Input{a0.Step(), a1.Step()}
			a.Step(in)
			b.Step(in)
			if i%100 == 0 && a.Hash() != b.Hash() {
				t.Fatalf("level %d diverged at tick %d", id, i)
			}
		}
	}
}

func TestBuiltinLevels(t *testing.T) {
	names := map[string]bool{}
	for id := 1; id <= NumLevels; id++ {
		l := Builtin(id)
		if names[l.Name] {
			t.Errorf("name %q used twice", l.Name)
		}
		names[l.Name] = true
		if (id%5 == 0) != l.Has("boss") {
			t.Errorf("level %d: boss in the wrong place", id)
		}
		b, _ := json.Marshal(l)
		if _, err := ParseLevel(b); err != nil {
			t.Errorf("level %d does not survive the editor format: %v", id, err)
		}
		if !l.Has("boss") && !l.Has("turret") {
			t.Errorf("level %d has no turrets", id)
		}
	}
}

func TestParseLevelRejects(t *testing.T) {
	good := Builtin(1)
	mut := func(f func(l *Level)) []byte {
		b, _ := json.Marshal(good)
		var l Level
		_ = json.Unmarshal(b, &l)
		f(&l)
		b, _ = json.Marshal(l)
		return b
	}
	for name, b := range map[string][]byte{
		"junk":        []byte("{"),
		"huge":        []byte(strings.Repeat(" ", MaxJSON+1)),
		"moon":        mut(func(l *Level) { l.Moon = 9 }),
		"rows":        mut(func(l *Level) { l.Rows = l.Rows[1:] }),
		"cells":       mut(func(l *Level) { l.Rows[3] = strings.Repeat("x", l.W) }),
		"item":        mut(func(l *Level) { l.Items[0].T = "evil" }),
		"outside":     mut(func(l *Level) { l.Items[0].X = 1e9 }),
		"no core":     mut(func(l *Level) { l.Items = l.Items[:1] }),
		"walled off":  mut(func(l *Level) { l.Rows[14] = strings.Repeat("#", l.W) }),
		"name":        mut(func(l *Level) { l.Name = "a\nb" }),
		"two cores":   mut(func(l *Level) { l.Items = append(l.Items, l.Items[1]) }),
		"lonely boss": mut(func(l *Level) { l.Items[1].T = "boss" }),
	} {
		if _, err := ParseLevel(b); err == nil {
			t.Errorf("%s: accepted", name)
		}
	}
}

func FuzzParseLevel(f *testing.F) {
	b, _ := json.Marshal(Builtin(3))
	f.Add(b)
	f.Fuzz(func(t *testing.T, b []byte) {
		l, err := ParseLevel(b)
		if err != nil {
			return
		}
		w := NewWorld(l, Options{Players: 2})
		for i := 0; i < 30; i++ {
			w.Step([]Input{{Bits: Thrust | Fire}, {Bits: Shield | Hook}})
		}
	})
}

func quiet() *World {
	l := *Builtin(1)
	l.Items = append([]Item{}, l.Items[:2]...) // spawn and core only
	return NewWorld(&l, Options{Difficulty: 2})
}

func TestGravityAndThrust(t *testing.T) {
	w := quiet()
	for i := 0; i < 60; i++ {
		w.Step([]Input{{}})
	}
	if v := w.Ships[0].Vel.Y; v < 20 || v > 30 {
		t.Errorf("fell at %.1f after one second", v)
	}
	for i := 0; i < 30; i++ {
		w.Step([]Input{{Bits: Thrust}})
	}
	if v := w.Ships[0].Vel.Y; v > -80 {
		t.Errorf("thrust gave %.1f", v)
	}
}

func TestCableHoldsAndCuts(t *testing.T) {
	w := quiet()
	s, c := w.Ships[0], w.Core()
	s.P = c.P.Add(V{0, -80})
	w.Step([]Input{{Bits: Hook}})
	if s.Cable != c.ID {
		t.Fatal("not hooked")
	}
	for i := 0; i < 240; i++ {
		w.Step([]Input{{Bits: Thrust | Hook}})
		if d := s.P.Dist(c.P); d > s.Len+6 {
			t.Fatalf("cable stretched to %.1f of %.1f", d, s.Len)
		}
	}
	if c.P.Y > c.Home.Y-60 {
		t.Error("the core was not lifted")
	}
	w.Step([]Input{{}})
	w.Step([]Input{{Bits: Hook}})
	if s.Cable != 0 {
		t.Error("cable not cut")
	}
}

func TestReactorCountdown(t *testing.T) {
	w := quiet()
	r := w.add(&Ent{Kind: KReactor, P: V{400, 700}, HP: 1, HPMax: 1})
	w.damage(r, 5)
	if w.Fuse < 0 {
		t.Fatal("no countdown")
	}
	lives := w.Lives
	for i, n := 0, int((w.Fuse+4)*60); i < n; i++ {
		w.Step([]Input{{}})
	}
	if w.Lives >= lives || w.State != Playing || w.Fuse >= 0 {
		t.Errorf("after the explosion: lives %d->%d, state %d, fuse %.1f", lives, w.Lives, w.State, w.Fuse)
	}
}

// Guns must not hurt bosses; the load must.
func TestBossesNeedTheLoad(t *testing.T) {
	for m := 1; m <= 8; m++ {
		w := NewWorld(Builtin(m*5), Options{Difficulty: 2})
		var b, ball *Ent
		for _, e := range w.Ents {
			if e.Kind == KBoss {
				b = e
			} else if e.Kind == KBoulder {
				ball = e
			}
		}
		for i := 0; i < 900 && b.State != bossDead; i++ {
			w.Ships[0].Invuln = 1
			w.Shots = append(w.Shots, Bullet{P: b.P, Kind: BPlayer, Life: 1, Dmg: 50})
			w.Step([]Input{{}})
		}
		if b.HP != b.HPMax {
			t.Fatalf("boss %d: guns did damage", m)
		}
		for i := 0; i < 6000 && !b.Dead; i++ {
			w.Ships[0].Invuln = 1
			if b.State == bossOpen {
				d := polar(-1.2, 1)
				if m == 8 {
					d = polar(b.Ang, 1)
				}
				ball.State = 1
				ball.P = b.P.Add(d.Mul(b.R + 14))
				ball.Vel = d.Mul(-330)
			}
			w.Step([]Input{{}})
		}
		if !b.Dead {
			t.Errorf("boss %d survived with %.0f pieces", m, b.HP)
		} else if w.Core() == nil {
			t.Errorf("boss %d dropped no core", m)
		}
	}
}

func TestSnapshotLayout(t *testing.T) {
	w := NewWorld(Builtin(9), Options{Players: 2})
	w.Step(nil)
	b := w.Snapshot(nil, w.Ev)
	n := SnapHeader + 2*SnapShip + len(w.Ents)*SnapEnt + len(w.Shots)*SnapShot + len(w.Ev)*SnapEv
	if len(b) != 4*n {
		t.Fatalf("snapshot has %d bytes, want %d", len(b), 4*n)
	}
	for _, s := range w.Ships {
		if math.IsNaN(s.P.X) {
			t.Fatal("NaN")
		}
	}
}

// The editor previews caves that are not playable yet.
func TestDraft(t *testing.T) {
	l := Builtin(3)
	l2 := *l
	l2.Items = nil
	b, _ := json.Marshal(&l2)
	if _, err := ParseLevel(b); err == nil {
		t.Fatal("a cave without a core must not be playable")
	}
	d, err := ParseDraft(b)
	if err != nil {
		t.Fatal(err)
	}
	w := NewWorld(d, Options{Difficulty: 2})
	w.Snapshot(nil, nil)
}
