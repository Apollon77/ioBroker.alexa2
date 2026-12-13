import type { AdapterInstance } from '@iobroker/adapter-core';
import {
    DeviceManagement,
    type ActionContext,
    type ControlState,
    type DeviceAction,
    type DeviceControl,
    type DeviceDetails,
    type DeviceInfo,
    type DeviceLoadContext,
    type DeviceRefreshResponse,
    type ErrorResponse,
    type InstanceAction,
    type InstanceDetails,
    type InstanceRefreshResponse,
    type JsonFormSchema,
    type StatusIndicator,
} from '@iobroker/dm-utils';
import { format, TEXTS as T } from './dmTexts';

/** An Echo device or a multiroom group, as the device manager shows it */
export interface DmEchoDevice {
    serialNumber: string;
    name: string;
    /** Name of the device type, e.g. "Echo Dot 3rd Gen" */
    model: string;
    /** Type ID of Amazon, e.g. "A32DOYMUN6DTXA" */
    deviceType: string;
    /** Path of the device picture in `admin/`, e.g. "icons/echo_dot3.png" */
    icon?: string;
    /** A multiroom group: it is shown as a player only */
    isGroup: boolean;
}

/** An entry of the voice history */
export interface DmHistoryEntry {
    /** When it was said (ms) */
    ts: number;
    /** What was said */
    summary: string;
    /** What Alexa answered */
    answer: string;
}

/** What the device manager needs from the adapter */
export interface AlexaDmService {
    /** True as soon as the devices and their objects are created */
    isReady(): boolean;
    /** The URL of the login proxy while the adapter is not logged in to Amazon */
    loginUrl(): string | null;
    /** Echo devices and multiroom groups, that have objects */
    devices(): DmEchoDevice[];
    /** True if the adapter created this object (ID without the namespace) */
    hasObject(id: string): boolean;
    /** IDs (without the namespace) of the objects directly below `id` */
    childIds(id: string): string[];
    /** The voice history of a device, the newest entry first. incomplete: Amazon did not deliver the latest entries */
    history(serialNumber: string): Promise<{ entries: DmHistoryEntry[]; incomplete: boolean }>;
}

/** Material icons as `data:` URLs: the GUI draws them inline, so `currentColor` follows the theme */
function svgIcon(path: string): string {
    const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24"><path fill="currentColor" d="${path}"/></svg>`;
    return `data:image/svg+xml;base64,${Buffer.from(svg).toString('base64')}`;
}

