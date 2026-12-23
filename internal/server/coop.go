package server

import (
	"context"
	"crypto/rand"
	"encoding/json"
	"net/http"
	"strings"
	"sync"
	"time"

	"github.com/coder/websocket"
)

// Online co-op. Both browsers run the same deterministic simulation and
// exchange only their inputs (lockstep), so the server is a plain relay for
// rooms of two: it never looks inside the messages.
//
//	GET /api/coop            open a room; first message {"t":"room","code":"ABCD"}
//	GET /api/coop?room=ABCD  join it;     both sides then get {"t":"peer"}
//
// After that every message is passed to the partner unchanged. When a side
// leaves, the other one gets {"t":"gone"} and the room closes.

const (
	coopMsgMax   = 64 << 10 // a custom level fits
	coopMsgRate  = 150      // messages per second and player
	coopRoomWait = 10 * time.Minute
	coopQueue    = 256
	codeLetters  = "ABCDEFGHJKLMNPQRSTUVWXYZ" // no I, O
)

type peer struct {
	conn *websocket.Conn
	out  chan []byte
	stop context.CancelFunc
}

type room struct {
	code  string
	peers [2]*peer
	born  time.Time
}

type rooms struct {
	mu  sync.Mutex
	max int
	m   map[string]*room
}

func newRooms(n int) *rooms { return &rooms{max: n, m: map[string]*room{}} }

func newCode() string {
	var b [4]byte
	_, _ = rand.Read(b[:])
	for i := range b {
		b[i] = codeLetters[int(b[i])%len(codeLetters)]
	}
	return string(b[:])
}

// enter opens a room (code "") or joins one. It returns nil when that is not
// possible.
func (rs *rooms) enter(code string, p *peer) *room {
	rs.mu.Lock()
	defer rs.mu.Unlock()
	if code == "" {
		if len(rs.m) >= rs.max {
			return nil
		}
		for i := 0; i < 50; i++ {
			c := newCode()
			if rs.m[c] == nil {
				r := &room{code: c, born: time.Now()}
				r.peers[0] = p
				rs.m[c] = r
				return r
			}
		}
		return nil
	}
	r := rs.m[code]
	if r == nil || r.peers[1] != nil {
		return nil
	}
	r.peers[1] = p
	return r
}

func (rs *rooms) other(r *room, p *peer) *peer {
	rs.mu.Lock()
	defer rs.mu.Unlock()
	if r.peers[0] == p {
		return r.peers[1]
	}
	return r.peers[0]
}

// leave closes the room and tells the partner.
func (rs *rooms) leave(r *room, p *peer) {
	rs.mu.Lock()
	defer rs.mu.Unlock()
	if rs.m[r.code] != r {
		return
	}
	delete(rs.m, r.code)
	for _, o := range r.peers {
		if o != nil && o != p {
			o.send([]byte(`{"t":"gone"}`))
		}
	}
}

// sweep closes rooms nobody joined.
func (rs *rooms) sweep(now time.Time) {
	rs.mu.Lock()
	defer rs.mu.Unlock()
	for c, r := range rs.m {
		if r.peers[1] == nil && now.Sub(r.born) > coopRoomWait {
			delete(rs.m, c)
			r.peers[0].stop()
		}
	}
}

// send queues a message; a peer that cannot keep up is dropped.
func (p *peer) send(b []byte) {
	select {
	case p.out <- b:
	default:
		p.stop()
	}
}

func (s *Server) handleCoop(w http.ResponseWriter, r *http.Request) {
	w.Header().Set("Cache-Control", "no-store")
	if !s.cfg.OnlineCoop {
		writeErr(w, http.StatusForbidden, "online co-op is switched off")
		return
	}
	if !s.limiter.allow(s.clientIP(r)) {
		w.Header().Set("Retry-After", "1")
		writeErr(w, http.StatusTooManyRequests, "slow down")
		return
	}
	if !sameOrigin(r) {
		writeErr(w, http.StatusForbidden, "cross-origin request refused")
		return
	}
	code := strings.ToUpper(r.URL.Query().Get("room"))
	if len(code) != 0 && len(code) != 4 {
		writeErr(w, http.StatusBadRequest, "bad room code")
		return
	}
	// sameOrigin has checked the Origin header; behind the arcade launcher
	// the Host header may differ from the one the library would compare.
	c, err := websocket.Accept(w, r, &websocket.AcceptOptions{InsecureSkipVerify: true, CompressionMode: websocket.CompressionDisabled})
	if err != nil {
		return
	}
	defer c.CloseNow()
	c.SetReadLimit(coopMsgMax)
	ctx, stop := context.WithCancel(context.Background())
	defer stop()
	p := &peer{conn: c, out: make(chan []byte, coopQueue), stop: stop}
	rm := s.rooms.enter(code, p)
	if rm == nil {
		_ = c.Write(ctx, websocket.MessageText, []byte(`{"t":"none"}`))
		_ = c.Close(websocket.StatusNormalClosure, "no such room")
		return
	}
	defer s.rooms.leave(rm, p)
	hello, _ := json.Marshal(map[string]string{"t": "room", "code": rm.code})
	p.send(hello)
	if o := s.rooms.other(rm, p); o != nil {
		p.send([]byte(`{"t":"peer","you":1}`))
		o.send([]byte(`{"t":"peer","you":0}`))
	}
	go func() {
		defer stop()
		ping := time.NewTicker(20 * time.Second)
		defer ping.Stop()
		for {
			var err error
			wctx, cancel := context.WithTimeout(ctx, 10*time.Second)
			select {
			case <-ctx.Done():
				cancel()
				return
			case b := <-p.out:
				err = c.Write(wctx, websocket.MessageText, b)
			case <-ping.C:
				err = c.Ping(wctx)
			}
			cancel()
			if err != nil {
				return
			}
		}
	}()
	tokens, last := float64(coopMsgRate), time.Now()
	for {
		_, b, err := c.Read(ctx)
		if err != nil {
			return
		}
		now := time.Now()
		tokens = min(coopMsgRate, tokens+now.Sub(last).Seconds()*coopMsgRate)
		last = now
		if tokens--; tokens < 0 {
			return // flooding
		}
		if o := s.rooms.other(rm, p); o != nil {
			o.send(b)
		}
	}
}
