import { deepStrictEqual, ok, strictEqual } from 'node:assert';
import { DEFAULT_REFRESH_INTERVAL, healthFindings, type HealthInput } from './health';

const DAY = 24 * 3_600_000;
const NOW = Date.UTC(2026, 11, 16, 12, 0, 0);
const fine: HealthInput = {
    proxyUrl: null,
    noCsrf: false,
    tokenDate: NOW - DAY,
    refreshInterval: DEFAULT_REFRESH_INTERVAL,
};

describe('Findings for the system health of admin', () => {
    it('reports nothing while the login works or its age is not known', () => {
        deepStrictEqual(healthFindings(fine, NOW), []);
        deepStrictEqual(healthFindings({ ...fine, tokenDate: undefined }, NOW), []);
        // renewed every 4 days: 7 days are still in time
        deepStrictEqual(healthFindings({ ...fine, tokenDate: NOW - 7 * DAY }, NOW), []);
        // no automatic renewal: nothing to fail
        deepStrictEqual(healthFindings({ ...fine, tokenDate: NOW - 30 * DAY, refreshInterval: 0 }, NOW), []);
    });

    it('asks for the login on the page of the proxy', () => {
        const [finding] = healthFindings({ ...fine, proxyUrl: 'http://192.168.1.5:3456/' }, NOW);
        strictEqual(finding.check, 'loginRequired');
        strictEqual(finding.severity, 'error');
        strictEqual(finding.lens, 'config');
        strictEqual(finding.link, 'http://192.168.1.5:3456/');
        // not an address: admin links to the settings, which show the login
        strictEqual(healthFindings({ ...fine, proxyUrl: 'Please open the proxy' }, NOW)[0].link, undefined);
    });

    it('reports a cookie without a CSRF token', () => {
        deepStrictEqual(
            healthFindings({ ...fine, noCsrf: true }, NOW).map(f => [f.check, f.severity, f.lens]),
            [['noCsrf', 'error', 'config']],
        );
    });

    it('warns when the login has not been renewed for twice the interval', () => {
        // the day of the host's time zone, like the status line of the settings: tested at both ends of the local day
        for (const [hours, minutes] of [
            [0, 30],
            [23, 30],
        ]) {
            const findings = healthFindings(
                { ...fine, tokenDate: new Date(2026, 11, 6, hours, minutes).getTime() },
                NOW,
            );
            deepStrictEqual(
                findings.map(f => [f.check, f.severity]),
                [['cookieStale', 'warning']],
            );
            ok(findings[0].message.de.includes('am 6.12.2026'), findings[0].message.de);
        }
        // a login that is needed is the one thing to do
        deepStrictEqual(
            healthFindings({ ...fine, proxyUrl: 'http://host:3456/', tokenDate: NOW - 30 * DAY }, NOW).map(
                f => f.check,
            ),
            ['loginRequired'],
        );
    });

    it('has every text in every language', () => {
        const findings = [
            ...healthFindings({ ...fine, proxyUrl: 'http://host:3456/' }, NOW),
            ...healthFindings({ ...fine, noCsrf: true }, NOW),
            ...healthFindings({ ...fine, tokenDate: NOW - 9 * DAY }, NOW),
        ];
        strictEqual(findings.length, 3);
        for (const finding of findings) {
            for (const texts of [finding.title, finding.message]) {
                strictEqual(Object.keys(texts).length, 11);
                ok(Object.values(texts).every(text => text && !text.includes('%s')));
            }
        }
    });
});
