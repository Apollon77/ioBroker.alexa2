/**
 * What alexa2 reports to the system health of admin (message `getHealth`, `common.supportedMessages.health`): what
 * only the adapter knows about its login to Amazon. A finding is a condition, not an event: it is reported as long as
 * it is true, and admin drops it when it is no longer reported.
 */

type Languages = 'en' | 'de' | 'ru' | 'pt' | 'nl' | 'fr' | 'it' | 'es' | 'pl' | 'uk' | 'zh-cn';
type Texts = Record<Languages, string>;

/** One finding, as admin wants it */
export interface HealthFinding {
    check: string;
    severity: 'error' | 'warning' | 'info';
    lens?: 'running' | 'config' | 'devices' | 'security' | 'recovery' | 'tidy';
    subject?: string;
    title: Texts;
    message: Texts;
    link?: string;
}

/** What the adapter knows, see {@link healthFindings} */
export interface HealthInput {
    /** The address of the login proxy while Amazon wants a login, else `null` */
    proxyUrl: string | null;
    /** The cookie has no CSRF token: the adapter does not connect until the settings change */
    noCsrf: boolean;
    /** When alexa-cookie2 received the tokens of the login (ms, local clock); `undefined` if not known */
    tokenDate: number | undefined;
    /** How often alexa-remote2 renews the login (ms), 0 if never */
    refreshInterval: number;
}

/** The interval alexa-remote2 renews the login with, if `cookieRefreshInterval` is not set (as by this adapter) */
export const DEFAULT_REFRESH_INTERVAL = 4 * 24 * 3_600_000;

const LANGUAGES: Languages[] = ['en', 'de', 'ru', 'pt', 'nl', 'fr', 'it', 'es', 'pl', 'uk', 'zh-cn'];

