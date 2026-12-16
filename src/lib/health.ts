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
    /** When Amazon issued the tokens of the login (ms); `undefined` if not known */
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
        ru: 'Учётные записи Amazon, в которые нужно войти',
        pt: 'Contas Amazon que precisam de início de sessão',
        nl: 'Amazon-accounts die een aanmelding nodig hebben',
        fr: 'Comptes Amazon qui nécessitent une connexion',
        it: "Account Amazon che richiedono l'accesso",
        es: 'Cuentas de Amazon que necesitan iniciar sesión',
        pl: 'Konta Amazon wymagające zalogowania',
        uk: 'Облікові записи Amazon, у які потрібно увійти',
        'zh-cn': '需要登录的亚马逊账户',
    },
    loginRequired: {
        en: 'alexa2 is not logged in to Amazon. Log in to the Amazon account once on the login page of the adapter',
        de: 'alexa2 ist nicht bei Amazon angemeldet. Einmal auf der Anmeldeseite des Adapters im Amazon-Konto anmelden',
        ru: 'alexa2 не вошёл в Amazon. Войдите один раз в учётную запись Amazon на странице входа адаптера',
        pt: 'O alexa2 não tem sessão iniciada na Amazon. Inicie sessão uma vez na conta Amazon na página de início de sessão do adaptador',
        nl: 'alexa2 is niet aangemeld bij Amazon. Meld u eenmalig aan bij het Amazon-account op de aanmeldpagina van de adapter',
        fr: "alexa2 n'est pas connecté à Amazon. Connectez-vous une fois au compte Amazon sur la page de connexion de l'adaptateur",
        it: "alexa2 non ha effettuato l'accesso ad Amazon. Accedi una volta all'account Amazon dalla pagina di accesso dell'adattatore",
        es: 'alexa2 no ha iniciado sesión en Amazon. Inicie sesión una vez en la cuenta de Amazon en la página de inicio de sesión del adaptador',
        pl: 'alexa2 nie jest zalogowany do Amazon. Zaloguj się raz do konta Amazon na stronie logowania adaptera',
        uk: 'alexa2 не увійшов до Amazon. Увійдіть один раз в обліковий запис Amazon на сторінці входу адаптера',
        'zh-cn': 'alexa2 未登录亚马逊。请在适配器的登录页面上登录一次亚马逊账户',
    },
    noCsrfTitle: {
        en: 'Amazon cookies without a CSRF token',
        de: 'Amazon-Cookies ohne CSRF-Token',
        ru: 'Cookie Amazon без токена CSRF',
        pt: 'Cookies da Amazon sem token CSRF',
        nl: 'Amazon-cookies zonder CSRF-token',
        fr: 'Cookies Amazon sans jeton CSRF',
        it: 'Cookie Amazon senza token CSRF',
        es: 'Cookies de Amazon sin token CSRF',
        pl: 'Ciasteczka Amazon bez tokenu CSRF',
        uk: 'Cookie Amazon без токена CSRF',
        'zh-cn': '没有 CSRF 令牌的亚马逊 Cookie',
    },
    noCsrf: {
        en: 'The Amazon cookie of alexa2 contains no CSRF token, so the adapter cannot connect. Select "Reset Amazon Cookies" in the settings and log in again',
        de: 'Das Amazon-Cookie von alexa2 enthält kein CSRF-Token, daher kann sich der Adapter nicht verbinden. In den Einstellungen "Amazon-Cookies zurücksetzen" wählen und neu anmelden',
        ru: 'Cookie Amazon адаптера alexa2 не содержит токена CSRF, поэтому адаптер не может подключиться. Выберите в настройках «Сброс Amazon Cookies» и войдите заново',
        pt: 'O cookie da Amazon do alexa2 não contém token CSRF, por isso o adaptador não consegue ligar-se. Escolha "Redefinir cookies da Amazon" nas definições e inicie sessão de novo',
        nl: 'De Amazon-cookie van alexa2 bevat geen CSRF-token, daarom kan de adapter geen verbinding maken. Kies "Reset Amazon-cookies" in de instellingen en meld u opnieuw aan',
        fr: "Le cookie Amazon d'alexa2 ne contient pas de jeton CSRF, l'adaptateur ne peut donc pas se connecter. Choisissez « Réinitialiser les cookies Amazon » dans les paramètres et reconnectez-vous",
        it: 'Il cookie Amazon di alexa2 non contiene un token CSRF, quindi l\'adattatore non può connettersi. Scegli "Reimposta i cookie Amazon" nelle impostazioni e accedi di nuovo',
        es: 'La cookie de Amazon de alexa2 no contiene ningún token CSRF, por lo que el adaptador no puede conectarse. Elija "Restablecer las cookies de Amazon" en la configuración e inicie sesión de nuevo',
        pl: 'Ciasteczko Amazon adaptera alexa2 nie zawiera tokenu CSRF, więc adapter nie może się połączyć. Wybierz w ustawieniach „Zresetuj ciasteczka Amazon” i zaloguj się ponownie',
        uk: 'Cookie Amazon адаптера alexa2 не містить токена CSRF, тому адаптер не може підключитися. Виберіть у налаштуваннях «Скинути файли cookie Amazon» і увійдіть знову',
        'zh-cn':
            'alexa2 的亚马逊 Cookie 不包含 CSRF 令牌，因此适配器无法连接。请在设置中选择“重置Amazon Cookies”并重新登录',
    },
    cookieStaleTitle: {
        en: 'Amazon logins that are no longer renewed',
        de: 'Amazon-Anmeldungen, die nicht mehr erneuert werden',
        ru: 'Входы в Amazon, которые больше не обновляются',
        pt: 'Sessões Amazon que já não são renovadas',
        nl: 'Amazon-aanmeldingen die niet meer worden vernieuwd',
        fr: 'Connexions Amazon qui ne sont plus renouvelées',
        it: 'Accessi Amazon che non vengono più rinnovati',
        es: 'Sesiones de Amazon que ya no se renuevan',
        pl: 'Logowania Amazon, które nie są już odnawiane',
        uk: 'Входи в Amazon, які більше не оновлюються',
        'zh-cn': '不再续期的亚马逊登录',
    },
    cookieStale: {
        en: 'The login of alexa2 to Amazon was last renewed on %s: the automatic renewal fails. Amazon may soon require a new login',
        de: 'Die Anmeldung von alexa2 bei Amazon wurde zuletzt am %s erneuert: die automatische Erneuerung schlägt fehl. Amazon kann bald eine neue Anmeldung verlangen',
        ru: 'Вход alexa2 в Amazon последний раз обновлялся %s: автоматическое обновление не работает. Скоро Amazon может потребовать войти заново',
        pt: 'O início de sessão do alexa2 na Amazon foi renovado pela última vez em %s: a renovação automática falha. A Amazon pode em breve exigir um novo início de sessão',
        nl: 'De aanmelding van alexa2 bij Amazon is voor het laatst vernieuwd op %s: de automatische vernieuwing mislukt. Amazon kan binnenkort een nieuwe aanmelding vragen',
        fr: "La connexion d'alexa2 à Amazon a été renouvelée pour la dernière fois le %s : le renouvellement automatique échoue. Amazon pourrait bientôt exiger une nouvelle connexion",
        it: "L'accesso di alexa2 ad Amazon è stato rinnovato l'ultima volta il %s: il rinnovo automatico non riesce. Amazon potrebbe presto richiedere un nuovo accesso",
        es: 'El inicio de sesión de alexa2 en Amazon se renovó por última vez el %s: la renovación automática falla. Amazon puede exigir pronto un nuevo inicio de sesión',
        pl: 'Logowanie alexa2 do Amazon zostało ostatnio odnowione %s: automatyczne odnawianie się nie udaje. Amazon może wkrótce wymagać ponownego zalogowania',
        uk: 'Вхід alexa2 до Amazon востаннє оновлювався %s: автоматичне оновлення не вдається. Незабаром Amazon може вимагати нового входу',
        'zh-cn': 'alexa2 的亚马逊登录上次续期于 %s：自动续期失败。亚马逊可能很快会要求重新登录',
    },
};

/**
 * A text in all languages, with the date in the format of each language
 *
 * @param texts the text with `%s` for the date
 * @param date the date
 */
function withDate(texts: Texts, date: Date): Texts {
    const result = {} as Texts;
    for (const lang of LANGUAGES) {
        let day: string;
        try {
            day = date.toLocaleDateString(lang === 'zh-cn' ? 'zh-CN' : lang, { timeZone: 'UTC' });
        } catch {
            day = date.toISOString().substring(0, 10);
        }
        result[lang] = texts[lang].replace('%s', day);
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
