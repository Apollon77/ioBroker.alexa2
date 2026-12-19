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

    for (const [name, controls] of controlGroups) {
        it(`marks every entry in ${name} as write-only (read: false, write !== false)`, () => {
            const entries = Object.entries(controls);
            ok(entries.length > 0);
            for (const [key, def] of entries) {
                strictEqual(def.common.read, false, `${name}.${key}.common.read`);
                notStrictEqual(def.common.write, false, `${name}.${key}.common.write`);
            }
        });
    }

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