const TEXTS: Record<string, Texts> = {
    loginRequiredTitle: {
        en: 'Amazon accounts that need a login',
        de: 'Amazon-Konten, die eine Anmeldung brauchen',
        ru: 'Учётные записи Amazon, требующие входа',
        pt: 'Contas da Amazon que precisam de login',
        nl: 'Amazon-accounts die een login nodig hebben',
        fr: 'Comptes Amazon qui nécessitent une identification',
        it: 'Account Amazon che richiedono un login',
        es: 'Cuentas de Amazon que necesitan un inicio de sesión',
        pl: 'Konta Amazon wymagające zalogowania',
        uk: 'Облікові записи Amazon, що потребують входу',
        'zh-cn': '需要登录的 Amazon 账户',
    },
    loginRequired: {
        en: 'alexa2 is not logged in to Amazon. Log in to the Amazon account once on the login page of the adapter',
        de: 'alexa2 ist nicht bei Amazon angemeldet. Einmal auf der Anmeldeseite des Adapters im Amazon-Konto anmelden',
        ru: 'alexa2 не вошёл в Amazon. Нужно один раз войти в учётную запись Amazon на странице входа адаптера',
        pt: 'O alexa2 não fez login na Amazon. Faça login uma vez na conta da Amazon pela página de login do adaptador',
        nl: 'alexa2 is niet ingelogd bij Amazon. Log eenmalig in bij het Amazon-account op de inlogpagina van de adapter',
        fr: "alexa2 n'est pas identifié auprès d'Amazon. S'identifier une fois avec le compte Amazon sur la page d'identification de l'adaptateur",
        it: "alexa2 non ha effettuato il login ad Amazon. Accedere una volta all'account Amazon dalla pagina di login dell'adattatore",
        es: 'alexa2 no ha iniciado sesión en Amazon. Iniciar sesión una vez con la cuenta de Amazon en la página de inicio de sesión del adaptador',
        pl: 'alexa2 nie jest zalogowany w Amazon. Należy jednorazowo zalogować się na konto Amazon na stronie logowania adaptera',
        uk: 'alexa2 не ввійшов в Amazon. Потрібно один раз увійти в обліковий запис Amazon на сторінці входу адаптера',
        'zh-cn': 'alexa2 未登录 Amazon。请在适配器的登录页面上登录一次 Amazon 账户',
    },
    noCsrfTitle: {
        en: 'Amazon cookies without a CSRF token',
        de: 'Amazon-Cookies ohne CSRF-Token',
        ru: 'Cookie Amazon без CSRF-токена',
        pt: 'Cookies da Amazon sem token CSRF',
        nl: 'Amazon-cookies zonder CSRF-token',
        fr: 'Cookies Amazon sans jeton CSRF',
        it: 'Cookie Amazon senza token CSRF',
        es: 'Cookies de Amazon sin token CSRF',
        pl: 'Pliki cookie Amazon bez tokenu CSRF',
        uk: 'Cookie Amazon без CSRF-токена',
        'zh-cn': '没有 CSRF 令牌的 Amazon Cookie',
    },
    noCsrf: {
        en: 'The Amazon cookie of alexa2 contains no CSRF token, so the adapter cannot connect. Check "Reset Amazon Cookies" in the instance settings, save and log in again',
        de: 'Das Amazon-Cookie von alexa2 enthält kein CSRF-Token, daher kann sich der Adapter nicht verbinden. In den Instanzeinstellungen „Amazon-Cookies zurücksetzen“ aktivieren, speichern und neu anmelden',
        ru: 'Cookie Amazon у alexa2 не содержит CSRF-токена, поэтому адаптер не может подключиться. В настройках экземпляра отметить «Сбросить cookie Amazon», сохранить и войти заново',
        pt: 'O cookie da Amazon do alexa2 não contém token CSRF, por isso o adaptador não consegue se conectar. Marque "Redefinir cookies da Amazon" nas configurações da instância, salve e faça login novamente',
        nl: 'De Amazon-cookie van alexa2 bevat geen CSRF-token, daarom kan de adapter geen verbinding maken. Schakel "Amazon-cookies resetten" in de instantie-instellingen in, sla op en log opnieuw in',
        fr: "Le cookie Amazon d'alexa2 ne contient pas de jeton CSRF, l'adaptateur ne peut donc pas se connecter. Cocher « Réinitialiser les cookies Amazon » dans les paramètres de l'instance, enregistrer et s'identifier à nouveau",
        it: 'Il cookie Amazon di alexa2 non contiene un token CSRF, quindi l\'adattatore non può connettersi. Attivare "Reimposta i cookie Amazon" nelle impostazioni dell\'istanza, salvare e accedere di nuovo',
        es: 'La cookie de Amazon de alexa2 no contiene ningún token CSRF, por lo que el adaptador no puede conectarse. Marcar "Restablecer las cookies de Amazon" en la configuración de la instancia, guardar e iniciar sesión de nuevo',
        pl: 'Plik cookie Amazon instancji alexa2 nie zawiera tokenu CSRF, dlatego adapter nie może się połączyć. W ustawieniach instancji zaznaczyć „Resetuj pliki cookie Amazon”, zapisać i zalogować się ponownie',
        uk: 'Cookie Amazon у alexa2 не містить CSRF-токена, тому адаптер не може підключитися. У налаштуваннях екземпляра позначити «Скинути cookie Amazon», зберегти й увійти знову',
        'zh-cn':
            'alexa2 的 Amazon Cookie 不包含 CSRF 令牌，因此适配器无法连接。请在实例设定中勾选“重置 Amazon Cookie”，保存后重新登录',
    },
    cookieStaleTitle: {
        en: 'Amazon logins that are no longer renewed',
        de: 'Amazon-Anmeldungen, die nicht mehr erneuert werden',
        ru: 'Входы в Amazon, которые больше не обновляются',
        pt: 'Logins da Amazon que não são mais renovados',
        nl: 'Amazon-logins die niet meer worden vernieuwd',
        fr: 'Identifications Amazon qui ne sont plus renouvelées',
        it: 'Login Amazon che non vengono più rinnovati',
        es: 'Inicios de sesión de Amazon que ya no se renuevan',
        pl: 'Logowania Amazon, które nie są już odnawiane',
        uk: 'Входи в Amazon, які більше не оновлюються',
        'zh-cn': '不再续期的 Amazon 登录',
    },
    cookieStale: {
        en: 'The login of alexa2 to Amazon was last renewed on %s: the automatic renewal fails. Amazon may soon require a new login',
        de: 'Die Anmeldung von alexa2 bei Amazon wurde zuletzt am %s erneuert: Die automatische Erneuerung schlägt fehl. Amazon kann bald eine neue Anmeldung verlangen',
        ru: 'Вход alexa2 в Amazon последний раз обновлялся %s: автоматическое обновление не удаётся. Amazon может вскоре потребовать новый вход',
        pt: 'O login do alexa2 na Amazon foi renovado pela última vez em %s: a renovação automática falha. A Amazon pode exigir um novo login em breve',
        nl: 'De login van alexa2 bij Amazon is voor het laatst vernieuwd op %s: de automatische vernieuwing mislukt. Amazon kan binnenkort een nieuwe login vereisen',
        fr: "L'identification d'alexa2 auprès d'Amazon a été renouvelée pour la dernière fois le %s : le renouvellement automatique échoue. Amazon pourrait bientôt exiger une nouvelle identification",
        it: "Il login di alexa2 ad Amazon è stato rinnovato l'ultima volta il %s: il rinnovo automatico non riesce. Amazon potrebbe presto richiedere un nuovo login",
        es: 'El inicio de sesión de alexa2 en Amazon se renovó por última vez el %s: la renovación automática falla. Amazon podría pedir pronto un nuevo inicio de sesión',
        pl: 'Logowanie alexa2 w Amazon zostało ostatnio odnowione %s: automatyczne odnawianie się nie udaje. Amazon może wkrótce wymagać ponownego zalogowania',
        uk: 'Вхід alexa2 в Amazon востаннє оновлювався %s: автоматичне оновлення не вдається. Amazon може незабаром вимагати новий вхід',
        'zh-cn': 'alexa2 在 Amazon 的登录最后一次续期于 %s：自动续期失败。Amazon 可能很快要求重新登录',
    },
};

