package sim

// Diff is a difficulty level.
type Diff struct {
	ID          string
	Lives       int
	TurretHP    float64
	FireRate    float64 // shots, relative
	BulletSpeed float64
	BulletDmg   float64
	Damage      float64 // collision and blast damage
	Fuel        float64 // consumption
	Gravity     float64
	Hazard      float64 // wind, magnets, black holes
	Fuse        float64 // reactor countdown length
	Score       float64
	Assist      float64 // 0..1 flight stabiliser
	BossHP      int     // extra hits a boss takes
	DoorHP      float64 // hits a blast door takes
}

// Diffs are the six difficulties, easiest first.
var Diffs = []Diff{
	{"super-easy", 9, 1, 0.35, 0.65, 7, 0.3, 0.45, 0.7, 0.55, 1.8, 0.5, 1, -1, 1},
	{"easy", 7, 1, 0.6, 0.8, 11, 0.55, 0.65, 0.85, 0.75, 1.4, 0.75, 0.5, 0, 1},
	{"normal", 5, 2, 1, 1, 17, 1, 0.9, 1, 1, 1.15, 1, 0.15, 0, 2},
	{"hard", 4, 2, 1.35, 1.12, 22, 1.25, 1.05, 1.08, 1.12, 1, 1.5, 0, 1, 2},
	{"super-hard", 3, 3, 1.7, 1.25, 28, 1.5, 1.2, 1.16, 1.25, 0.9, 2.2, 0, 1, 3},
	{"insane", 2, 3, 2.2, 1.4, 38, 2, 1.35, 1.25, 1.4, 0.8, 3, 0, 2, 3},
}
