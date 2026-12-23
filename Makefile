# Slingshot Salvage build helpers
VERSION ?= $(shell git describe --tags --always --dirty 2>/dev/null || echo dev)
GOFLAGS ?= -trimpath
LDFLAGS := -s -w -X main.version=$(VERSION)
BIN := bin/slingshot
PORT ?= 8080

.PHONY: all build wasm test test-js smoke vet fmt check-js run dev clean install selinux release

all: wasm vet test check-js test-js build

# the simulation for the browser, plus Go's loader script for it
wasm: web/wasm/game.wasm
web/wasm/game.wasm: $(wildcard sim/*.go) $(wildcard sim/levels/*) $(wildcard cmd/client/*.go) go.mod
	mkdir -p web/wasm
	GOOS=js GOARCH=wasm go build $(GOFLAGS) -ldflags '-s -w' -o $@ ./cmd/client
	cp "$$(go env GOROOT)/lib/wasm/wasm_exec.js" web/wasm/wasm_exec.js
	@chmod 644 web/wasm/*

# static binary: the built-in sandbox needs CGO_ENABLED=0
build: wasm
	CGO_ENABLED=0 go build $(GOFLAGS) -ldflags '$(LDFLAGS)' -o $(BIN) ./cmd/slingshot

test: wasm
	go test ./...

# go vet plus a gofmt check (make fmt fixes the formatting)
vet: wasm
	go vet ./...
	@out=$$(gofmt -s -l cmd internal sim web); if [ -n "$$out" ]; then echo "gofmt needed:"; echo "$$out"; exit 1; fi

fmt:
	gofmt -s -w cmd internal sim web

# syntax check of the web client (skipped when node is not installed)
check-js:
	@if command -v node >/dev/null 2>&1; then \
	  find web/js -name '*.js' | sort | while read -r f; do \
	    node --input-type=module --check < "$$f" || { echo "$$f"; exit 1; }; \
	  done && echo "check-js: ok"; \
	else echo "check-js: node not found, skipped"; fi

# client tests: both translations complete
test-js:
	@if command -v node >/dev/null 2>&1; then node --test tests/i18n.test.mjs; \
	else echo "test-js: node not found, skipped"; fi

# the autopilot flies all 40 levels in a real browser (needs Playwright)
smoke: build
	@d=$$(mktemp -d); ./$(BIN) -listen 127.0.0.1 -port 8399 -data-dir $$d -log-level warn & pid=$$!; sleep 1; \
	NODE_PATH=$$(npm root -g) node tests/smoke.mjs http://127.0.0.1:8399/; rc=$$?; kill $$pid; exit $$rc

# run with the embedded client (make run PORT=9000)
run: build
	./$(BIN) -listen 127.0.0.1 -port $(PORT) -data-dir data

# serve web/ straight from disk so client edits need only a reload
dev: build
	./$(BIN) -listen 127.0.0.1 -port $(PORT) -data-dir data -static-dir web

install: build
	sudo ./scripts/install.sh

selinux:
	cd deploy/selinux && ./build.sh

# static binaries for the usual Linux targets
release: wasm
	mkdir -p dist
	for arch in amd64 arm64; do \
	  CGO_ENABLED=0 GOOS=linux GOARCH=$$arch go build $(GOFLAGS) -ldflags '$(LDFLAGS)' -o dist/slingshot-linux-$$arch ./cmd/slingshot || exit 1; \
	done
	cd dist && sha256sum slingshot-linux-* > SHA256SUMS

clean:
	rm -rf bin dist
