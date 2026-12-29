import type { HealthFinding } from './health';

/**
 * Only this adapter knows which Amazon devices are actually projected into the local object tree.
 * Multiroom memberships originate in Amazon's runtime inventory, not in ioBroker configuration.
 * Never reinterpret an unprojected serial number, a stale CSV state or voice history as a missing ID.
 */
interface MultiroomDevice {
    serialNumber: string;
    _name?: string;
    ignore?: boolean;
    isMultiroomDevice?: boolean;
    clusterMembers?: readonly string[];
    isMultiroomMember?: boolean;
    parentClusters?: readonly string[];
}

interface ProjectedObject {
    type?: ioBroker.ObjectType;
}

interface MultiroomRelation {
    id: string;
    serial: string;
    owner: string;
    ownerName: string;
    sourceId: string;
    field: 'multiroomMembers' | 'multiroomParents';
}

interface StateUsage {
    id: string;
    where: string[];
    objectId: string;
    link: string;
    runtime: true;
    expectedTypes: ['device'];
}

interface StateUsagesAnswer {
    version: 1;
    usages: StateUsage[];
    error?: string;
}

type Texts = HealthFinding['title'];
type Language = keyof Texts;
const MEMBERS: Texts = {
    en: 'Multiroom members',
    de: 'Multiroom-Mitglieder',
    ru: 'Участники мультирум',
    pt: 'Membros multiroom',
    nl: 'Multiroom-leden',
    fr: 'Membres multiroom',
    it: 'Membri multiroom',
    es: 'Miembros multiroom',
    pl: 'Członkowie multiroom',
    uk: 'Учасники мультирум',
    'zh-cn': '多房间组成员',
};
const PARENTS: Texts = {
    en: 'Multiroom groups',
    de: 'Multiroom-Gruppen',
    ru: 'Группы мультирум',
    pt: 'Grupos multiroom',
    nl: 'Multiroom-groepen',
    fr: 'Groupes multiroom',
    it: 'Gruppi multiroom',
    es: 'Grupos multiroom',
    pl: 'Grupy multiroom',
    uk: 'Групи мультирум',
    'zh-cn': '多房间组',
};
const FINDING_TITLE: Texts = {
    en: 'Incomplete local Echo device objects in multiroom groups',
    de: 'Unvollständige lokale Echo-Geräteobjekte in Multiroom-Gruppen',
    ru: 'Неполные локальные объекты Echo в группах мультирум',
    pt: 'Objetos locais Echo incompletos em grupos multiroom',
    nl: 'Onvolledige lokale Echo-apparaatobjecten in multiroom-groepen',
    fr: 'Objets locaux Echo incomplets dans les groupes multiroom',
    it: 'Oggetti Echo locali incompleti nei gruppi multiroom',
    es: 'Objetos locales Echo incompletos en grupos multiroom',
    pl: 'Niekompletne lokalne obiekty Echo w grupach multiroom',
    uk: 'Неповні локальні об’єкти Echo у групах мультирум',
    'zh-cn': '多房间组中的本地 Echo 设备对象不完整',
};
const FINDING_MESSAGE: Texts = {
    en: 'A current local multiroom reference points to %s, but its device object is missing or has the wrong object type. Check the object tree.',
    de: 'Eine aktuelle lokale Multiroom-Referenz zeigt auf %s, aber das Geräteobjekt fehlt oder hat den falschen Objekttyp. Bitte den Objektbaum prüfen.',
    ru: 'Текущая локальная ссылка мультирум указывает на %s, но объект устройства отсутствует или имеет неверный тип. Проверьте дерево объектов.',
    pt: 'Uma referência multiroom local atual aponta para %s, mas o objeto do dispositivo está em falta ou tem o tipo errado. Verifique a árvore de objetos.',
    nl: 'Een actuele lokale multiroom-verwijzing wijst naar %s, maar het apparaatobject ontbreekt of heeft het verkeerde type. Controleer de objectstructuur.',
    fr: 'Une référence multiroom locale actuelle pointe vers %s, mais son objet appareil manque ou est du mauvais type. Vérifiez l’arbre des objets.',
    it: 'Un riferimento multiroom locale attuale punta a %s, ma il suo oggetto dispositivo manca o ha un tipo errato. Controllare l’albero degli oggetti.',
    es: 'Una referencia multiroom local actual apunta a %s, pero el objeto del dispositivo falta o es del tipo incorrecto. Comprueba el árbol de objetos.',
    pl: 'Aktualne lokalne odwołanie multiroom prowadzi do %s, lecz brakuje obiektu urządzenia lub ma on niewłaściwy typ. Sprawdź drzewo obiektów.',
    uk: 'Поточне локальне посилання мультирум вказує на %s, але об’єкт пристрою відсутній або має неправильний тип. Перевірте дерево об’єктів.',
    'zh-cn': '当前本地多房间引用指向 %s，但设备对象不存在或对象类型错误。请检查对象树。',
};