const ICON_SPEAKER = svgIcon(
    'M17 2H7c-1.1 0-2 .9-2 2v16c0 1.1.9 1.99 2 1.99L17 22c1.1 0 2-.9 2-2V4c0-1.1-.9-2-2-2zm-5 2c1.1 0 2 .9 2 2s-.9 2-2 2c-1.11 0-2-.9-2-2s.89-2 2-2zm0 16c-2.76 0-5-2.24-5-5s2.24-5 5-5 5 2.24 5 5-2.24 5-5 5zm0-8c-1.66 0-3 1.34-3 3s1.34 3 3 3 3-1.34 3-3-1.34-3-3-3z',
);
const ICON_SPEAKER_GROUP = svgIcon(
    'M18.2 1H9.8C8.81 1 8 1.81 8 2.8v14.4c0 .99.81 1.79 1.8 1.79l8.4.01c.99 0 1.8-.81 1.8-1.8V2.8c0-.99-.81-1.8-1.8-1.8zM14 3c1.1 0 2 .89 2 2s-.9 2-2 2-2-.89-2-2 .9-2 2-2zm0 13.5c-2.21 0-4-1.79-4-4s1.79-4 4-4 4 1.79 4 4-1.79 4-4 4zm0-6.5c-1.38 0-2.5 1.12-2.5 2.5S12.62 15 14 15s2.5-1.12 2.5-2.5S15.38 10 14 10zm-8-5H4v16c0 1.1.89 2 2 2h10v-2H6V5z',
);
const ICON_MUSIC = svgIcon('M12 3v10.55c-.59-.34-1.27-.55-2-.55-2.21 0-4 1.79-4 4s1.79 4 4 4 4-1.79 4-4V7h4V3h-6z');
const ICON_SPEAK = svgIcon(
    'M9 13c2.21 0 4-1.79 4-4s-1.79-4-4-4-4 1.79-4 4 1.79 4 4 4zm0 2c-2.67 0-8 1.34-8 4v2h16v-2c0-2.66-5.33-4-8-4zm6.08-7.95c.84 1.18.84 2.71 0 3.89l1.68 1.69c2.02-2.02 2.02-5.07 0-7.27l-1.68 1.69zM20.07 2l-1.63 1.63c2.77 3.02 2.77 7.56 0 10.74L20.07 16c3.9-3.89 3.91-9.95 0-14z',
);
const ICON_MIC = svgIcon(
    'M12 14c1.66 0 2.99-1.34 2.99-3L15 5c0-1.66-1.34-3-3-3S9 3.34 9 5v6c0 1.66 1.34 3 3 3zm5.3-3c0 3-2.54 5.1-5.3 5.1S6.7 14 6.7 11H5c0 3.41 2.72 6.23 6 6.72V21h2v-3.28c3.28-.48 6-3.3 6-6.72h-1.7z',
);
const ICON_MOON = svgIcon(
    'M12.34 2.02C6.59 1.82 2 6.42 2 12c0 5.52 4.48 10 10 10 3.71 0 6.93-2.02 8.66-5.02-7.51-.25-12.09-8.43-8.32-14.96z',
);
const ICON_SHUFFLE = svgIcon(
    'M10.59 9.17L5.41 4 4 5.41l5.17 5.17 1.42-1.41zM14.5 4l2.04 2.04L4 18.59 5.41 20 17.96 7.46 20 9.5V4h-5.5zm.33 9.41l-1.41 1.41 3.13 3.13L14.5 20H20v-5.5l-2.04 2.04-3.13-3.13z',
);
const ICON_REPEAT = svgIcon('M7 7h10v3l4-4-4-4v3H5v6h2V7zm10 10H7v-3l-4 4 4 4v-3h12v-6h-2v4z');
const ICON_LIBRARY = svgIcon(
    'M20 2H8c-1.1 0-2 .9-2 2v12c0 1.1.9 2 2 2h12c1.1 0 2-.9 2-2V4c0-1.1-.9-2-2-2zm-2 5h-3v5.5c0 1.38-1.12 2.5-2.5 2.5S10 13.88 10 12.5s1.12-2.5 2.5-2.5c.57 0 1.08.19 1.5.51V5h4v2zM4 6H2v14c0 1.1.9 2 2 2h14v-2H4V6z',
);
const ICON_MUTED = svgIcon(
    'M16.5 12c0-1.77-1.02-3.29-2.5-4.03v2.21l2.45 2.45c.03-.2.05-.41.05-.63zm2.5 0c0 .94-.2 1.82-.54 2.64l1.51 1.51C20.63 14.91 21 13.5 21 12c0-4.28-2.99-7.86-7-8.77v2.06c2.89.86 5 3.54 5 6.71zM4.27 3L3 4.27 7.73 9H3v6h4l5 5v-6.73l4.25 4.25c-.67.52-1.42.93-2.25 1.18v2.06c1.38-.31 2.63-.95 3.69-1.81L19.73 21 21 19.73l-9-9L4.27 3zM12 4L9.91 6.09 12 8.18V4z',
);
const ICON_LOGIN = svgIcon(
    'M11 7L9.6 8.4l2.6 2.6H2v2h10.2l-2.6 2.6L11 17l5-5-5-5zm9 12h-8v2h8c1.1 0 2-.9 2-2V5c0-1.1-.9-2-2-2h-8v2h8v14z',
);

/** The suffix of the ID of a player card. The card of the Echo device has the serial number as ID */
const PLAYER_SUFFIX = '/player';

/** A moved volume slider sends a value for every step: only the last one is written, after this pause (ms) */
const VOLUME_DELAY = 500;

/** The most entries of the voice history shown in the details */
const MAX_HISTORY_ROWS = 30;

/** Kinds of announcements: the state below `Commands` and its label */
const SPEAK_KINDS = [
    { state: 'speak', label: T.kindSpeak },
    { state: 'announcement', label: T.kindAnnouncement },
    { state: 'ssml', label: T.kindSsml },
] as const;

type SpeakKind = (typeof SPEAK_KINDS)[number]['state'];

/** The last input of the announcement form of a device, offered again the next time */
interface SpeakInput {
    text: string;
    kind: SpeakKind;
    volume: number;
}

/**
 * The Echo devices in the device manager of admin.
 *
 * Every Echo has a card with its status, "do not disturb", announcements, voice commands and, in the details, its
 * data, alarms and voice history. Every Echo and every multiroom group with a player has a second card for it:
 * the cover as picture, the title, play/pause, previous/next, volume, shuffle and repeat.
 *
 * All controls and actions write the states of the adapter (ack=false), so they work exactly like a script writing
 * them; the status on the cards is read from the states, so it follows them live.
 */
