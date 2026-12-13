import type { AmazonJson } from './types';

/** The most entries kept per device */
const MAX_ENTRIES = 50;
/** Amazon is asked at most this often (ms), failed requests included */
const REQUEST_INTERVAL = 30000;
/** How long a caller waits for the answer of Amazon (ms) */
const REQUEST_TIMEOUT = 10000;

/** Entry of the voice history of a device */
export interface DeviceHistoryEntry {
    ts: number;
    summary: string;
    answer: string;
}

/** The voice history per device for the device manager. It is kept in memory only */
export class DeviceHistory {
    /** serialNumber -> entries, the newest first */
    private readonly entries = new Map<string, DeviceHistoryEntry[]>();
    private request: { result: Promise<boolean>; startedAt: number } | null = null;

    /**
     * @param load reads the last entries of the account from Amazon, null if this failed. Must not reject
     * @param delay resolves after the given time (ms)
     */
    public constructor(
        private readonly load: () => Promise<AmazonJson[] | null>,
        private readonly delay: (ms: number) => Promise<void>,
    ) {}

    /**
     * Adds an entry of getCustomerHistoryRecords() or of the event "ws-device-activity". Entries without a text are
     * ignored, an answer that arrives later completes the known entry.
     */
    public add(record: AmazonJson): void {
        const serialNumber: unknown = record.deviceSerialNumber;
        const ts: unknown = record.creationTimestamp;
        const summary: string = record.description?.summary || '';
        if (typeof serialNumber !== 'string' || typeof ts !== 'number' || !summary) {
            return;
        }
        const best = record.domainAttributes?.nBestList?.[0];
        const answer: string = record.alexaResponse || best?.answerText || best?.text || '';

        const list = this.entries.get(serialNumber) ?? new Array<DeviceHistoryEntry>();
        this.entries.set(serialNumber, list);
        const known = list.find(entry => entry.ts === ts);
        if (known) {
            known.answer ||= answer;
            return;
        }
        list.push({ ts, summary, answer });
        list.sort((a, b) => b.ts - a.ts);
        list.length = Math.min(list.length, MAX_ENTRIES);
    }

    /**
     * Returns the entries of a device after asking Amazon for new ones. Parallel calls share one request.
     *
     * @returns incomplete: Amazon did not deliver the latest entries (in time)
     */
    public async get(serialNumber: string): Promise<{ entries: DeviceHistoryEntry[]; incomplete: boolean }> {
        if (!this.request || Date.now() - this.request.startedAt > REQUEST_INTERVAL) {
            this.request = { result: this.refresh(), startedAt: Date.now() };
        }
        const loaded = await Promise.race([this.request.result, this.delay(REQUEST_TIMEOUT).then(() => false)]);
        return { entries: this.entries.get(serialNumber) ?? [], incomplete: !loaded };
    }

    private async refresh(): Promise<boolean> {
        const records = await this.load();
        records?.forEach(record => this.add(record));
        return !!records;
    }
}
