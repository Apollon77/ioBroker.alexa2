import { strictEqual } from 'node:assert';
import { toVolume } from './volume';

describe('toVolume', () => {
    const cases: [value: ioBroker.StateValue | undefined, volume: number | undefined][] = [
        [0, 0],
        [50, 50],
        [100, 100],
        [100.4, 100],
        [-0.5, 0],
        [101, undefined],
        [-1, undefined],
        [NaN, undefined],
        [Infinity, undefined],
        ['50', undefined],
        [null, undefined],
        [undefined, undefined],
    ];
    for (const [value, volume] of cases) {
        it(`maps ${String(value)} to ${String(volume)}`, () => strictEqual(toVolume(value), volume));
    }
});
