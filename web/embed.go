// Package web embeds the browser client. The game core (wasm/) is built by
// "make wasm" before the server; see the Makefile.
package web

import "embed"

// FS holds the client files.
//
//go:embed index.html manifest.webmanifest favicon.svg css js fonts wasm
var FS embed.FS
