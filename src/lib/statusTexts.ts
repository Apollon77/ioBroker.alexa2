// Texts for the status line in the instance settings (admin/jsonConfig.json -> textSendTo "getStatusInfoText").
// %s is replaced by the backend.

/** Shown while the login proxy is active, %s = proxy URL */
const PROXY_INFO: Record<string, string> = {
    en: 'Please <a href="%s" target="_blank">log in to your Amazon account once</a> to activate the connection of this instance to your Alexa devices.',
    de: 'Bitte <a href="%s" target="_blank">einmalig im Amazon-Konto anmelden</a>, um die Verbindung dieser Instanz zu den Alexa-Geräten zu aktivieren.',
    es: 'Para activar la conexión de esta instancia con los dispositivos Alexa, <a href="%s" target="_blank">iniciar sesión una vez con la cuenta de Amazon</a>.',
    fr: 'Pour activer la connexion de cette instance aux appareils Alexa, <a href="%s" target="_blank">s\'identifier une fois avec le compte Amazon</a>.',
    hu: 'Kattintson a <a href="%s" target="_blank"> címre az Amazon Account belépéshez </a> és az Amazon eszközének aktíválásához.',
    it: 'Per attivare la connessione di questa istanza ai dispositivi Alexa, <a href="%s" target="_blank">accedere una volta all\'account Amazon</a>.',
    nl: '<a href="%s" target="_blank">Log eenmalig in bij het Amazon-account</a> om de verbinding van deze instantie met de Alexa-apparaten te activeren.',
    pl: 'Należy <a href="%s" target="_blank">jednorazowo zalogować się na konto Amazon</a>, aby aktywować połączenie tej instancji z urządzeniami Alexa.',
    pt: '<a href="%s" target="_blank">Faça login uma vez na conta da Amazon</a> para ativar a conexão desta instância com os dispositivos Alexa.',
    ru: 'Чтобы активировать подключение этого экземпляра к устройствам Alexa, необходимо <a href="%s" target="_blank">один раз войти в учётную запись Amazon</a>.',
    uk: 'Щоб активувати підключення цього екземпляра до пристроїв Alexa, потрібно <a href="%s" target="_blank">один раз увійти в обліковий запис Amazon</a>.',
    'zh-cn': '请<a href="%s" target="_blank">登录一次 Amazon 账户</a>，以激活此实例与 Alexa 设备的连接。',
};

/** Shown when the cookie is valid, %s = date of the last cookie update */
const STATUS_INFO: Record<string, string> = {
    en: 'The Amazon cookie is up to date, last renewed on %s',
    de: 'Das Amazon-Cookie ist aktuell, zuletzt erneuert am %s',
    es: 'La cookie de Amazon está actualizada, última renovación el %s',
    fr: 'Le cookie Amazon est à jour, dernier renouvellement le %s',
    hu: 'Az Alexa-sütik naprakészek, utolsó frissítés időpontja: %s',
    it: 'Il cookie Amazon è aggiornato, ultimo rinnovo il %s',
    nl: 'De Amazon-cookie is actueel, voor het laatst vernieuwd op %s',
    pl: 'Plik cookie Amazon jest aktualny, ostatnio odnowiony %s',
    pt: 'O cookie da Amazon está atualizado, renovado pela última vez em %s',
    ru: 'Cookie Amazon актуален, последнее обновление: %s',
    uk: 'Cookie Amazon актуальний, останнє оновлення: %s',
    'zh-cn': 'Amazon Cookie 为最新，最后续期于 %s',
};

function translate(texts: Record<string, string>, lang: string | undefined, value: string): string {
    return (texts[lang || 'en'] || texts.en).replace('%s', value);
}

/**
 * Builds the answer for the "getStatusInfoText" message (JsonConfig textSendTo)
 *
 * @param proxyUrl URL of the login proxy or null if the proxy is not active
 * @param cookieTimestamp formatted date of the last cookie update
 * @param lang language of the admin user
 * @param adapterName adapter name, the icon URL is resolved relative to the admin page, so it must point to adapter/<name>/
 */
export function getStatusInfoText(
    proxyUrl: string | null,
    cookieTimestamp: string | number,
    lang: string | undefined,
    adapterName: string,
): { text: string; icon: string; iconStyle: { width: number; height: number } } {
    if (proxyUrl !== null) {
        return {
            text: translate(PROXY_INFO, lang, proxyUrl),
            icon: `adapter/${adapterName}/warning.png`,
            iconStyle: { width: 60, height: 60 },
        };
    }
    return {
        text: translate(STATUS_INFO, lang, String(cookieTimestamp)),
        icon: `adapter/${adapterName}/info.png`,
        iconStyle: { width: 60, height: 60 },
    };
}
