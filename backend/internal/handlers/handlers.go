package handlers

import (
	"encoding/json"
	"log"
	"net/http"
	"strconv"
	"time"

	"github.com/gorilla/mux"
	"github.com/gorilla/websocket"
	"github.com/lifequake/backend/internal/db"
	"github.com/lifequake/backend/internal/models"
)

const defaultUserID = "00000000-0000-0000-0000-000000000001"

// Allow WS connections from any origin (frontend is on :3000, backend on :8080)
var upgrader = websocket.Upgrader{
	ReadBufferSize:  1024,
	WriteBufferSize: 1024,
	CheckOrigin:     func(r *http.Request) bool { return true },
}

type Handler struct {
	db        *db.DB
	wsClients map[*websocket.Conn]bool
	broadcast chan models.WSMessage
}

func New(database *db.DB) *Handler {
	h := &Handler{
		db:        database,
		wsClients: make(map[*websocket.Conn]bool),
		broadcast: make(chan models.WSMessage, 100),
	}
	go h.handleBroadcasts()
	return h
}

func (h *Handler) handleBroadcasts() {
	for msg := range h.broadcast {
		data, _ := json.Marshal(msg)
		for conn := range h.wsClients {
			err := conn.WriteMessage(websocket.TextMessage, data)
			if err != nil {
				log.Printf("WS write error: %v", err)
				conn.Close()
				delete(h.wsClients, conn)
			}
		}
	}
}

func respond(w http.ResponseWriter, status int, data interface{}) {
	w.Header().Set("Content-Type", "application/json")
	w.WriteHeader(status)
	json.NewEncoder(w).Encode(data)
}

func respondErr(w http.ResponseWriter, status int, msg string) {
	respond(w, status, map[string]string{"error": msg})
}

// GET /health
func (h *Handler) Health(w http.ResponseWriter, r *http.Request) {
	respond(w, 200, map[string]string{"status": "alive", "chaos": "nominal"})
}

// GET /ws  — WebSocket upgrade
func (h *Handler) WebSocket(w http.ResponseWriter, r *http.Request) {
	conn, err := upgrader.Upgrade(w, r, nil)
	if err != nil {
		log.Printf("WS upgrade error: %v", err)
		return
	}

	h.wsClients[conn] = true
	log.Printf("WS client connected (total: %d)", len(h.wsClients))

	// Send welcome message immediately
	welcome, _ := json.Marshal(models.WSMessage{
		Type: "connected",
		Payload: map[string]interface{}{
			"message":   "LifeQuake stream connected. Monitoring your chaos.",
			"timestamp": time.Now(),
			"clients":   len(h.wsClients),
		},
	})
	conn.WriteMessage(websocket.TextMessage, welcome)

	defer func() {
		conn.Close()
		delete(h.wsClients, conn)
		log.Printf("WS client disconnected (total: %d)", len(h.wsClients))
	}()

	// Keep-alive: read loop (client sends pings or we just wait for disconnect)
	conn.SetReadLimit(512)
	conn.SetReadDeadline(time.Now().Add(60 * time.Second))
	conn.SetPongHandler(func(string) error {
		conn.SetReadDeadline(time.Now().Add(60 * time.Second))
		return nil
	})

	// Ping ticker to keep connection alive through proxies
	ticker := time.NewTicker(30 * time.Second)
	defer ticker.Stop()

	done := make(chan struct{})
	go func() {
		for {
			_, _, err := conn.ReadMessage()
			if err != nil {
				close(done)
				return
			}
		}
	}()

	for {
		select {
		case <-done:
			return
		case <-ticker.C:
			conn.SetWriteDeadline(time.Now().Add(10 * time.Second))
			if err := conn.WriteMessage(websocket.PingMessage, nil); err != nil {
				return
			}
		}
	}
}

// GET /api/autocomplete?q=...
func (h *Handler) Autocomplete(w http.ResponseWriter, r *http.Request) {
	q := r.URL.Query().Get("q")
	results, err := h.db.Autocomplete(r.Context(), defaultUserID, q)
	if err != nil {
		respondErr(w, 500, err.Error())
		return
	}
	if results == nil {
		results = []models.AutocompleteResult{}
	}
	respond(w, 200, results)
}

// POST /api/events
func (h *Handler) CreateEvent(w http.ResponseWriter, r *http.Request) {
	var req models.CreateEventRequest
	if err := json.NewDecoder(r.Body).Decode(&req); err != nil {
		respondErr(w, 400, "invalid request body")
		return
	}
	if req.EventTitle == "" {
		respondErr(w, 400, "event_title is required")
		return
	}
	if req.EventCategory == "" {
		req.EventCategory = "mundane"
	}

	event, err := h.db.CreateEvent(r.Context(), defaultUserID, req)
	if err != nil {
		log.Printf("create event error: %v", err)
		respondErr(w, 500, err.Error())
		return
	}

	// Broadcast to all WS clients
	h.broadcast <- models.WSMessage{Type: "new_event", Payload: event}

	respond(w, 201, event)
}

// GET /api/events?limit=20
func (h *Handler) GetEvents(w http.ResponseWriter, r *http.Request) {
	limit := 20
	if l := r.URL.Query().Get("limit"); l != "" {
		if n, err := strconv.Atoi(l); err == nil && n > 0 {
			limit = n
		}
	}
	events, err := h.db.GetEvents(r.Context(), defaultUserID, limit)
	if err != nil {
		respondErr(w, 500, err.Error())
		return
	}
	if events == nil {
		events = []models.LifeEvent{}
	}
	respond(w, 200, events)
}

// GET /api/events/search?q=...
func (h *Handler) SearchEvents(w http.ResponseWriter, r *http.Request) {
	q := r.URL.Query().Get("q")
	if q == "" {
		respond(w, 200, []models.LifeEvent{})
		return
	}
	events, err := h.db.SearchEvents(r.Context(), defaultUserID, q)
	if err != nil {
		respondErr(w, 500, err.Error())
		return
	}
	if events == nil {
		events = []models.LifeEvent{}
	}
	// Broadcast search activity to WS watchers
	h.broadcast <- models.WSMessage{Type: "search_activity", Payload: map[string]interface{}{
		"query":        q,
		"result_count": len(events),
		"timestamp":    time.Now(),
	}}
	respond(w, 200, events)
}

// GET /api/dashboard
func (h *Handler) GetDashboard(w http.ResponseWriter, r *http.Request) {
	stats, err := h.db.GetDashboard(r.Context(), defaultUserID)
	if err != nil {
		respondErr(w, 500, err.Error())
		return
	}
	respond(w, 200, stats)
}

// GET /api/random-events
func (h *Handler) GetRandomEvents(w http.ResponseWriter, r *http.Request) {
	suggestions, err := h.db.GetRandomEventSuggestions(r.Context(), defaultUserID)
	if err != nil {
		respondErr(w, 500, err.Error())
		return
	}
	respond(w, 200, suggestions)
}

func RegisterRoutes(r *mux.Router, h *Handler) {
	r.HandleFunc("/health", h.Health).Methods("GET", "OPTIONS")
	r.HandleFunc("/ws", h.WebSocket)
	r.HandleFunc("/api/autocomplete", h.Autocomplete).Methods("GET")
	r.HandleFunc("/api/events", h.CreateEvent).Methods("POST")
	r.HandleFunc("/api/events", h.GetEvents).Methods("GET")
	r.HandleFunc("/api/events/search", h.SearchEvents).Methods("GET")
	r.HandleFunc("/api/dashboard", h.GetDashboard).Methods("GET")
	r.HandleFunc("/api/random-events", h.GetRandomEvents).Methods("GET")
}
