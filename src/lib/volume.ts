/**
 * Checks a volume the way alexa-remote2 does: it truncates the value (`~~value`) and refuses it outside 0–100.
 *
 * @param value written or stored value
 * @returns the truncated volume, or `undefined` when the value is not a finite number in 0–100 after truncation
 */
export function toVolume(value: ioBroker.StateValue | undefined): number | undefined {
    if (typeof value !== 'number' || !Number.isFinite(value)) {
        return undefined;
    }
    const volume = Math.trunc(value) || 0;
    return volume >= 0 && volume <= 100 ? volume : undefined;
}
