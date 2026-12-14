import Gtk from 'gi://Gtk?version=4.0';
import Gdk from 'gi://Gdk?version=4.0';
import {buttons, actions, profiles, defaults} from './model.js';
import {connected, load, save, applyMotion, applyButtons} from './backend.js';

function row(...children) {
    const box = new Gtk.Box({spacing: 10});
    children.forEach(child => box.append(child));
    return box;
}

function label(text) {
    return new Gtk.Label({label: text, xalign: 0});
}

function button(text, callback) {
    const widget = new Gtk.Button({label: text});
    widget.connect('clicked', callback);
    return widget;
}

function diagram(select) {
    const canvas = new Gtk.Fixed({valign: Gtk.Align.CENTER, halign: Gtk.Align.CENTER});
    const picture = Gtk.Picture.new_for_resource('/io/local/ElecomHuge/huge.svg');
    picture.set_size_request(320, 354);
    canvas.put(picture, 0, 0);
    const style = new Gtk.CssProvider();
    style.load_from_string(`
        button.callout {
            font-size: 11px; font-weight: 600; min-height: 22px; min-width: 32px;
            padding: 0 5px; border-radius: 12px; box-shadow: none;
            background: #394356; color: white; border: 1px solid #8798ae;
        }
        button.callout:hover, button.callout:focus { background: #a01a35; }
    `);
    Gtk.StyleContext.add_provider_for_display(Gdk.Display.get_default(), style,
        Gtk.STYLE_PROVIDER_PRIORITY_APPLICATION);
    const positions = [[277, 2, 146], [278, 2, 178], [279, 207, 14], [273, 9, 14],
        [274, 9, 251], [275, 77, 310], [276, 1, 214]];
    for (const [code, x, y] of positions) {
        const marker = button(buttons.get(code), () => select(code));
        marker.add_css_class("callout");
        canvas.put(marker, x, y);
    }
    return canvas;
}

function windowFor(app) {
    const win = new Gtk.ApplicationWindow({application: app, title: 'ELECOM HUGE'});
    const body = new Gtk.Box({orientation: Gtk.Orientation.VERTICAL, spacing: 16,
        margin_start: 24, margin_end: 24, margin_top: 20, margin_bottom: 20});
    const scroll = new Gtk.ScrolledWindow({child: body, propagate_natural_height: true,
        propagate_natural_width: true, max_content_height: 700});
    win.set_child(scroll);
    const title = label('ELECOM  /  HUGE');
    title.add_css_class('title-1');
    title.hexpand = true;
    const selector = Gtk.DropDown.new_from_strings(profiles);
    body.append(row(title, label('Профиль'), selector));
    const status = label('');
    status.wrap = true;
    status.max_width_chars = 72;
    status.selectable = true;
    function attempt(callback) {
        try {
            status.label = callback();
        } catch (error) {
            status.label = 'Ошибка · ' + error.message;
        }
    }
    const fields = new Map();
    const grid = new Gtk.Grid({row_spacing: 8, column_spacing: 14, valign: Gtk.Align.CENTER});
    const custom = 'Своё сочетание…';
    const options = [...actions.values(), custom];
    const keys = [...actions.keys()];
    let index = 0;
    for (const [code, name] of buttons) {
        const select = Gtk.DropDown.new_from_strings(options);
        select.hexpand = true;
        const entry = new Gtk.Entry({visible: false, placeholder_text: 'Control_L+Shift_L+t'});
        select.connect('notify::selected', () => entry.visible = select.selected === keys.length);
        fields.set(code, {select, entry});
        grid.attach(label(name), 0, index, 1, 1);
        grid.attach(select, 1, index++, 1, 1);
        grid.attach(entry, 1, index++, 1, 1);
    }
    body.append(row(diagram(code => fields.get(code).select.activate()), grid));
    body.append(new Gtk.Separator());
    const speed = Gtk.Scale.new_with_range(Gtk.Orientation.HORIZONTAL, -1, 1, 0.05);
    speed.hexpand = true;
    speed.draw_value = true;
    speed.digits = 2;
    const accel = Gtk.DropDown.new_from_strings(['С ускорением', 'Без ускорения']);
    body.append(row(label('Скорость'), speed, accel));
    const wheel = Gtk.DropDown.new_from_strings(['Выключена', ...buttons.values()]);
    wheel.hexpand = true;
    body.append(row(label('Прокрутка шаром при удержании'), wheel));
    const free = new Gtk.CheckButton({label: "Свободная прокрутка X/Y · Input Remapper"});
    free.tooltip_text = "Обе оси работают до отпускания кнопки. Выбери «Применить всё».";
    body.append(free);
    wheel.connect("notify::selected", () => free.sensitive = wheel.selected !== 0);
    const codes = [0, ...buttons.keys()];
    function show(profile) {
        speed.set_value(profile.speed);
        accel.selected = Number(profile.acceleration === 'flat');
        wheel.selected = codes.indexOf(profile.scroll);
        free.sensitive = wheel.selected !== 0;
        free.active = profile.freeScroll ?? true;
        for (const [code, {select, entry}] of fields) {
            const value = profile.bindings[code] || '';
            select.selected = actions.has(value) ? keys.indexOf(value) : keys.length;
            entry.text = actions.has(value) ? '' : value;
        }
    }
    function current() {
        const bindings = {};
        for (const [code, {select, entry}] of fields) {
            const value = keys[select.selected] ?? entry.text.trim();
            if (select.selected && !value) throw Error('Укажи сочетание для ' + buttons.get(code));
            if (value) bindings[code] = value;
        }
        return {bindings, speed: speed.get_value(), acceleration: accel.selected ? 'flat' : 'adaptive',
            freeScroll: free.active, scroll: codes[wheel.selected]};
    }
    function reload() {
        attempt(() => {
            show(load(selector.selected));
            return connected() ? '●  HUGE подключён  ·  056e:011c' : 'HUGE не обнаружен · Доступно редактирование';
        });
    }
    selector.connect('notify::selected', reload);
    const apply = button('Применить всё', () => attempt(() => {
        const profile = current();
        save(selector.selected, profile);
        applyButtons(selector.selected, profile);
        try {
            applyMotion(profile);
        } catch (error) {
            throw Error("Кнопки переданы Input Remapper. Ошибка niri — " + error.message);
        }
        return "Профиль сохранён · Настройки переданы niri и Input Remapper";
    }));
    apply.add_css_class('suggested-action');
    body.append(row(button('Сбросить поля', () => show(defaults())),
        button('Сохранить', () => attempt(() => {
            save(selector.selected, current());
            return 'Профиль сохранён без применения';
        })), button('Только движение', () => attempt(() => {
            if (free.active && wheel.selected) throw Error("Для свободной прокрутки нажми «Применить всё»");
            applyMotion(current());
            return 'Настройки трекболов применены в niri';
        })), apply));
    body.append(status);
    reload();
    win.present();
}

export function launch() {
    const app = new Gtk.Application({application_id: 'io.local.ElecomHuge'});
    app.connect('activate', () => {
        if (app.active_window) app.active_window.present();
        else windowFor(app);
    });
    return app.run([]);
}
