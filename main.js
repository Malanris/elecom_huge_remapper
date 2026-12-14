#!/usr/bin/gjs -m
import Gio from 'gi://Gio';
import System from 'system';

const path = Gio.File.new_for_uri(import.meta.url).get_parent()
    .resolve_relative_path('../lib/elecom-huge/app.gresource').get_path();
Gio.resources_register(Gio.Resource.load(path));
const base = 'resource:///io/local/ElecomHuge/';
const {launch} = await import(base + 'ui.js');
if (ARGV.includes('--check')) {
    const {connected} = await import(base + 'backend.js');
    print(connected() ? 'HUGE подключён' : 'HUGE не обнаружен');
} else {
    System.exit(launch());
}
