import { deepStrictEqual, ok, strictEqual } from 'node:assert';
import { multiroomHealthFindings, multiroomRelations, multiroomStateUsages } from './multiroomReferences';

const NS = 'alexa2.7';
const local = 'Echo-Devices.';
const full = `${NS}.${local}`;
const owner = `${full}group.Info.multiroomMembers`;
const target = `${full}echo`;
const parent = `${full}group`;
const parentSource = `${full}echo.Info.multiroomParents`;
const SERIAL = `${target}.Info.serialNumber`;
const ACTIVE = `${parent}.Info.isMultiroomDevice`;
const devices = [
    {
        serialNumber: 'group',
        _name: 'Kitchen',
        isMultiroomDevice: true,
        clusterMembers: ['echo', 'echo', 'cloud-only', 'ignored', 'not-projected', 'group'],
    },
    { serialNumber: 'echo', _name: 'Echo', isMultiroomMember: true, parentClusters: ['group'] },
    { serialNumber: 'ignored', ignore: true },
    { serialNumber: 'not-projected' },
    { serialNumber: 'old', isMultiroomDevice: false, clusterMembers: ['echo'] },
];
const projection = (serials: string[]): Record<string, { type: 'device' | 'state' }> =>
    Object.fromEntries(
        serials.flatMap(serial => [
            [`${local}${serial}`, { type: 'device' }],
            [`${local}${serial}.Info.serialNumber`, { type: 'state' }],
            [`${local}${serial}.Info.multiroomMembers`, { type: 'state' }],
            [`${local}${serial}.Info.multiroomParents`, { type: 'state' }],
        ]),
    );
const projected = projection(['group', 'echo', 'ignored', 'old']);
const relations = multiroomRelations(NS, devices, projected);

describe('Alexa2 runtime multiroom links', () => {
    it('emits only current active links between locally projected, non-ignored devices', () => {
        deepStrictEqual(
            relations.map(({ id, sourceId }) => [id, sourceId]),
            [
                [target, owner],
                [parent, parentSource],
            ],
        );
        // A missing relationship object in the projection cache is not a known local source.
        const withoutSource = { ...projected };
        delete withoutSource[`${local}group.Info.multiroomMembers`];
        deepStrictEqual(
            multiroomRelations(NS, devices, withoutSource).map(link => link.id),
            [parent],
        );
        // A stale projection of a device absent from the current inventory is not sufficient.
        deepStrictEqual(multiroomRelations(NS, devices.slice(0, 1), projected), []);
    });

    it('returns localized, filtered, navigable and versioned runtime links to Admin', () => {
        deepStrictEqual(multiroomStateUsages(relations, { ids: [target], lang: 'de' }), {
            version: 1,
            usages: [
                {
                    id: target,
                    objectId: owner,
                    where: ['Echo-Devices', 'Kitchen', 'Multiroom-Mitglieder'],
                    link: `#tab-objects/select/${owner}`,
                    runtime: true,
                    expectedTypes: ['device'],
                },
            ],
        });
        strictEqual(multiroomStateUsages(relations, {}).usages.length, 2);
        deepStrictEqual(multiroomStateUsages(relations, { ids: [] }).usages, []);
        deepStrictEqual(multiroomStateUsages(relations, { ids: ['alexa2.0.Echo-Devices.echo'] }).usages, []);
        strictEqual(multiroomStateUsages(relations, { lang: 'toString' }).usages[0].where[2], 'Multiroom members');
        ok(multiroomStateUsages(relations, { ids: [42] }).error);
    });
});

type FixtureReader = Parameters<typeof multiroomHealthFindings>[1];
function fixture(): {
    objects: Map<string, { type: string }>;
    states: Map<string, { val: string | boolean; ack: boolean }>;
    reader: FixtureReader;
} {
    const objects = new Map([
        [parent, { type: 'device' }],
        [owner, { type: 'state' }],
        [parentSource, { type: 'state' }],
        [SERIAL, { type: 'state' }],
    ]);
    const states = new Map<string, { val: string | boolean; ack: boolean }>([
        [owner, { val: 'echo,cloud-only', ack: true }],
        [ACTIVE, { val: true, ack: true }],
        [SERIAL, { val: 'echo', ack: true }],
    ]);
    const reader = {
        object: (id: string) => Promise.resolve(objects.get(id)),
        state: (id: string) => Promise.resolve(states.get(id)),
    };
    return { objects, states, reader };
}

