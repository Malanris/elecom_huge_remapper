import GLib from 'gi://GLib';
import Gio from 'gi://Gio';
import {device, preset, trackball, profiles, defaults} from './model.js';

const root = GLib.get_user_config_dir();
const app = root + '/elecom-huge';
const remapper = root + '/input-remapper-2';
const niri = root + '/niri';
const config = niri + '/config.kdl';
const fragment = niri + '/myconf/elecom-huge.kdl';
const include = 'include "myconf/elecom-huge.kdl"';
const exists = path => GLib.file_test(path, GLib.FileTest.EXISTS);
const read = path => new TextDecoder().decode(GLib.file_get_contents(path)[1]);
const json = data => JSON.stringify(data, null, 4) + '\n';
const pathFor = index => app + '/' + index + '.json';

function write(path, data) {
    GLib.mkdir_with_parents(GLib.path_get_dirname(path), 0o700);
    GLib.file_set_contents(path, data);
}

export function connected() {
    return read('/proc/bus/input/devices').includes('Name="' + device + '"');
}

export function load(index) {
    return exists(pathFor(index)) ? JSON.parse(read(pathFor(index))) : defaults();
}

export function save(index, profile) {
    if (!profiles[index]) throw Error('Выбери профиль');
    preset(profile);
    trackball(profile);
    write(pathFor(index), json(profile));
}

function run(args) {
    const flags = Gio.SubprocessFlags.STDOUT_PIPE | Gio.SubprocessFlags.STDERR_PIPE;
    const process = Gio.Subprocess.new(args, flags);
    const [, out, err] = process.communicate_utf8(null, null);
    if (!process.get_successful() || /ERROR|Traceback/.test(err + out))
        throw Error((err + out).trim().slice(-450) || 'Ошибка запуска ' + args[0]);
    return out;
}

export function applyMotion(profile) {
    const original = read(config);
    const previous = exists(fragment) ? read(fragment) : null;
    if (previous !== null && !previous.startsWith('// Elecom HUGE Remapper\n'))
        throw Error('Файл elecom-huge.kdl уже занят');
    const updated = original.split('\n').some(line => line.trim() === include)
        ? original : original.trimEnd() + '\n' + include + '\n';
    const candidate = niri + '/.huge-' + GLib.uuid_string_random() + '.kdl';
    const content = trackball(profile);
    const sample = candidate + ".input.kdl";
    try {
        write(sample, content);
        write(candidate, updated.replace(/^[ \t]*include "myconf\/elecom-huge\.kdl"[ \t]*$/m,
            `include "${GLib.path_get_basename(sample)}"`));
        run(['niri', 'validate', '-c', candidate]);
        if (read(config) !== original) throw Error('Конфигурация изменилась. Повтори применение.');
        if (updated !== original) write(app + '/config.kdl.backup', original);
        write(fragment, content);
        try {
            if (updated !== original) write(config, updated);
            run(['niri', 'validate', '-c', config]);
        } catch (error) {
            if (read(config) === updated && updated !== original) write(config, original);
            if (previous === null) Gio.File.new_for_path(fragment).delete(null);
            else write(fragment, previous);
            throw error;
        }
    } finally {
        if (exists(candidate)) Gio.File.new_for_path(candidate).delete(null);
        if (exists(sample)) Gio.File.new_for_path(sample).delete(null);
    }
}

export function applyButtons(index, profile) {
    const mappings = preset(profile);
    const name = 'Elecom HUGE - ' + profiles[index];
    const settings = remapper + '/config.json';
    const data = JSON.parse(read(settings));
    data.autoload ??= {};
    if (data.autoload[device] && !profiles.some(p => 'Elecom HUGE - ' + p === data.autoload[device]))
        throw Error('У HUGE уже есть другой автопрофиль. Сначала отключи его в Input Remapper.');
    const args = ['input-remapper-control', '--config-dir', remapper, '--device', device];
    if (mappings.length) {
        write(remapper + '/presets/' + device + '/' + name + '.json', json(mappings));
        run([...args, '--command', 'start', '--preset', name]);
        data.autoload[device] = name;
    } else {
        run([...args, '--command', 'stop']);
        delete data.autoload[device];
    }
    write(settings, json(data));
}