const SERIAL_SHAPE = /^[A-Za-z0-9_-]{1,64}$/;

function objectLink(id: string): string {
    return `#tab-objects/select/${encodeURIComponent(id)}`;
}

/**
 * Collect relationships from the current inventory, but only where both endpoints were actually projected and
 * the adapter currently expects the relationship state. The projection cache is NOT a database inventory.
 */
export function multiroomRelations(
    namespace: string,
    devices: readonly MultiroomDevice[],
    projected: Record<string, ProjectedObject | undefined>,
): MultiroomRelation[] {
    const local = new Map<string, MultiroomDevice>();
    for (const device of devices) {
        const serial = device.serialNumber;
        const id = `Echo-Devices.${serial}`;
        if (
            typeof serial === 'string' &&
            SERIAL_SHAPE.test(serial) &&
            !device.ignore &&
            projected[id]?.type === 'device' &&
            projected[`${id}.Info.serialNumber`]?.type === 'state'
        ) {
            local.set(serial, device);
        }
    }

    const relations: MultiroomRelation[] = [];
    for (const [owner, device] of local) {
        const add = (field: MultiroomRelation['field'], members: readonly string[] | undefined): void => {
            const sourceId = `Echo-Devices.${owner}.Info.${field}`;
            if (!Array.isArray(members) || projected[sourceId]?.type !== 'state') {
                return;
            }
            for (const serial of new Set(members)) {
                if (serial === owner || !local.has(serial)) {
                    continue;
                }
                relations.push({
                    id: `${namespace}.Echo-Devices.${serial}`,
                    serial,
                    owner,
                    ownerName: device._name || owner,
                    sourceId: `${namespace}.${sourceId}`,
                    field,
                });
            }
        };
        if (device.isMultiroomDevice === true) {
            add('multiroomMembers', device.clusterMembers);
        }
        if (device.isMultiroomMember === true) {
            add('multiroomParents', device.parentClusters);
        }
    }
    return relations;
}

/** ioBroker's version-1 getStateUsages contract; runtime usages must not become generic missing-reference errors. */
export function multiroomStateUsages(relations: readonly MultiroomRelation[], request: unknown): StateUsagesAnswer {
    const { ids, lang } = (request || {}) as { ids?: unknown; lang?: unknown };
    if (ids != null && (!Array.isArray(ids) || !ids.every(id => typeof id === 'string'))) {
        return { version: 1, usages: [], error: 'Invalid ids in request' };
    }
    const requested = ids == null ? null : new Set(ids);
    const language: Language = typeof lang === 'string' && Object.hasOwn(MEMBERS, lang) ? (lang as Language) : 'en';
    return {
        version: 1,
        usages: relations
            .filter(relation => !requested || requested.has(relation.id))
            .map(relation => ({
                id: relation.id,
                where: [
                    'Echo-Devices',
                    relation.ownerName,
                    (relation.field === 'multiroomMembers' ? MEMBERS : PARENTS)[language],
                ],
                objectId: relation.sourceId,
                link: objectLink(relation.sourceId),
                runtime: true,
                expectedTypes: ['device'],
            })),
    };
}

