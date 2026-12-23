//go:build js && wasm

// Command client is the game core for the browser. It exposes the sim
// package to JavaScript as window.SlingshotCore; drawing, sound and menus
// live in web/js.
package main

import (
	"encoding/json"
	"syscall/js"

	"github.com/rom/slingshotsalvage/sim"
)

var (
	world *sim.World
	bots  []*sim.Bot
	buf   []byte
	evs   []sim.Ev
)

type startOpts struct {
	sim.Options
	Level  int             `json:"level"`
	Custom json.RawMessage `json:"custom"`
	Bot    bool            `json:"bot"`
	Draft  bool            `json:"draft"` // editor preview: the cave need not be playable
}

func fail(err error) any { return map[string]any{"error": err.Error()} }

func toJSON(v any) any {
	b, err := json.Marshal(v)
	if err != nil {
		return "null"
	}
	return string(b)
}

func pick(o startOpts) (*sim.Level, error) {
	if len(o.Custom) > 0 && string(o.Custom) != "null" {
		if o.Draft {
			return sim.ParseDraft(o.Custom)
		}
		return sim.ParseLevel(o.Custom)
	}
	return sim.Builtin(o.Level), nil
}

// geometry is what the renderer needs to paint the cave.
func geometry(l *sim.Level, c *sim.Cave) string {
	lines := [][]int{}
	for _, o := range c.Outlines() {
		f := make([]int, 0, len(o)*2)
		for _, p := range o {
			f = append(f, int(p.X*4+0.5), int(p.Y*4+0.5))
		}
		lines = append(lines, f)
	}
	meta := *l
	meta.Rows = nil
	b, _ := json.Marshal(map[string]any{"level": meta, "lines": lines, "rows": l.Rows, "w": float64(l.W-1) * sim.Cell,
		"h": float64(l.H-1) * sim.Cell, "cell": sim.Cell, "sky": sim.Sky, "escape": sim.EscapeY})
	return string(b)
}

func main() {
	api := map[string]any{}
	reg := func(name string, f func(a []js.Value) any) {
		api[name] = js.FuncOf(func(_ js.Value, a []js.Value) (out any) {
			defer func() {
				if r := recover(); r != nil {
					js.Global().Get("console").Call("error", "core: "+name)
					out = nil
				}
			}()
			return f(a)
		})
	}
	reg("info", func(a []js.Value) any {
		type meta struct {
			ID   int     `json:"id"`
			Name string  `json:"name"`
			Moon int     `json:"moon"`
			Boss bool    `json:"boss"`
			Par  float64 `json:"par"`
		}
		var ls []meta
		for i := 1; i <= sim.NumLevels; i++ {
			l := sim.Builtin(i)
			ls = append(ls, meta{i, l.Name, l.Moon, l.Has("boss"), l.Time})
		}
		var ds []map[string]any
		for _, d := range sim.Diffs {
			ds = append(ds, map[string]any{"id": d.ID, "lives": d.Lives, "score": d.Score})
		}
		return toJSON(map[string]any{"levels": ls, "difficulties": ds, "items": sim.ItemKinds})
	})
	reg("level", func(a []js.Value) any { return toJSON(sim.Builtin(a[0].Int())) })
	reg("check", func(a []js.Value) any {
		l, err := sim.ParseLevel([]byte(a[0].String()))
		if err != nil {
			return fail(err)
		}
		return toJSON(l)
	})
	reg("start", func(a []js.Value) any {
		var o startOpts
		if err := json.Unmarshal([]byte(a[0].String()), &o); err != nil {
			return fail(err)
		}
		l, err := pick(o)
		if err != nil {
			return fail(err)
		}
		world, bots, evs = sim.NewWorld(l, o.Options), nil, nil
		if o.Bot {
			for i := range world.Ships {
				bots = append(bots, sim.NewBot(world, i))
			}
		}
		return geometry(l, world.Cave)
	})
	// step(n, bits0, aim0, bits1, aim1) runs n ticks with these inputs.
	reg("step", func(a []js.Value) any {
		if world == nil {
			return nil
		}
		in := []sim.Input{{Bits: uint8(a[1].Int()), Aim: uint8(a[2].Int())}, {Bits: uint8(a[3].Int()), Aim: uint8(a[4].Int())}}
		for n := a[0].Int(); n > 0; n-- {
			for i, b := range bots {
				in[i] = b.Step()
			}
			world.Step(in)
			if len(evs) < 400 {
				evs = append(evs, world.Ev...)
			}
		}
		return nil
	})
	// read(dst) copies the snapshot into a Uint8Array and returns its size.
	reg("read", func(a []js.Value) any {
		if world == nil {
			return 0
		}
		buf = world.Snapshot(buf, evs)
		evs = evs[:0]
		return js.CopyBytesToJS(a[0], buf)
	})
	reg("finish", func(a []js.Value) any { return toJSON(world.Finish()) })
	reg("hash", func(a []js.Value) any { return float64(world.Hash()) })
	js.Global().Set("SlingshotCore", api)
	if f := js.Global().Get("onSlingshotCore"); f.Type() == js.TypeFunction {
		f.Invoke()
	}
	select {}
}