/**
 * A text in all languages, with the date in the format of each language, in the time zone of the host like the status
 * line of the settings
 *
 * @param texts the text with `%s` for the date
 * @param date the date
 */
function withDate(texts: Texts, date: Date): Texts {
    const result = {} as Texts;
    for (const lang of LANGUAGES) {
        result[lang] = texts[lang].replace('%s', date.toLocaleDateString(lang === 'zh-cn' ? 'zh-CN' : lang));
    }
    return result;
}

/**
 * The findings of the adapter now
 *
 * @param input what the adapter knows
 * @param now the current time, in ms
 */
export function healthFindings(input: HealthInput, now: number = Date.now()): HealthFinding[] {
    if (input.proxyUrl !== null) {
        // the login page of the proxy, if it is an address the browser can open; else the settings, which show it
        return [
            {
                check: 'loginRequired',
                severity: 'error',
                lens: 'config',
                title: TEXTS.loginRequiredTitle,
                message: TEXTS.loginRequired,
                link: /^https?:\/\/[^/]/.test(input.proxyUrl) ? input.proxyUrl : undefined,
            },
        ];
    }
    if (input.noCsrf) {
        return [
            {
                check: 'noCsrf',
                severity: 'error',
                lens: 'config',
                title: TEXTS.noCsrfTitle,
                message: TEXTS.noCsrf,
            },
        ];
    }
    // renewed at every interval: twice the interval without a renewal means that it fails
    if (input.tokenDate && input.refreshInterval > 0 && now - input.tokenDate > 2 * input.refreshInterval) {
        return [
            {
                check: 'cookieStale',
                severity: 'warning',
                lens: 'config',
                title: TEXTS.cookieStaleTitle,
                message: withDate(TEXTS.cookieStale, new Date(input.tokenDate)),
            },
        ];
    }
    return [];
}