interface LocalObjects {
    object: (id: string) => Promise<{ type: string } | null | undefined>;
    state: (id: string) => Promise<Pick<ioBroker.State, 'val' | 'ack'> | null | undefined>;
}

/**
 * The in-memory projection only proves local intent. Confirm any suspected missing/wrong root against
 * a real, acknowledged serial state and the persisted source relationship, which must still agree with
 * the current Amazon inventory. Unknown or unreadable objects/states are not evidence of corruption.
 */
export async function multiroomHealthFindings(
    relations: readonly MultiroomRelation[],
    local: LocalObjects,
    signal?: AbortSignal,
): Promise<HealthFinding[]> {
    const byId = new Map<string, MultiroomRelation[]>();
    for (const relation of relations) {
        const entries = byId.get(relation.id) || [];
        entries.push(relation);
        byId.set(relation.id, entries);
    }
    const check = async ([id, entries]: [string, MultiroomRelation[]]): Promise<HealthFinding | undefined> => {
        try {
            const root = await local.object(id);
            if (signal?.aborted || root?.type === 'device') {
                return;
            }
            const serialId = `${id}.Info.serialNumber`;
            const [serialObject, serialState] = await Promise.all([local.object(serialId), local.state(serialId)]);
            if (
                signal?.aborted ||
                serialObject?.type !== 'state' ||
                !serialState?.ack ||
                serialState.val !== entries[0].serial
            ) {
                return;
            }
            // A source deleted from the object tree or a stale stored membership is not sufficient.
            for (const relation of entries) {
                if (signal?.aborted) {
                    return;
                }
                const ownerId = relation.sourceId.slice(0, -`.Info.${relation.field}`.length);
                const activeFlag = relation.field === 'multiroomMembers' ? 'isMultiroomDevice' : 'isMultiroomMember';
                const [ownerObject, sourceObject, sourceState, activeState] = await Promise.all([
                    local.object(ownerId),
                    local.object(relation.sourceId),
                    local.state(relation.sourceId),
                    local.state(`${ownerId}.Info.${activeFlag}`),
                ]);
                if (
                    signal?.aborted ||
                    ownerObject?.type !== 'device' ||
                    sourceObject?.type !== 'state' ||
                    !activeState?.ack ||
                    activeState.val !== true ||
                    !sourceState?.ack ||
                    typeof sourceState.val !== 'string' ||
                    !sourceState.val.split(',').some(serial => serial.trim() === relation.serial)
                ) {
                    continue;
                }
                // Check the root again, because the adapter may have recreated it while we checked.
                const currentRoot = await local.object(id);
                if (signal?.aborted || currentRoot?.type === 'device') {
                    return;
                }
                const message = {} as Texts;
                for (const lang of Object.keys(FINDING_MESSAGE) as Language[]) {
                    message[lang] = FINDING_MESSAGE[lang].replace('%s', id);
                }
                return {
                    check: 'multiroomProjection',
                    severity: 'warning',
                    lens: 'config',
                    subject: id,
                    title: FINDING_TITLE,
                    message,
                    link: objectLink(serialId),
                };
            }
        } catch {
            // Database failure/timeout is not proof of a missing device.
        }
    };

    // Do not dispatch thousands of simultaneous requests to the local objects database.
    const findings: HealthFinding[] = [];
    const targets = [...byId.entries()];
    for (let offset = 0; offset < targets.length && findings.length < 20 && !signal?.aborted; offset += 8) {
        const results = await Promise.all(targets.slice(offset, offset + 8).map(check));
        findings.push(...results.filter((result): result is HealthFinding => result !== undefined));
    }
    return signal?.aborted ? [] : findings.slice(0, 20);
}
