import { deepStrictEqual } from 'node:assert';
import { parseSpeakText } from './speakText';

describe('parseSpeakText', () => {
    const cases: [value: string, volume: number | undefined, text: string][] = [
        ['Hello', undefined, 'Hello'],
        ['40;Hello', 40, 'Hello'],
        ['40;Hello;World', 40, 'Hello;World'],
        ['Hello;World', undefined, 'Hello;World'],
        ['Hello;40;World', 40, 'World'],
        ['40;Hello\nWorld', 40, 'Hello\nWorld'],
        ['Hello\nWorld', undefined, 'Hello\nWorld'],
        ['40;', undefined, '40;'],
        ['100;Hello', 100, 'Hello'],
        ['1000;Hello', undefined, '1000;Hello'],
        ['', undefined, ''],
    ];
    for (const [value, volume, text] of cases) {
        it(`splits ${JSON.stringify(value)}`, () => deepStrictEqual(parseSpeakText(value), { volume, text }));
    }
});