export class AlexaDeviceManagement extends DeviceManagement<AdapterInstance, string> {
    private readonly volumeTimers = new Map<string, ioBroker.Timeout | undefined>();
    private readonly lastSpeak = new Map<string, SpeakInput>();
    private language: ioBroker.Languages = 'en';

    public constructor(
        adapter: AdapterInstance,
        private readonly service: AlexaDmService,
    ) {
        // `info.deviceManager`: the state for the messages to the GUI (instanceObjects in io-package.json)
        super(adapter, true);
        void this.adapter.getForeignObjectAsync('system.config').then(
            obj => {
                if (obj?.common?.language) {
                    this.language = obj.common.language;
                }
            },
            () => {
                // keep English
            },
        );
    }

    /** Writes the reload request of dm-utils to `info.deviceManager`. Admin 8.3 does not read this state yet */
    public async devicesChanged(): Promise<void> {
        try {
            await this.sendCommandToGui({ command: 'all' });
        } catch (e) {
            this.log.debug(`Cannot update the device manager: ${(e as Error).message}`);
        }
    }

    /** Stops the pending volume changes */
    public destroy(): void {
        for (const timer of this.volumeTimers.values()) {
            this.adapter.clearTimeout(timer);
        }
        this.volumeTimers.clear();
    }

    protected override getInstanceInfo(): InstanceDetails {
        const loginUrl = this.service.loginUrl();
        const actions: InstanceAction[] = [
            {
                id: 'reload',
                icon: 'refresh',
                title: T.reload,
                handler: () => ({ refresh: true }),
            },
        ];
        const indicators: StatusIndicator[] = [];
        if (loginUrl) {
            actions.push({ id: 'login', icon: ICON_LOGIN, title: T.login, description: T.loginHelp, url: loginUrl });
            indicators.push({
                id: 'login',
                icon: ICON_LOGIN,
                color: 'warning',
                tooltip: T.loginHelp,
                actionId: 'login',
            });
        } else if (!this.service.isReady()) {
            indicators.push({ id: 'connecting', icon: 'info', color: 'info', tooltip: T.connecting });
        }
        if (this.service.hasObject('Echo-Devices.CommandsAll.deviceStop')) {
            actions.push({
                id: 'stopAll',
                icon: 'stop',
                title: T.stopAll,
                description: T.stopAllHelp,
                handler: async (context: ActionContext): Promise<InstanceRefreshResponse> => {
                    await this.writeOrShow(context, 'Echo-Devices.CommandsAll.deviceStop', true);
                    return { refresh: false };
                },
            });
        }
        return {
            apiVersion: 'v3',
            communicationStateId: 'info.deviceManager',
            identifierLabel: T.serialNumber,
            actions,
            indicators,
        };
    }

    protected override loadDevices(context: DeviceLoadContext<string>): void {
        if (!this.service.isReady()) {
            context.setTotalDevices(0);
            return;
        }
        const devices = this.service.devices().sort((a, b) => a.name.localeCompare(b.name));
        const cards: DeviceInfo<string>[] = [];
        for (const device of devices) {
            if (!device.isGroup) {
                cards.push(this.echoCard(device));
            }
            if (this.service.hasObject(`${devId(device.serialNumber)}.Player`)) {
                cards.push(this.playerCard(device));
            }
        }
        context.setTotalDevices(cards.length);
        for (const card of cards) {
            context.addDevice(card);
        }
    }

    protected override async getDeviceDetails(id: string): Promise<DeviceDetails<string>> {
        const device = this.findDevice(id);
        if (!device) {
            // dm-utils sends no answer at all without details, the dialog would stay empty
            return {
                id,
                schema: { type: 'panel', items: { _unavailable: { type: 'staticText', text: T.unavailable, xs: 12 } } },
            };
        }
        const schema = id.endsWith(PLAYER_SUFFIX) ? await this.playerDetails(device) : await this.echoDetails(device);
        return { id, schema };
    }

    // ---- Echo device ----

