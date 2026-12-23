package sim

import (
	"encoding/binary"
	"math"
)

// The snapshot is the only thing the renderer sees: little-endian float32s
// in the order below. web/js/engine.js reads the same layout.
const (
	SnapHeader = 24
	SnapShip   = 20
	SnapEnt    = 16
	SnapShot   = 5
	SnapEv     = 4
)

// Snapshot appends the state to buf[:0].
func (w *World) Snapshot(buf []byte, evs []Ev) []byte {
	buf = buf[:0]
	f := func(xs ...float64) {
		for _, x := range xs {
			buf = binary.LittleEndian.AppendUint32(buf, math.Float32bits(float32(x)))
		}
	}
	b := b2f
	core := w.Core()
	coreHP, coreID := -1.0, 0
	if core != nil {
		coreHP, coreID = core.HP, core.ID
	}
	hook := 0
	if len(w.Ships) > 0 && w.Ships[0].Alive && w.Ships[0].Cable == 0 {
		if e := w.Hookable(w.Ships[0]); e != nil {
			hook = e.ID
		}
	}
	f(float64(w.Tick), float64(w.State), w.StateT, w.Time, float64(w.Score), float64(w.Lives),
		w.Fuse, w.Grav.X, w.Grav.Y, w.FlipT, w.WaterY, w.Shake,
		float64(len(w.Ships)), float64(len(w.Ents)), float64(len(w.Shots)), float64(len(evs)),
		coreHP, float64(coreID), float64(hook), b(w.Towed),
		float64(w.Stats.Miners), float64(w.Stats.MinersMax), float64(w.Stats.Gems), float64(w.Stats.GemsMax))
	for _, s := range w.Ships {
		f(s.P.X, s.P.Y, s.Ang, s.Vel.X, s.Vel.Y, s.Hull, s.HullMax, s.Fuel, s.FuelMax,
			b(s.Thrust), b(s.Shield), b(s.Alive), float64(s.Cable), s.Len, s.Invuln, s.Respawn, s.Spin, s.Tension, b(s.InWater), 0)
	}
	for _, e := range w.Ents {
		f(float64(e.Kind), float64(e.ID), e.P.X, e.P.Y, e.Ang, e.Vel.X, e.Vel.Y, e.N.X, e.N.Y,
			e.HP, e.HPMax, float64(e.State), e.T, e.A, e.B, e.R)
	}
	for _, s := range w.Shots {
		f(s.P.X, s.P.Y, s.Vel.X, s.Vel.Y, float64(s.Kind))
	}
	for _, e := range evs {
		f(float64(e.Kind), e.P.X, e.P.Y, e.A)
	}
	return buf
}
