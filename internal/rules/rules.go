// Package rules holds what the server needs to know about the game to check
// its configuration and incoming scores. The difficulties come straight from
// the simulation. The game itself runs in the browser, so these bounds are a
// sanity filter, not anti-cheat.
package rules

import (
	"slices"

	"github.com/rom/slingshotsalvage/sim"
)

// MaxLevel is the number of levels.
const MaxLevel = sim.NumLevels

// MaxStars is the most stars a run can collect: three per level.
const MaxStars = 3 * MaxLevel

// MaxDurationSec bounds the playing time reported with a score (one day).
const MaxDurationSec = 86400

// PointsPerLevel is the most points one level can yield on normal.
const PointsPerLevel = 60000

// Difficulty is one of the six difficulty settings.
type Difficulty struct {
	ID    string
	Score float64 // score multiplier
}

// DifficultyIDs lists the ids, easiest first.
func DifficultyIDs() []string {
	var out []string
	for _, d := range sim.Diffs {
		out = append(out, d.ID)
	}
	return out
}

// FindDifficulty looks a difficulty up by id.
func FindDifficulty(id string) (Difficulty, bool) {
	for _, d := range sim.Diffs {
		if d.ID == id {
			return Difficulty{d.ID, d.Score}, true
		}
	}
	return Difficulty{}, false
}

// MaxScore is the highest score accepted after reaching level (1-based). It
// returns 0 for levels outside 1..MaxLevel.
func (d Difficulty) MaxScore(level int) int64 {
	if level < 1 || level > MaxLevel {
		return 0
	}
	return int64(float64(level) * PointsPerLevel * d.Score)
}

// Pilots are the playable characters.
var Pilots = []string{"juno", "bo", "mira", "rivet"}

// ValidPilot reports whether p is a known pilot.
func ValidPilot(p string) bool { return slices.Contains(Pilots, p) }

// Themes are the graphics themes of the client.
var Themes = []string{"modern", "vector", "beeb", "amber", "neon", "high-contrast"}

// ValidTheme reports whether t is a known theme.
func ValidTheme(t string) bool { return slices.Contains(Themes, t) }
