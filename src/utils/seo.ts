import { headers } from 'next/headers';
import { routing } from '@/i18n/routing';

/**
 * The public, indexable pages, as locale-less paths. Single source for the
 * sitemap and for the hreflang sets — a page added here appears in both, a page
 * missing here is one search engines never learn about.
 */
export const PUBLIC_PAGES = [
    // The home page keeps its title and description at the root of `Metadata`;
    // every other page nests them under `meta`, hence the prefix.
    { path: '', namespace: 'Metadata', metaPrefix: '', priority: 1, changeFrequency: 'weekly' },
    // The partner-facing page: linked from the landing header, and the one page
    // an inference provider or an integrator is meant to find by search.
    { path: '/business', namespace: 'BusinessPage', metaPrefix: 'meta.', priority: 0.9, changeFrequency: 'monthly' },
    // Plans: public and indexable, also the link the Telegram bot sends to.
    { path: '/plans', namespace: 'PlansPage', metaPrefix: 'meta.', priority: 0.8, changeFrequency: 'monthly' },
    // The catalog lists; their entity pages come from the API, see sitemap.ts.
    { path: '/catalog/agents', namespace: 'CatalogPage', metaPrefix: 'meta.', priority: 0.9, changeFrequency: 'weekly' },
    { path: '/catalog/skills', namespace: 'CatalogPage.skillsIndex', metaPrefix: 'meta.', priority: 0.8, changeFrequency: 'weekly' },
    { path: '/catalog/connectors', namespace: 'CatalogPage.connectorsIndex', metaPrefix: 'meta.', priority: 0.8, changeFrequency: 'weekly' },
    { path: '/n8n', namespace: 'N8nPage', metaPrefix: 'meta.', priority: 0.8, changeFrequency: 'monthly' },
    { path: '/desktop-connector', namespace: 'DesktopPage', metaPrefix: 'meta.', priority: 0.8, changeFrequency: 'monthly' },
    { path: '/android-chat', namespace: 'AndroidChatPage', metaPrefix: 'meta.', priority: 0.8, changeFrequency: 'monthly' },
    { path: '/android-connector', namespace: 'AndroidPage', metaPrefix: 'meta.', priority: 0.8, changeFrequency: 'monthly' },
    // The page behind "About the project" in the footer: what the platform is
    // and where its public code lives.
    { path: '/about', namespace: 'AboutPage', metaPrefix: 'meta.', priority: 0.6, changeFrequency: 'monthly' },
    { path: '/privacy', namespace: 'Privacy', metaPrefix: 'meta.', priority: 0.3, changeFrequency: 'yearly' },
    { path: '/terms', namespace: 'Terms', metaPrefix: 'meta.', priority: 0.3, changeFrequency: 'yearly' },
] as const satisfies ReadonlyArray<{
    path: string;
    namespace: string;
    metaPrefix: '' | 'meta.';
    priority: number;
    changeFrequency: 'weekly' | 'monthly' | 'yearly';
}>;

/**
 * The one host that owns the canonical URLs, without a scheme or `www.`.
 * Unset on local development, and optional on a deployment that only ever
 * answers on a single hostname.
 */
export const CANONICAL_HOST = process.env.APP_PUBLIC_HOST?.trim().replace(/^www\./, '');

/**
 * Ownership token from Yandex.Webmaster, rendered as `<meta name="yandex-verification">`.
 *
 * Kept in the environment rather than the source: it is not a secret — the tag is
 * public in the HTML — but it belongs to one property, and staging verifying
 * itself as production is exactly the confusion the panel is there to prevent.
 */
export const YANDEX_VERIFICATION = process.env.APP_YANDEX_VERIFICATION?.trim();

/** The hostname this request arrived on, without a port or `www.`. */
export async function getRequestHost(): Promise<string> {
    const requestHeaders = await headers();
    const host = requestHeaders.get('x-forwarded-host') ?? requestHeaders.get('host') ?? '';
    return host.split(':')[0].replace(/^www\./, '');
}

/**
 * Absolute origin for canonical links, hreflang and the sitemap.
 *
 * `APP_PUBLIC_HOST` wins when set, so a request that arrives on `www.` or on a
 * secondary domain still points search engines at the one canonical address.
 * Without it the origin is read off the request, matching how `getApiBaseUrl()`
 * derives the gateway — a deployment needs no build-time configuration.
 */
export async function getSiteOrigin(): Promise<string> {
    if (CANONICAL_HOST) return `https://${CANONICAL_HOST}`;

    const requestHeaders = await headers();
    const host = requestHeaders.get('x-forwarded-host') ?? requestHeaders.get('host') ?? 'localhost:3000';
    const protocol = requestHeaders.get('x-forwarded-proto') ?? (host.startsWith('localhost') ? 'http' : 'https');
    return `${protocol}://${host}`;
}

/**
 * `canonical` + `hreflang` for one public page. Paths stay relative: Next
 * resolves them against the `metadataBase` set in the locale layout.
 *
 * Every locale of a page lists the whole set, itself included — that is what
 * tells a search engine the ru and en versions are translations rather than
 * duplicates. Keys are bare language codes, not the `ru-RU`/`en-US` of
 * `localeMap`: a region suffix would narrow the page to visitors in that
 * country, and the audience is the language, not the country.
 */
export function buildAlternates(locale: string, path: string) {
    return {
        canonical: `/${locale}${path}`,
        languages: {
            ...Object.fromEntries(routing.locales.map((code) => [code, `/${code}${path}`])),
            'x-default': `/${routing.defaultLocale}${path}`,
        },
    };
}
