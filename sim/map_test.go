package sim

import (
	"os"
	"strconv"
	"testing"
)

// TestMap prints a level as text: MAP=12 go test ./sim -run TestMap -v
func TestMap(t *testing.T) {
	id, _ := strconv.Atoi(os.Getenv("MAP"))
	if id == 0 {
		t.Skip("set MAP=<level> to print a level")
	}
	l := Builtin(id)
	g := make([][]byte, l.H)
	for y := range g {
		g[y] = []byte(l.Rows[y])
	}
	c := map[string]byte{"turret": 'T', "fuel": 'f', "core": 'O', "boulder": 'o', "gate": '|', "bulkhead": 'B', "trap": 'A',
		"switch": 's', "reactor": 'R', "spawn": '^', "magnet": 'M', "silo": 'S', "laser": 'L', "mine": '*', "drone": 'd',
		"miner": 'm', "gem": 'g', "icicle": 'i', "lamp": 'l', "hole": '@', "fan": 'F', "boss": 'X'}
	for _, it := range l.Items {
		g[int(it.Y)][int(it.X)] = c[it.T]
	}
	for y, r := range g {
		t.Logf("%2d %s", y, r)
	}
}
