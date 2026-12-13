import { deepStrictEqual, strictEqual } from 'node:assert';
import { DeviceHistory } from './deviceHistory';
import type { AmazonJson } from './types';

const never = (): Promise<void> => new Promise(() => {});
const record = (ts: number, summary: string, alexaResponse = ''): AmazonJson => ({
    deviceSerialNumber: 'S1',
    creationTimestamp: ts,
    description: { summary },
    alexaResponse,
});

describe('DeviceHistory', () => {
    const now = Date.now;
    let time = 100000;
    beforeEach(() => (Date.now = () => time));
    afterEach(() => (Date.now = now));

    it('sorts the entries, completes answers and ignores empty texts', async () => {
        const history = new DeviceHistory(
            () => Promise.resolve([record(1, 'one'), record(3, 'three'), record(2, ''), record(3, 'three', 'ok')]),
            never,
        );
        deepStrictEqual(await history.get('S1'), {
            entries: [
                { ts: 3, summary: 'three', answer: 'ok' },
                { ts: 1, summary: 'one', answer: '' },
            ],
            incomplete: false,
        });
        deepStrictEqual((await history.get('S2')).entries, []);
    });

    it('keeps the 50 newest entries', async () => {
        const records = Array.from({ length: 60 }, (_, i) => record(i + 1, `text ${i + 1}`));
        const { entries } = await new DeviceHistory(() => Promise.resolve(records), never).get('S1');
        strictEqual(entries.length, 50);
        strictEqual(entries[49].ts, 11);
    });

    it('shares a request and limits failed ones, too', async () => {
        let calls = 0;
        const history = new DeviceHistory(() => {
            calls++;
            return Promise.resolve(null);
        }, never);
        const results = await Promise.all([history.get('S1'), history.get('S1')]);
        deepStrictEqual(
            results.map(result => result.incomplete),
            [true, true],
        );
        time += 30000;
        strictEqual((await history.get('S1')).incomplete, true);
        strictEqual(calls, 1);
        time += 1;
        await history.get('S1');
        strictEqual(calls, 2);
    });

    it('answers without Amazon after the timeout and asks again later', async () => {
        let calls = 0;
        const history = new DeviceHistory(
            () => {
                calls++;
                return new Promise(() => {});
            },
            () => Promise.resolve(),
        );
        strictEqual((await history.get('S1')).incomplete, true);
        time += 30001;
        await history.get('S1');
        strictEqual(calls, 2);
    });
});