    private echoCard(device: DmEchoDevice): DeviceInfo<string> {
        const base = devId(device.serialNumber);
        const full = this.fullId(base);
        const controls: DeviceControl<string>[] = [];
        if (this.service.hasObject(`${base}.Commands.doNotDisturb`)) {
            controls.push({
                id: 'doNotDisturb',
                type: 'switch',
                icon: ICON_MOON,
                label: T.doNotDisturb,
                stateId: `${full}.Commands.doNotDisturb`,
                getStateHandler: () => this.read(`${full}.Commands.doNotDisturb`),
                handler: (_deviceId, _controlId, value) => this.write(`${base}.Commands.doNotDisturb`, !!value),
            });
        }

        const actions: DeviceAction<string>[] = [];
        if (this.speakKinds(device).length) {
            actions.push(this.speakAction());
        }
        if (this.service.hasObject(`${base}.Commands.textCommand`)) {
            actions.push({
                id: 'textCommand',
                icon: ICON_MIC,
                description: T.textCommand,
                inputBefore: { label: T.command, type: 'text' },
                handler: async (deviceId, context, options) => {
                    const command = typeof options?.value === 'string' ? options.value.trim() : '';
                    if (command) {
                        await this.writeOrShow(context, `${devId(serialOf(deviceId))}.Commands.textCommand`, command);
                    }
                    return { refresh: 'none' };
                },
            });
        }
        if (this.service.hasObject(`${base}.Commands.deviceStop`)) {
            actions.push({
                id: 'deviceStop',
                icon: 'stop',
                description: T.stop,
                handler: async (deviceId, context) => {
                    await this.writeOrShow(context, `${devId(serialOf(deviceId))}.Commands.deviceStop`, true);
                    return { refresh: 'none' };
                },
            });
        }
        if (this.service.hasObject(`${base}.Commands.reboot`)) {
            actions.push({
                id: 'reboot',
                icon: 'refresh',
                description: T.reboot,
                confirmation: T.rebootConfirm,
                handler: async (deviceId, context) => {
                    await this.writeOrShow(context, `${devId(serialOf(deviceId))}.Commands.reboot`, true);
                    return { refresh: 'none' };
                },
            });
        }

        const indicators: StatusIndicator[] = [];
        if (this.service.hasObject(`${base}.Commands.doNotDisturb`)) {
            indicators.push({
                id: 'doNotDisturb',
                value: { stateId: `${full}.Commands.doNotDisturb` },
                icon: ICON_MOON,
                color: 'warning',
                tooltip: T.doNotDisturb,
                order: 1,
            });
        }
        if (this.service.hasObject(`${base}.Player.currentState`)) {
            indicators.push({
                id: 'playing',
                value: { stateId: `${full}.Player.currentState` },
                icon: ICON_MUSIC,
                color: 'ok',
                tooltip: T.playing,
                order: 2,
            });
        }

        return {
            id: device.serialNumber,
            identifier: device.serialNumber,
            name: device.name,
            icon: device.icon ? `./adapter/${this.adapter.name}/${device.icon}` : ICON_SPEAKER,
            manufacturer: 'Amazon',
            model: device.model,
            status: this.connection(base),
            indicators,
            controls,
            actions,
            hasDetails: true,
            group: { key: 'echo', name: T.groupEcho, icon: ICON_SPEAKER },
        };
    }

    private async echoDetails(device: DmEchoDevice): Promise<JsonFormSchema> {
        const base = devId(device.serialNumber);
        const items: Record<string, Record<string, unknown>> = {};
        const info = (
            key: string,
            label: ioBroker.StringOrTranslated,
            value: string | number | boolean | null | undefined,
            copy?: boolean,
        ): void => {
            if (value === undefined || value === null || value === '') {
                return;
            }
            items[key] = {
                type: 'staticInfo',
                label,
                data: String(value),
                copyToClipboard: copy,
                xs: 12,
            };
        };
        const header = (key: string, text: ioBroker.StringOrTranslated): void => {
            items[key] = { type: 'header', text, size: 5, xs: 12, newLine: true };
        };

        // device
        const infoStates = await this.states(`${base}.Info.*`);
        header('_device', T.device);
        info('serialNumber', T.serialNumber, device.serialNumber, true);
        info(
            'deviceType',
            T.deviceType,
            device.model === device.deviceType ? device.model : `${device.model} (${device.deviceType})`,
        );
        info('deviceFamily', T.deviceFamily, infoStates.deviceFamily);
        info('softwareVersion', T.softwareVersion, infoStates.softwareVersion);
        info('wifi', T.wifi, infoStates.WifiSSID);
        info('macAddress', T.macAddress, infoStates.macAddress, true);
        info('memberOf', T.memberOf, this.groupNames(infoStates.multiroomParents));

        // alarms, reminders, timers
        header('_notifications', T.notifications);
        const notifications = await this.notifications(base);
        if (!notifications.length) {
            info('notification_none', '', this.translate(T.none));
        }
        notifications.forEach((notification, i) => {
            const when = notification.next ? this.formatTime(notification.next) : '';
            const text = [notification.label, when, notification.enabled ? '' : `(${this.translate(T.off)})`]
                .filter(part => part)
                .join(' ');
            info(`notification_${i}`, T[notification.type], text || '-');
        });

        // voice history
        header('_history', T.history);
        items._historyHelp = { type: 'staticText', text: T.historyHelp, xs: 12, style: { fontSize: 'smaller' } };
        const { entries: history, incomplete } = await this.service.history(device.serialNumber);
        if (incomplete) {
            info('history_incomplete', '', this.translate(T.historyIncomplete));
        } else if (!history.length) {
            info('history_none', '', this.translate(T.historyEmpty));
        }
        history.slice(0, MAX_HISTORY_ROWS).forEach((entry, i) => {
            info(
                `history_${i}`,
                this.formatTime(entry.ts),
                entry.answer ? `„${entry.summary}“ → ${entry.answer}` : `„${entry.summary}“`,
            );
        });

        return { type: 'panel', items } as JsonFormSchema;
    }

