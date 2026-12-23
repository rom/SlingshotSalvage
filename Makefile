# Slingshot Salvage build helpers
VERSION ?= $(shell git describe --tags --always --dirty 2>/dev/null || echo dev)
GOFLAGS ?= -trimpath
LDFLAGS := -s -w -X main.version=$(VERSION)
BIN := bin/slingshot
PORT ?= 8080

.PHONY: all build test test-js vet fmt check-js run dev clean install selinux release

all: vet test check-js test-js build

# static binary: the built-in sandbox needs CGO_ENABLED=0
build:
	CGO_ENABLED=0 go build $(GOFLAGS) -ldflags '$(LDFLAGS)' -o $(BIN) ./cmd/slingshot

test:
	go test ./...

# go vet plus a gofmt check (make fmt fixes the formatting)
vet:
	go vet ./...
	@out=$$(gofmt -s -l cmd internal web); if [ -n "$$out" ]; then echo "gofmt needed:"; echo "$$out"; exit 1; fi

fmt:
	gofmt -s -w cmd internal web

# syntax check of the web client (skipped when node is not installed)
check-js:
	@if command -v node >/dev/null 2>&1; then \
	  find web/js tests -name '*.js' -o -name '*.mjs' | sort | while read -r f; do \
	    node --check "$$f" || exit 1; \
	  done && echo "check-js: ok"; \
	else echo "check-js: node not found, skipped"; fi

# headless client tests: translations, and the demo autopilot must win all 40 levels
test-js:
	@if command -v node >/dev/null 2>&1; then node tests/game.test.mjs; \
	else echo "test-js: node not found, skipped"; fi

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
release:
	mkdir -p dist
	for arch in amd64 arm64; do \
	  CGO_ENABLED=0 GOOS=linux GOARCH=$$arch go build $(GOFLAGS) -ldflags '$(LDFLAGS)' -o dist/slingshot-linux-$$arch ./cmd/slingshot || exit 1; \
	done
	cd dist && sha256sum slingshot-linux-* > SHA256SUMS

clean:
	rm -rf bin dist