describe('Alexa2 local multiroom projection health', () => {
    it('reports missing/wrong local roots only with acknowledged serial and source evidence', async () => {
        const { objects, reader } = fixture();
        for (const type of [undefined, 'channel']) {
            if (type) {
                objects.set(target, { type });
            }
            const result = await multiroomHealthFindings(relations, reader);
            strictEqual(result.length, 1);
            const [finding] = result;
            strictEqual(finding.check, 'multiroomProjection');
            strictEqual(finding.subject, target);
            strictEqual(finding.severity, 'warning');
            strictEqual(finding.link, `#tab-objects/select/${SERIAL}`);
            strictEqual(Object.keys(finding.title).length, 11);
            strictEqual(Object.keys(finding.message).length, 11);
            ok(Object.values(finding.message).every(message => message.includes(target) && !message.includes('%s')));
        }
        // Recreated by the adapter, condition disappears without acknowledgement.
        objects.set(target, { type: 'device' });
        deepStrictEqual(await multiroomHealthFindings(relations, reader), []);
    });

    it('never warns for cloud-only, ignored, unprojected or stale inventory targets even with old local serial states', async () => {
        const { objects, states, reader } = fixture();
        objects.set(target, { type: 'device' });
        states.set(owner, { val: 'echo,cloud-only,ignored,not-projected,old-inventory', ack: true });
        for (const serial of ['cloud-only', 'ignored', 'not-projected', 'old-inventory']) {
            const id = `${full}${serial}.Info.serialNumber`;
            objects.set(id, { type: 'state' });
            states.set(id, { val: serial, ack: true });
        }
        deepStrictEqual(await multiroomHealthFindings(relations, reader), []);
    });

    it('does not warn for stale, missing, unacknowledged or wrong serial evidence', async () => {
        for (const scenario of ['noSerialObject', 'noSerialState', 'serialWrong', 'serialNotAck', 'serialWrongType']) {
            const { objects, states, reader } = fixture();
            if (scenario === 'noSerialObject') {
                objects.delete(SERIAL);
            } else if (scenario === 'noSerialState') {
                states.delete(SERIAL);
            } else if (scenario === 'serialWrong') {
                states.set(SERIAL, { val: 'wrong', ack: true });
            } else if (scenario === 'serialNotAck') {
                states.set(SERIAL, { val: 'echo', ack: false });
            } else {
                objects.set(SERIAL, { type: 'channel' });
            }
            deepStrictEqual(await multiroomHealthFindings(relations, reader), [], scenario);
        }
    });

    it('does not warn for stale, missing, unacknowledged or wrong source evidence', async () => {
        for (const scenario of ['sourceMissing', 'sourceNoState', 'sourceStale', 'sourceNotAck', 'sourceWrongType']) {
            const { objects, states, reader } = fixture();
            if (scenario === 'sourceMissing') {
                objects.delete(owner);
            } else if (scenario === 'sourceNoState') {
                states.delete(owner);
            } else if (scenario === 'sourceStale') {
                states.set(owner, { val: 'echoOther', ack: true });
            } else if (scenario === 'sourceNotAck') {
                states.set(owner, { val: 'echo', ack: false });
            } else {
                objects.set(owner, { type: 'device' });
            }
            deepStrictEqual(await multiroomHealthFindings(relations, reader), [], scenario);
        }
    });

    it('does not warn for a disabled or incompletely projected source', async () => {
        for (const active of [undefined, { val: false, ack: true }, { val: true, ack: false }]) {
            const { states, reader } = fixture();
            if (active) {
                states.set(ACTIVE, active);
            } else {
                states.delete(ACTIVE);
            }
            deepStrictEqual(await multiroomHealthFindings(relations, reader), []);
        }
        const { objects, reader } = fixture();
        objects.delete(parent);
        deepStrictEqual(await multiroomHealthFindings(relations, reader), []);
    });

    it('reports each corrupt projected target only once even with many source links', async () => {
        const { reader } = fixture();
        strictEqual((await multiroomHealthFindings([...relations, ...relations], reader)).length, 1);
    });

    it('ignores a root repaired during the scan', async () => {
        const { reader } = fixture();
        let reads = 0;
        const repaired = {
            ...reader,
            object: async (id: string) => (id === target && ++reads === 2 ? { type: 'device' } : reader.object(id)),
        };
        deepStrictEqual(await multiroomHealthFindings(relations, repaired), []);
    });

    it('does not misinterpret failed local reads as missing objects and stops when cancelled', async () => {
        const { reader } = fixture();
        deepStrictEqual(
            await multiroomHealthFindings(relations, {
                ...reader,
                object: () => Promise.reject(new Error('test database failure')),
            }),
            [],
        );
        const controller = new AbortController();
        controller.abort();
        deepStrictEqual(await multiroomHealthFindings(relations, reader, controller.signal), []);
    });
});
