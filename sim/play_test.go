package sim

import (
	"fmt"
	"os"
	"strings"
	"testing"
)

func play(l *Level, diff, stam int, secs float64, seed uint64) *World {
	w := NewWorld(l, Options{Difficulty: diff, Players: 1, Stamina: float64(stam), Strength: float64(stam), Lives: 9, Seed: seed})
	b := NewBot(w, 0)
	for i := 0; i < int(secs*60) && w.State != Won && w.State != Lost; i++ {
		w.Step([]Input{b.Step()})
	}
	return w
}

// The autopilot must be able to win every level of the campaign, bosses included.
func TestLevelsCanBeWon(t *testing.T) {
	for id := 1; id <= NumLevels; id++ {
		if o := os.Getenv("ONLY"); o != "" && !strings.Contains(","+o+",", fmt.Sprintf(",%d,", id)) {
			continue
		}
		t.Run(fmt.Sprint(id), func(t *testing.T) {
			t.Parallel()
			var w *World
			for seed := uint64(1); seed <= 3; seed++ {
				w = play(Builtin(id), 1, id, 900, seed)
				if os.Getenv("BOTLOG") != "" {
					t.Logf("%d %s seed %d: state %d time %.0f par %.0f deaths %d fuel %.0f towed %v ship %v cable %d hull %.0f", id, w.L.Name, seed, w.State, w.Time, w.L.Time, w.Stats.Deaths, w.Ships[0].Fuel, w.Towed, w.Ships[0].P.Mul(1/Cell), w.Ships[0].Cable, w.Ships[0].Hull)
				}
				if w.State == Won {
					return
				}
			}
			t.Errorf("level %d %q not won: ship at %v, deaths %d", id, w.L.Name, w.Ships[0].P.Mul(1/Cell), w.Stats.Deaths)
		})
	}
}