    /** The alarms and reminders (from their states) and the running timers, the next one first */
    private async notifications(
        base: string,
    ): Promise<{ type: 'Alarm' | 'Reminder' | 'Timer'; label: string; next: number; enabled: boolean }[]> {
        const result: { type: 'Alarm' | 'Reminder' | 'Timer'; label: string; next: number; enabled: boolean }[] = [];
        const full = this.fullId(base);
        const [nextStates, enabledStates, labelStates, channels] = await Promise.all([
            this.adapter.getForeignStatesAsync(`${full}.*.nextTriggerDate`),
            this.adapter.getForeignStatesAsync(`${full}.*.enabled`),
            this.adapter.getForeignStatesAsync(`${full}.*.label`),
            this.adapter.getForeignObjectsAsync(`${full}.*`, 'channel'),
        ]);
        for (const [id, state] of Object.entries(nextStates)) {
            // <full>.Alarm.<index>.nextTriggerDate
            const parts = id.substring(full.length + 1).split('.');
            const type = parts[0];
            if (parts.length !== 3 || (type !== 'Alarm' && type !== 'Reminder')) {
                continue;
            }
            const channelId = `${full}.${parts[0]}.${parts[1]}`;
            const next = typeof state?.val === 'number' ? state.val : 0;
            const label = labelStates[`${channelId}.label`]?.val;
            // the name of the channel is the label and the time: only needed if the next time is not known
            const name = channels[channelId]?.common?.name;
            result.push({
                type,
                label: typeof label === 'string' && label ? label : !next && typeof name === 'string' ? name : '',
                next,
                enabled: enabledStates[`${channelId}.enabled`]?.val !== false,
            });
        }
        const timers = await this.adapter.getForeignStateAsync(`${full}.Timer.activeTimerList`);
        if (typeof timers?.val === 'string' && timers.val) {
            try {
                const list = JSON.parse(timers.val) as { triggerTime?: number; label?: string | null }[];
                for (const timer of Array.isArray(list) ? list : []) {
                    result.push({
                        type: 'Timer',
                        label: timer.label || '',
                        next: timer.triggerTime || 0,
                        enabled: true,
                    });
                }
            } catch {
                // no valid list
            }
        }
        // the switched off ones last
        return result.sort(
            (a, b) => Number(b.enabled) - Number(a.enabled) || (a.next || Infinity) - (b.next || Infinity),
        );
    }

    private speakAction(): DeviceAction<string> {
        return {
            id: 'speak',
            icon: ICON_SPEAK,
            description: T.speak,
            handler: (deviceId, context) => this.speak(deviceId, context),
        };
    }

    /** The kinds of announcements the device has states for */
    private speakKinds(device: DmEchoDevice): (typeof SPEAK_KINDS)[number][] {
        const base = devId(device.serialNumber);
        return SPEAK_KINDS.filter(kind => this.service.hasObject(`${base}.Commands.${kind.state}`));
    }

