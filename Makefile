PREFIX ?= $(HOME)/.local
ID = io.local.ElecomHuge
.PHONY: all install test clean
all: build/app.gresource

build/app.gresource: resources.xml backend.js model.js ui.js huge.svg
	mkdir -p build
	glib-compile-resources resources.xml --target=$@

install: all
	install -Dm644 build/app.gresource "$(PREFIX)/lib/elecom-huge/app.gresource"
	install -Dm755 main.js "$(PREFIX)/bin/elecom-huge"
	install -Dm644 huge.svg "$(PREFIX)/share/icons/hicolor/scalable/apps/$(ID).svg"
	sed 's|@PREFIX@|$(PREFIX)|g' $(ID).desktop.in > build/$(ID).desktop
	desktop-file-validate build/$(ID).desktop
	install -Dm644 build/$(ID).desktop "$(PREFIX)/share/applications/$(ID).desktop"

test: all
	bash test.sh

clean:
	rm -rf build
