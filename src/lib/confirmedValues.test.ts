import { deepStrictEqual, strictEqual } from 'node:assert';
import { ConfirmedValues } from './confirmedValues';

const state = (val: ioBroker.StateValue, ack: boolean): ioBroker.State => ({ val, ack, ts: 1, lc: 1, from: 'test' });

describe('ConfirmedValues', () => {
    it('stores a value with ack', () => {
        const values = new ConfirmedValues();
        values.update('a', state(10, true));
        deepStrictEqual(values.get('a'), { val: 10 });
    });

    it('replaces a value by a newer ack', () => {
        const values = new ConfirmedValues();
        values.update('a', state(10, true));
        values.update('a', state(20, true));
        deepStrictEqual(values.get('a'), { val: 20 });
    });

    it('ignores a write without ack', () => {
        const values = new ConfirmedValues();
        values.update('a', state(10, true));
        values.update('a', state(150, false));
        deepStrictEqual(values.get('a'), { val: 10 });
    });

    it('forgets a deleted state', () => {
        const values = new ConfirmedValues();
        values.update('a', state(10, true));
        values.update('a', null);
        strictEqual(values.get('a'), undefined);
    });

    it('keeps a confirmed null apart from an unknown value', () => {
        const values = new ConfirmedValues();
        values.update('a', state(null, true));
        deepStrictEqual(values.get('a'), { val: null });
        strictEqual(values.get('b'), undefined);
    });

    it('does not bring back a state deleted during the startup read', () => {
        const values = new ConfirmedValues();
        values.update('a', null);
        values.load({ a: state(10, true) });
        strictEqual(values.get('a'), undefined);
    });

    it('loads only stored values with ack and keeps newer ones', () => {
        const values = new ConfirmedValues();
        values.update('a', state(20, true));
        values.load({ a: state(10, true), b: state(5, false), c: state('x', true), d: null });
        deepStrictEqual(values.get('a'), { val: 20 });
        strictEqual(values.get('b'), undefined);
        deepStrictEqual(values.get('c'), { val: 'x' });
        strictEqual(values.get('d'), undefined);
    });
});