    private async speak(deviceId: string, context: ActionContext): Promise<DeviceRefreshResponse<string>> {
        const device = this.findDevice(deviceId);
        const kinds = device ? this.speakKinds(device) : [];
        if (!device || !kinds.length) {
            return { refresh: 'none' };
        }
        const serial = device.serialNumber;
        const last = this.lastSpeak.get(serial) ?? {
            text: this.translate(T.defaultSpeakText),
            kind: kinds[0].state,
            volume: 0,
        };
        const items: Record<string, Record<string, unknown>> = {
            text: {
                type: 'text',
                label: T.text,
                minRows: 2,
                maxRows: 6,
                validator: '!!data.text && !!data.text.trim()',
                validatorNoSaveOnError: true,
                xs: 12,
            },
        };
        if (kinds.length > 1) {
            items.kind = {
                type: 'select',
                label: T.kind,
                options: kinds.map(kind => ({ label: kind.label, value: kind.state })),
                xs: 12,
                sm: 6,
            };
        }
        items.volume = {
            type: 'slider',
            label: T.volume,
            help: T.speakVolumeHelp,
            hidden: "data.kind === 'ssml'",
            min: 0,
            max: 100,
            step: 5,
            xs: 12,
            sm: kinds.length > 1 ? 6 : 12,
        };
        const data = await context.showForm({ type: 'panel', items } as JsonFormSchema, {
            title: format(T.speakTitle, device.name),
            data: { ...last, kind: kinds.some(kind => kind.state === last.kind) ? last.kind : kinds[0].state },
            buttons: ['cancel', 'apply'],
            ignoreApplyDisabled: true,
        });
        const text = typeof data?.text === 'string' ? data.text.trim() : '';
        if (!data || !text) {
            return { refresh: 'none' };
        }
        const kind = kinds.find(entry => entry.state === data.kind)?.state ?? kinds[0].state;
        const volume = Math.max(0, Math.min(100, Math.round(Number(data.volume) || 0)));
        this.lastSpeak.set(serial, { text, kind, volume });
        // "<volume>;<text>": the adapter sets the volume for the announcement and back afterwards. SSML is sent as is
        const value = volume && kind !== 'ssml' ? `${volume};${text}` : text;
        await this.writeOrShow(context, `${devId(serial)}.Commands.${kind}`, value);
        return { refresh: 'none' };
    }

    // ---- player ----

    private playerCard(device: DmEchoDevice): DeviceInfo<string> {
        const base = devId(device.serialNumber);
        const player = `${base}.Player`;
        const fullPlayer = this.fullId(player);
        const has = (state: string): boolean => this.service.hasObject(`${player}.${state}`);
        const controls: DeviceControl<string>[] = [];

        if (has('controlPlay') && has('controlPause')) {
            controls.push({
                id: 'playPause',
                type: 'icon',
                // shows play while it is stopped and pause while it plays
                icon: 'play',
                description: T.playPause,
                stateId: `${fullPlayer}.currentState`,
                getStateHandler: () => this.read(`${fullPlayer}.currentState`),
                handler: async (_deviceId, _controlId, value) => {
                    const result = await this.write(`${player}.${value ? 'controlPlay' : 'controlPause'}`, true);
                    return 'error' in result ? result : this.state(!!value);
                },
            });
        }
        if (has('controlPrevious')) {
            controls.push({
                id: 'previous',
                type: 'button',
                icon: 'previous',
                description: T.previous,
                handler: () => this.write(`${player}.controlPrevious`, true),
            });
        }
        if (has('controlNext')) {
            controls.push({
                id: 'next',
                type: 'button',
                icon: 'next',
                description: T.next,
                handler: () => this.write(`${player}.controlNext`, true),
            });
        }
        if (has('volume')) {
            controls.push({
                id: 'volume',
                type: 'slider',
                label: T.volume,
                min: 0,
                max: 100,
                step: 1,
                unit: '%',
                stateId: `${fullPlayer}.volume`,
                getStateHandler: () => this.read(`${fullPlayer}.volume`),
                handler: (_deviceId, _controlId, value) => this.writeVolume(`${player}.volume`, value),
            });
        }
        if (has('controlShuffle')) {
            controls.push({
                id: 'shuffle',
                type: 'icon',
                icon: ICON_SHUFFLE,
                description: T.shuffle,
                colorOn: 'primary',
                stateId: `${fullPlayer}.controlShuffle`,
                getStateHandler: () => this.read(`${fullPlayer}.controlShuffle`),
                handler: (_deviceId, _controlId, value) => this.write(`${player}.controlShuffle`, !!value),
            });
        }
        if (has('controlRepeat')) {
            controls.push({
                id: 'repeat',
                type: 'icon',
                icon: ICON_REPEAT,
                description: T.repeat,
                colorOn: 'primary',
                stateId: `${fullPlayer}.controlRepeat`,
                getStateHandler: () => this.read(`${fullPlayer}.controlRepeat`),
                handler: (_deviceId, _controlId, value) => this.write(`${player}.controlRepeat`, !!value),
            });
        }

        const actions: DeviceAction<string>[] = [];
        if (this.musicProviders(device).length) {
            actions.push({
                id: 'playMusic',
                icon: ICON_LIBRARY,
                description: T.playMusic,
                handler: (deviceId, context) => this.playMusic(deviceId, context),
            });
        }
        // a group has no card of its own, so it is announced to here
        if (device.isGroup && this.speakKinds(device).length) {
            actions.push(this.speakAction());
        }

        const indicators: StatusIndicator[] = [];
        if (has('muted')) {
            indicators.push({
                id: 'muted',
                value: { stateId: `${fullPlayer}.muted` },
                icon: ICON_MUTED,
                color: 'warning',
                tooltip: T.muted,
                order: 1,
            });
        }
        if (has('playingInGroup')) {
            indicators.push({
                id: 'playingInGroup',
                value: { stateId: `${fullPlayer}.playingInGroup` },
                icon: ICON_SPEAKER_GROUP,
                color: 'info',
                tooltip: T.playingInGroup,
                order: 2,
            });
        }

        // title and artist, live
        const customItems: Record<string, Record<string, unknown>> = {};
        for (const state of ['currentTitle', 'currentArtist']) {
            if (has(state)) {
                customItems[state] = {
                    type: 'state',
                    oid: `${fullPlayer}.${state}`,
                    foreign: true,
                    control: 'text',
                    readOnly: true,
                    size: state === 'currentTitle' ? 'normal' : 'small',
                    xs: 12,
                };
            }
        }

        return {
            id: `${device.serialNumber}${PLAYER_SUFFIX}`,
            identifier: device.serialNumber,
            name: device.name,
            icon: has('mainArtUrl') ? { stateId: `${fullPlayer}.mainArtUrl` } : ICON_MUSIC,
            manufacturer: 'Amazon',
            // e.g. "Amazon Music" or "TuneIn Live-Radio"
            model: has('providerName') ? { stateId: `${fullPlayer}.providerName` } : undefined,
            status: this.connection(base),
            indicators,
            controls,
            actions,
            customInfo: Object.keys(customItems).length
                ? {
                      id: `${device.serialNumber}${PLAYER_SUFFIX}`,
                      schema: { type: 'panel', items: customItems } as JsonFormSchema,
                  }
                : undefined,
            hasDetails: true,
            group: { key: 'player', name: T.groupPlayer, icon: 'media' },
        };
    }

