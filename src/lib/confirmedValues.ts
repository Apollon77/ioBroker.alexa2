/**
 * Last value with ack=true of each own state. A write that is rejected because the input is invalid is answered with
 * this value, so the write is confirmed and the system health of admin does not report it as unconfirmed.
 *
 * Ids are given without the adapter namespace.
 */
export class ConfirmedValues {
    readonly #values = new Map<string, ioBroker.StateValue>();
    /** Ids changed or deleted by `update()` before `load()`: the startup read is older for them */
    #updatedBeforeLoad: Set<string> | undefined = new Set<string>();

    /** Takes a state change: an ack stores the value, a deleted state removes it, a write without ack is ignored */
    update(id: string, state: ioBroker.State | null | undefined): void {
        if (!state) {
            this.#values.delete(id);
            this.#updatedBeforeLoad?.add(id);
        } else if (state.ack) {
            this.#values.set(id, state.val);
            this.#updatedBeforeLoad?.add(id);
        }
    }

    /**
     * Takes the stored states read at startup. A state stored or deleted by `update()` in the meantime is newer: the
     * startup read does not change it. Call it once, also with `{}` when the startup read failed.
     *
     * @param states stored states by id without namespace
     */
    load(states: Record<string, ioBroker.State | null | undefined>): void {
        for (const [id, state] of Object.entries(states)) {
            if (state?.ack && !this.#updatedBeforeLoad?.has(id)) {
                this.#values.set(id, state.val);
            }
        }
        this.#updatedBeforeLoad = undefined;
    }

    /** The last confirmed value, `undefined` when none is known */
    get(id: string): { val: ioBroker.StateValue } | undefined {
        return this.#values.has(id) ? { val: this.#values.get(id) ?? null } : undefined;
    }
}
