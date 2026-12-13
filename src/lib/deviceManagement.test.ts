import { EventEmitter } from 'node:events';
import { deepStrictEqual, ok, strictEqual } from 'node:assert';
import { type AlexaDmService, AlexaDeviceManagement } from './deviceManagement';

const NAMESPACE = 'alexa2.0';
const PLAYER = 'Echo-Devices.S1.Player';

const STATES: Record<string, ioBroker.StateValue> = {
    'Echo-Devices.S1.Commands.doNotDisturb': true,
    'Echo-Devices.S1.Commands.speak': '',
    'Echo-Devices.S1.Commands.ssml': '',
    'Echo-Devices.S1.Commands.textCommand': '',
    'Echo-Devices.S1.Commands.deviceStop': false,
    'Echo-Devices.S1.Commands.reboot': false,
    'Echo-Devices.CommandsAll.deviceStop': false,
    [`${PLAYER}.currentState`]: true,
    [`${PLAYER}.controlPlay`]: false,
    [`${PLAYER}.controlPause`]: false,
    [`${PLAYER}.volume`]: 42,
    [`${PLAYER}.controlShuffle`]: true,
    [`${PLAYER}.controlRepeat`]: false,
};

function setup(history: Awaited<ReturnType<AlexaDmService['history']>>): {
    send: (command: string, message?: unknown) => Promise<any>;
    written: [id: string, val: unknown, ack: boolean][];
} {
    const log = { debug: () => {}, info: () => {}, warn: () => {}, error: () => {} };
    const written = new Array<[id: string, val: unknown, ack: boolean]>();
    let answer: (message: unknown) => void = () => {};
    const adapter = Object.assign(new EventEmitter(), {
        name: 'alexa2',
        namespace: NAMESPACE,
        log,
        getObjectAsync: () => Promise.resolve({}),
        getForeignObjectAsync: () => Promise.resolve(null),
        getForeignObjectsAsync: () => Promise.resolve({}),
        getForeignStatesAsync: () => Promise.resolve({}),
        getForeignStateAsync: (id: string) => {
            const val = STATES[id.substring(NAMESPACE.length + 1)];
            return Promise.resolve(val === undefined ? null : { val, ack: true, ts: 1, lc: 1, from: '' });
        },
        formatDate: () => '',
        setStateAsync: (id: string, val: unknown, ack: boolean) => {
            written.push([id, val, ack]);
            return Promise.resolve();
        },
        sendTo: (_to: string, _command: string, message: unknown) => answer(message),
    });
    const service: AlexaDmService = {
        isReady: () => true,
        loginUrl: () => null,
        devices: () => [
            { serialNumber: 'S1', name: 'Kitchen', model: 'Echo', deviceType: 'T', icon: undefined, isGroup: false },
        ],
        hasObject: id => id in STATES || id === PLAYER,
        childIds: () => [],
        history: () => Promise.resolve(history),
    };

    new AlexaDeviceManagement(adapter as any, service);
    let id = 0;
    return {
        written,
        send: (command, message) =>
            new Promise(resolve => {
                answer = resolve;
                adapter.emit('message', { command, message, from: 'admin', _id: ++id, callback: { id } });
            }),
    };
}

