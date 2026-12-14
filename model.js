export const device = 'Getech HUGE TrackBall';
export const profiles = ['Основной', 'Работа', 'Игры'];
export const buttons = new Map([
    [277, 'Fn1'], [278, 'Fn2'], [279, 'Fn3'], [275, 'Назад'],
    [276, 'Вперёд'], [274, 'Колесо'], [273, 'Правая'],
]);
export const actions = new Map([
    ['', 'Штатное действие'],
    ['Control_L+c', 'Копировать'], ['Control_L+v', 'Вставить'],
    ['Control_L+z', 'Отменить'], ['Control_L+Shift_L+z', 'Повторить'],
    ['Control_L+w', 'Закрыть вкладку'], ['Control_L+t', 'Новая вкладка'],
    ['Control_L+Tab', 'Следующая вкладка'], ['Alt_L+Tab', 'Смена окон'],
    ['Super_L+o', 'niri · Обзор'], ['Super_L+Home', 'niri · Стол выше'],
    ['Super_L+End', 'niri · Стол ниже'], ['Super_L+d', 'Запуск приложений'],
    ['BTN_MIDDLE', 'Средний клик'], ['BTN_RIGHT', 'Правый клик'],
    ['BTN_SIDE', 'Назад'], ['BTN_EXTRA', 'Вперёд'],
    ['KEY_MUTE', 'Выключить звук'], ['KEY_PLAYPAUSE', 'Пуск / пауза'],
    ['disable', 'Отключить'],
]);

export function defaults() {
    return {speed: 0, acceleration: 'adaptive', scroll: 0, bindings: {}};
}

export function preset({bindings, scroll, freeScroll}) {
    const mappings = [...buttons.keys()].filter(code => bindings[code]).map(code => {
        if (code === scroll)
            throw Error('Для прокрутки выбери кнопку со штатным действием.');
        const symbol = bindings[code];
        if (!actions.has(symbol) && !/^[a-zA-Z0-9_]+(\+[a-zA-Z0-9_]+)*$/.test(symbol))
            throw Error('Формат сочетания — Control_L+Shift_L+t');
        return {
            input_combination: [{type: 1, code}],
            target_uinput: symbol.startsWith('BTN_') ? 'mouse' : 'keyboard',
            output_symbol: symbol,
            mapping_type: 'key_macro',
        };
    });
    if (!freeScroll || !scroll) return mappings;
    if (!buttons.has(scroll)) throw Error("Неизвестная кнопка прокрутки");
    // REL_X → REL_HWHEEL, REL_Y → REL_WHEEL. Вниз по экрану соответствует отрицательному шагу колеса.
    for (const [axis, wheel, gain] of [[0, 6, 1], [1, 8, -1]]) {
        mappings.push({
            input_combination: [{type: 1, code: scroll}, {type: 2, code: axis}],
            target_uinput: "mouse", mapping_type: "analog",
            output_type: 2, output_code: wheel, gain, deadzone: 0,
        });
    }
    return mappings;
}


export function trackball({speed, acceleration, scroll, freeScroll}) {
    if (!Number.isFinite(speed) || Math.abs(speed) > 1 ||
        !['flat', 'adaptive'].includes(acceleration) || (scroll !== 0 && !buttons.has(scroll)))
        throw Error('Недопустимые параметры трекбола');
    const method = scroll && !freeScroll ? `"on-button-down"
        scroll-button ${scroll}` : '"no-scroll"';
    return `// Elecom HUGE Remapper
input {
    trackball {
        accel-speed ${speed.toFixed(2)}
        accel-profile "${acceleration}"
        scroll-method ${method}
    }
}
`;
}
