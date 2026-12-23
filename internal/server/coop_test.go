package server

import (
	"context"
	"encoding/json"
	"strings"
	"testing"
	"time"

	"github.com/coder/websocket"
)

type msg struct {
	T    string `json:"t"`
	Code string `json:"code"`
	You  int    `json:"you"`
}

func dial(t *testing.T, url string) *websocket.Conn {
	t.Helper()
	ctx, cancel := context.WithTimeout(context.Background(), 5*time.Second)
	defer cancel()
	c, _, err := websocket.Dial(ctx, "ws"+strings.TrimPrefix(url, "http"), nil)
	if err != nil {
		t.Fatal(err)
	}
	t.Cleanup(func() { _ = c.CloseNow() })
	return c
}

func recv(t *testing.T, c *websocket.Conn) (msg, string) {
	t.Helper()
	ctx, cancel := context.WithTimeout(context.Background(), 5*time.Second)
	defer cancel()
	_, b, err := c.Read(ctx)
	if err != nil {
		t.Fatal(err)
	}
	var m msg
	_ = json.Unmarshal(b, &m)
	return m, string(b)
}

func TestCoopRelay(t *testing.T) {
	ts, _ := newTestServer(t, nil)
	a := dial(t, ts.URL+"/api/coop")
	room, _ := recv(t, a)
	if room.T != "room" || len(room.Code) != 4 {
		t.Fatalf("no room: %+v", room)
	}
	b := dial(t, ts.URL+"/api/coop?room="+strings.ToLower(room.Code))
	recv(t, b)
	if m, _ := recv(t, b); m.T != "peer" || m.You != 1 {
		t.Fatalf("guest got %+v", m)
	}
	if m, _ := recv(t, a); m.T != "peer" || m.You != 0 {
		t.Fatalf("host got %+v", m)
	}
	ctx := context.Background()
	_ = a.Write(ctx, websocket.MessageText, []byte(`{"t":"i","n":1}`))
	if _, s := recv(t, b); s != `{"t":"i","n":1}` {
		t.Errorf("relayed %q", s)
	}
	third := dial(t, ts.URL+"/api/coop?room="+room.Code)
	if m, _ := recv(t, third); m.T != "none" {
		t.Errorf("a third player got %+v", m)
	}
	_ = b.CloseNow()
	if m, _ := recv(t, a); m.T != "gone" {
		t.Errorf("host was not told: %+v", m)
	}
}