    private async playerDetails(device: DmEchoDevice): Promise<JsonFormSchema> {
        const player = `${devId(device.serialNumber)}.Player`;
        const items: Record<string, Record<string, unknown>> = {};
        const rows: [string, ioBroker.StringOrTranslated][] = [
            ['currentTitle', T.title],
            ['currentArtist', T.artist],
            ['currentAlbum', T.album],
            ['providerName', T.source],
            ['mediaProgressStr', T.position],
            ['mediaLengthStr', T.length],
            ['quality', T.quality],
            ['playingInGroup', T.playingInGroup],
        ];
        for (const [state, label] of rows) {
            if (this.service.hasObject(`${player}.${state}`)) {
                items[state] = {
                    type: 'state',
                    oid: this.fullId(`${player}.${state}`),
                    foreign: true,
                    control: 'text',
                    readOnly: true,
                    label,
                    addColon: true,
                    xs: 12,
                };
            }
        }
        if (device.isGroup) {
            // Info.multiroomMembers: the serial numbers of the members, separated by commas
            const members = await this.adapter.getForeignStateAsync(
                this.fullId(`${devId(device.serialNumber)}.Info.multiroomMembers`),
            );
            const names = this.groupNames(members?.val);
            if (names) {
                items.members = { type: 'staticInfo', label: T.members, data: names, xs: 12 };
            }
        }
        return { type: 'panel', items } as JsonFormSchema;
    }

    /** The music services of a device: the names of the states below `Music-Provider` */
    private musicProviders(device: DmEchoDevice): string[] {
        return this.service
            .childIds(`${devId(device.serialNumber)}.Music-Provider`)
            .map(id => id.substring(id.lastIndexOf('.') + 1))
            .sort();
    }

    private async playMusic(deviceId: string, context: ActionContext): Promise<DeviceRefreshResponse<string>> {
        const device = this.findDevice(deviceId);
        const providers = device ? this.musicProviders(device) : [];
        if (!device || !providers.length) {
            return { refresh: 'none' };
        }
        const data = await context.showForm(
            {
                type: 'panel',
                items: {
                    provider: {
                        type: 'select',
                        label: T.service,
                        options: providers.map(provider => ({ label: provider, value: provider })),
                        noTranslation: true,
                        xs: 12,
                    },
                    phrase: {
                        type: 'text',
                        label: T.phrase,
                        help: T.phraseHelp,
                        validator: '!!data.phrase && !!data.phrase.trim()',
                        validatorNoSaveOnError: true,
                        xs: 12,
                    },
                },
            },
            {
                title: format(T.playMusicTitle, device.name),
                data: {
                    provider: providers.find(provider => provider.startsWith('Amazon')) ?? providers[0],
                    phrase: '',
                },
                buttons: ['cancel', 'apply'],
            },
        );
        const provider = typeof data?.provider === 'string' ? data.provider : '';
        const phrase = typeof data?.phrase === 'string' ? data.phrase.trim() : '';
        if (provider && phrase && providers.includes(provider)) {
            await this.writeOrShow(context, `${devId(device.serialNumber)}.Music-Provider.${provider}`, phrase);
        }
        return { refresh: 'none' };
    }

