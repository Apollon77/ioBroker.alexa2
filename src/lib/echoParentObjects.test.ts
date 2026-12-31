import { strictEqual, ok } from 'node:assert';
import { EventEmitter } from 'node:events';
import { createRequire } from 'node:module';
import type { AlexaDevice, AdapterObjectDefinition } from './types';

interface TestAdapter {
    alexa: { find: (device: AlexaDevice) => AlexaDevice };
    adapterObjects: Record<string, AdapterObjectDefinition>;
    existingStates: Record<string, AdapterObjectDefinition>;
    config: { includeAppDevices: boolean };
    onCrash: () => void;
    createDeviceStates: (device: AlexaDevice, data: unknown, callback: () => void) => Promise<void>;
    createStatesForDevice: (device: AlexaDevice, data: object) => Promise<void>;
    createNotificationStates: (device: AlexaDevice) => void;
}

function setup(): TestAdapter {
    // Load the real adapter with an inert base class: no controller, Amazon calls or login proxy.
    const core = require.resolve('@iobroker/adapter-core');
    const original = require.cache[core];
    class MockAdapter extends EventEmitter {
        log = { debug: () => {}, info: () => {}, warn: () => {}, error: () => {} };
        config = { includeAppDevices: false };
        setTimeout(callback: () => void): void {
            callback();
        }
    }
    require.cache[core] = { exports: { Adapter: MockAdapter } } as NodeModule;
    try {
        const load = createRequire(__filename);
        const factory = load('../main') as () => TestAdapter;
        const adapter = factory();
        process.removeListener('uncaughtException', adapter.onCrash);
        process.removeListener('unhandledRejection', adapter.onCrash);
        adapter.alexa = { find: device => device };
        return adapter;
    } finally {
        delete require.cache[require.resolve('../main')];
        if (original) {
            require.cache[core] = original;
        } else {
            delete require.cache[core];
        }
    }
}

function device(capabilities: string[] = []): AlexaDevice {
    const answer = (...args: unknown[]): void => {
        (args.at(-1) as (error: null, response: object) => void)(null, {});
    };
    return {
        serialNumber: 'test-device',
        deviceType: 'A15ERDAKK5HQQG',
        deviceTypeDetails: { name: 'Test', commandSupport: false },
        capabilities,
        notifications: [],
        appDeviceList: [],
        getNotificationSounds: answer,
        getDeviceNotificationState: answer,
        getDeviceNotificationDefaultSound: answer,
    } as unknown as AlexaDevice;
}

const ROOT = 'Echo-Devices.test-device';

describe('Echo device hierarchy', () => {
    it('does not project ignored app devices or retain their obsolete child objects during sync', async () => {
        const adapter = setup();
        const app = device(['TIMERS_AND_ALARMS', 'REMINDERS']);
        app.deviceType = 'A2IVLV5VM2W81';
        const obsolete = `${ROOT}.Commands.doNotDisturb`;
        adapter.existingStates[obsolete] = { type: 'state', common: { name: 'doNotDisturb' } };
        await adapter.createStatesForDevice(app, {});
        strictEqual(app.ignore, true);
        strictEqual(Object.keys(adapter.adapterObjects).length, 0);
        ok(adapter.existingStates[obsolete], 'existing startup cleanup must still see the obsolete object');
    });

    it('creates a Commands channel even for devices without general command support', async () => {
        const adapter = setup();
        // Stub only the already verified device-root creation, leaving the actual callback projection in place.
        adapter.createDeviceStates = (_device, _data, callback) => {
            adapter.adapterObjects[ROOT] = { type: 'device' };
            callback();
            return Promise.resolve();
        };
        await adapter.createStatesForDevice(device(), {});
        strictEqual(adapter.adapterObjects[`${ROOT}.Commands`]?.type, 'channel');
        strictEqual(adapter.adapterObjects[`${ROOT}.Commands.doNotDisturb`]?.type, 'state');
    });

    it('creates the Timer parent for timer summaries even without alarm capability', () => {
        const adapter = setup();
        adapter.createNotificationStates(device());
        strictEqual(adapter.adapterObjects[`${ROOT}.Timer`]?.type, 'device');
        for (const id of ['nextTimerDate', 'activeTimerList', 'nextTimerId', 'stopTimerId']) {
            strictEqual(adapter.adapterObjects[`${ROOT}.Timer.${id}`]?.type, 'state');
        }
        strictEqual(adapter.adapterObjects[`${ROOT}.Timer.triggered`], undefined);
    });

    it('creates the Reminder parent whenever its triggered state is projected', () => {
        const adapter = setup();
        adapter.createNotificationStates(device(['TIMERS_AND_ALARMS']));
        strictEqual(adapter.adapterObjects[`${ROOT}.Reminder`]?.type, 'device');
        strictEqual(adapter.adapterObjects[`${ROOT}.Reminder.triggered`]?.type, 'state');
    });
});