describe('AlexaDeviceManagement', () => {
    it('answers the current state of every control with a state', async () => {
        const { send } = setup({ entries: [], incomplete: false });
        const { add: cards } = await send('dm:loadDevices');
        const values: Record<string, unknown> = {};
        for (const card of cards) {
            for (const control of card.controls) {
                if (control.stateId) {
                    const answer = await send('dm:deviceControlState', { deviceId: card.id, controlId: control.id });
                    values[control.id] = answer.result?.state?.val ?? answer;
                }
            }
        }
        deepStrictEqual(values, { doNotDisturb: true, playPause: true, volume: 42, shuffle: true, repeat: false });
    });

    it('writes the play and pause buttons of the player', async () => {
        const { send, written } = setup({ entries: [], incomplete: false });
        await send('dm:loadDevices');
        const control = { deviceId: 'S1/player', controlId: 'playPause' };
        await send('dm:deviceControl', { ...control, state: false });
        await send('dm:deviceControl', { ...control, state: true });
        deepStrictEqual(written, [
            [`${PLAYER}.controlPause`, true, false],
            [`${PLAYER}.controlPlay`, true, false],
        ]);
    });

    it('writes the states of the simple actions', async () => {
        const { send, written } = setup({ entries: [], incomplete: false });
        await send('dm:instanceInfo');
        await send('dm:loadDevices');
        await send('dm:deviceAction', { deviceId: 'S1', actionId: 'textCommand', value: ' light on ' });
        await send('dm:deviceAction', { deviceId: 'S1', actionId: 'deviceStop' });
        await send('dm:deviceAction', { deviceId: 'S1', actionId: 'reboot' });
        await send('dm:instanceAction', { actionId: 'stopAll' });
        deepStrictEqual(written, [
            ['Echo-Devices.S1.Commands.textCommand', 'light on', false],
            ['Echo-Devices.S1.Commands.deviceStop', true, false],
            ['Echo-Devices.S1.Commands.reboot', true, false],
            ['Echo-Devices.CommandsAll.deviceStop', true, false],
        ]);
    });

    it('asks for a confirmation before a restart', async () => {
        const { add: cards } = await setup({ entries: [], incomplete: false }).send('dm:loadDevices');
        const echo = cards.find((card: { id: string }) => card.id === 'S1');
        ok(echo.actions.find((action: { id: string }) => action.id === 'reboot').confirmation);
    });

    it('sends the volume with a text, but not with SSML', async () => {
        const { send, written } = setup({ entries: [], incomplete: false });
        await send('dm:loadDevices');
        for (const data of [
            { text: 'Hello\nWorld', kind: 'speak', volume: 50 },
            { text: 'Hello', kind: 'speak', volume: 0 },
            { text: 'Hello', kind: 'speak', volume: 500 },
            { text: '<speak>Hi</speak>', kind: 'ssml', volume: 50 },
            { text: '  ', kind: 'speak', volume: 50 },
        ]) {
            const form = await send('dm:deviceAction', { deviceId: 'S1', actionId: 'speak' });
            strictEqual(form.type, 'form');
            await send('dm:actionProgress', { origin: form.origin, data });
        }
        deepStrictEqual(
            written.map(([id, val]) => [id.split('.').pop(), val]),
            [
                ['speak', '50;Hello\nWorld'],
                ['speak', 'Hello'],
                ['speak', '100;Hello'],
                ['ssml', '<speak>Hi</speak>'],
            ],
        );
    });

    it('shows the last 30 voice commands', async () => {
        const entries = Array.from({ length: 40 }, (_, i) => ({
            ts: 40 - i,
            summary: `text ${i}`,
            answer: i ? '' : 'ok',
        }));
        const { schema } = await setup({ entries, incomplete: false }).send('dm:deviceDetails', 'S1');
        strictEqual(schema.items.history_0.data, '„text 0“ → ok');
        strictEqual(schema.items.history_1.data, '„text 1“');
        ok(schema.items.history_29);
        ok(!schema.items.history_30);
    });

    it('answers the details of a device that is not available anymore', async () => {
        const { send } = setup({ entries: [], incomplete: false });
        const details = await send('dm:deviceDetails', 'GONE');
        strictEqual(details.id, 'GONE');
        ok(details.schema.items._unavailable);
    });

    it('tells a failed history request from an empty history', async () => {
        const failed = await setup({ entries: [], incomplete: true }).send('dm:deviceDetails', 'S1');
        ok(failed.schema.items.history_incomplete);
        ok(!failed.schema.items.history_none);
        const empty = await setup({ entries: [], incomplete: false }).send('dm:deviceDetails', 'S1');
        ok(empty.schema.items.history_none);
        ok(!empty.schema.items.history_incomplete);
    });
});