    // ---- helpers ----

    private findDevice(id: string): DmEchoDevice | undefined {
        const serial = serialOf(id);
        return this.service.devices().find(device => device.serialNumber === serial);
    }

    private connection(base: string): DeviceInfo<string>['status'] {
        return this.service.hasObject(`${base}.online`)
            ? {
                  connection: {
                      stateId: `${this.fullId(base)}.online`,
                      mapping: { true: 'connected', false: 'disconnected' },
                  },
              }
            : undefined;
    }

    /** The names of the groups in a comma separated list of serial numbers */
    private groupNames(serials: unknown): string {
        if (typeof serials !== 'string' || !serials) {
            return '';
        }
        const devices = this.service.devices();
        return serials
            .split(',')
            .map(serial => serial.trim())
            .filter(serial => serial)
            .map(serial => devices.find(device => device.serialNumber === serial)?.name ?? serial)
            .join(', ');
    }

    /** The values of the states matching a pattern below the namespace, by the last part of their ID */
    private async states(pattern: string): Promise<Record<string, ioBroker.StateValue>> {
        const result: Record<string, ioBroker.StateValue> = {};
        const states = await this.adapter.getForeignStatesAsync(this.fullId(pattern));
        for (const [id, state] of Object.entries(states)) {
            if (state) {
                result[id.substring(id.lastIndexOf('.') + 1)] = state.val;
            }
        }
        return result;
    }

    private writeVolume(id: string, value: ControlState): ioBroker.State | ErrorResponse {
        const volume = Math.max(0, Math.min(100, Math.round(Number(value) || 0)));
        const timer = this.volumeTimers.get(id);
        if (timer) {
            this.adapter.clearTimeout(timer);
        }
        this.volumeTimers.set(
            id,
            this.adapter.setTimeout(() => {
                this.volumeTimers.delete(id);
                void this.write(id, volume);
            }, VOLUME_DELAY),
        );
        return this.state(volume);
    }

    /** The current state for a control: the GUI asks for it whenever the state `stateId` changes */
    private async read(fullId: string): Promise<ioBroker.State | ErrorResponse> {
        try {
            return (await this.adapter.getForeignStateAsync(fullId)) ?? this.state(null);
        } catch (e) {
            return { error: { code: 500, message: (e as Error).message } };
        }
    }

    /** Writes a command (ack=false), like a script; answers the state for a control */
    private async write(id: string, val: ioBroker.StateValue): Promise<ioBroker.State | ErrorResponse> {
        try {
            await this.adapter.setStateAsync(id, val, false);
        } catch (e) {
            return { error: { code: 500, message: (e as Error).message } };
        }
        return this.state(val);
    }

    /** Writes a command of an action and shows an error to the user */
    private async writeOrShow(context: ActionContext, id: string, val: ioBroker.StateValue): Promise<void> {
        const result = await this.write(id, val);
        if ('error' in result) {
            await context.showMessage(result.error.message);
        }
    }

    private state(val: ControlState): ioBroker.State {
        const now = Date.now();
        return { val, ack: true, ts: now, lc: now, from: `system.adapter.${this.adapter.namespace}` };
    }

    private fullId(id: string): string {
        return `${this.adapter.namespace}.${id}`;
    }

    private translate(text: ioBroker.Translated): string {
        return text[this.language] || text.en;
    }

    /** Date and time in the date format of the system */
    private formatTime(ts: number): string {
        const date = new Date(ts);
        return `${this.adapter.formatDate(date)} ${this.adapter.formatDate(date, 'hh:mm')}`;
    }
}

/** The ID of the device object (without the namespace) */
function devId(serialNumber: string): string {
    return `Echo-Devices.${serialNumber}`;
}

/** The serial number in the ID of a card */
function serialOf(id: string): string {
    return id.endsWith(PLAYER_SUFFIX) ? id.substring(0, id.length - PLAYER_SUFFIX.length) : id;
}
