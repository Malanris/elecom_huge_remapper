import GLib from 'gi://GLib';
import {load, save, applyMotion, applyButtons} from './backend.js';
import {defaults, preset, trackball} from './model.js';

function check(ok, message) {
    if (!ok) throw Error(message);
}
const root = GLib.get_user_config_dir();
check(root.startsWith('/tmp/') && GLib.file_test(root + '/input-remapper-control',
    GLib.FileTest.IS_EXECUTABLE), 'Запускай через make test');
const read = name => new TextDecoder().decode(GLib.file_get_contents(root + '/' + name)[1]);
const profile = {speed: -0.25, acceleration: 'flat', scroll: 274,
    bindings: {277: 'Control_L+c', 278: 'BTN_MIDDLE', 279: 'Super_L+o'}};
save(1, profile);
check(load(1).bindings[277] === 'Control_L+c', 'Сохранение');
check(load(0).speed === 0, 'Изоляция профилей');
for (const invalid of [() => preset({...profile, scroll: 277}),
    () => trackball({...profile, speed: 2}), () => preset({bindings: {277: 'bad!'}})]) {
    let failed = false;
    try { invalid(); } catch (error) { failed = error instanceof Error; }
    check(failed, 'Некорректный ввод');
}
applyMotion(defaults());
applyMotion(profile);
check(read('niri/config.kdl').split('include').length === 2, 'Повторное подключение');
check(read('niri/myconf/elecom-huge.kdl').includes('scroll-button 274'), 'Прокрутка');
applyButtons(1, profile);
const mappings = JSON.parse(read('input-remapper-2/presets/Getech HUGE TrackBall/Elecom HUGE - Работа.json'));
check(mappings[1].target_uinput === 'mouse' && mappings[0].input_combination[0].code === 277, 'Назначения');
const autoload = () => JSON.parse(read('input-remapper-2/config.json')).autoload;
check(autoload()['Getech HUGE TrackBall'] === 'Elecom HUGE - Работа', 'Автозагрузка');
applyButtons(0, defaults());
check(JSON.stringify(autoload()) === '{"Razer":"old"}', 'Сброс только HUGE');
const free = {...profile, scroll: 279, bindings: {}, freeScroll: true};
const axes = preset(free);
check(axes.length === 2 && axes.every(axis => axis.input_combination[0].code === 279 &&
    axis.mapping_type === 'analog' && axis.output_type === 2), 'Один триггер для двух осей');
check(axes[0].input_combination[1].code === 0 && axes[0].output_code === 6 &&
    axes[0].gain === 1, 'Горизонтальная ось');
check(axes[1].input_combination[1].code === 1 && axes[1].output_code === 8 &&
    axes[1].gain === -1, 'Вертикальная ось');
check(preset({...free, scroll: 0}).length === 0, 'Отключение прокрутки');
applyMotion(free);
check(read('niri/myconf/elecom-huge.kdl').includes('scroll-method "no-scroll"'), 'Без двойной прокрутки');
