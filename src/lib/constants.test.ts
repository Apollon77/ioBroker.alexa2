import { notStrictEqual, ok, strictEqual } from 'node:assert';
import {
    ALL_DEVICES_COMMANDS,
    COMMANDS,
    FIRE_TV_COMMANDS,
    LIST_ITEMS_OBJECTS,
    MUSIC_CONTROLS,
    PLAYER_CONTROLS,
} from './constants';
import type { ControlDefinition } from './types';

describe('constants', () => {
    const controlGroups: [name: string, controls: Record<string, ControlDefinition>][] = [
        ['PLAYER_CONTROLS', PLAYER_CONTROLS],
        ['MUSIC_CONTROLS', MUSIC_CONTROLS],
        ['COMMANDS', COMMANDS],
        ['FIRE_TV_COMMANDS', FIRE_TV_COMMANDS],
        ['ALL_DEVICES_COMMANDS', ALL_DEVICES_COMMANDS],
    ];

    // shuffle and repeat show the current mode, everything else is write-only
    const showsMode = (def: ControlDefinition): boolean => !!def.common.role?.startsWith('media.mode.');

    for (const [name, controls] of controlGroups) {
        it(`marks the triggers in ${name} as write-only and its modes as readable`, () => {
            const entries = Object.entries(controls);
            ok(entries.length > 0);
            for (const [key, def] of entries) {
                strictEqual(def.common.read, showsMode(def), `${name}.${key}.common.read`);
                notStrictEqual(def.common.write, false, `${name}.${key}.common.write`);
            }
        });
    }

    it('keeps shuffle and repeat readable', () => {
        strictEqual(MUSIC_CONTROLS.controlShuffle.common.read, true);
        strictEqual(MUSIC_CONTROLS.controlRepeat.common.read, true);
    });

    describe('LIST_ITEMS_OBJECTS', () => {
        it('marks #delete as write-only (read: false, write !== false)', () => {
            strictEqual(LIST_ITEMS_OBJECTS['#delete'].read, false);
            notStrictEqual(LIST_ITEMS_OBJECTS['#delete'].write, false);
        });

        for (const key of ['completed', 'value'] as const) {
            it(`keeps stateful writable ${key} readable (read !== false, write: true)`, () => {
                notStrictEqual(LIST_ITEMS_OBJECTS[key].read, false);
                strictEqual(LIST_ITEMS_OBJECTS[key].write, true);
            });
        }
    });
});
