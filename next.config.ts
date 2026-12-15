import { readFileSync } from 'node:fs';
import type { NextConfig } from "next";
import createNextIntlPlugin from 'next-intl/plugin';

const withNextIntl = createNextIntlPlugin('./src/i18n/request.ts');

// package.json is the single source of the app version; it is baked into the
// client bundle at build time so the sidebar can show it.
const { version } = JSON.parse(
    readFileSync(new URL('./package.json', import.meta.url), 'utf8'),
) as { version: string };

const nextConfig: NextConfig = {
    output: 'standalone',
    experimental: {
        agentUpgrade: 'security',
    },
    // Local development is served from the `.lc` hosts, not from localhost, and
    // `next dev` refuses to hand `/_next/*` to anything it wasn't told about.
    // Up to Next 16.0 an unset `allowedDevOrigins` only logged a warning; from
    // 16.3 it answers 403, which blocks every client chunk — the page arrives as
    // server-rendered HTML and then never hydrates. Dev-only: production builds
    // ignore this field.
    allowedDevOrigins: ['agimate.lc', '*.agimate.lc'],
    // `@swc/helpers` exports `./_/*` with a `module-sync` condition pointing at
    // `esm/`, which Node >= 22.10 (the image runs 24) picks for a plain
    // `require`. Next's tracer follows the `default` -> `cjs/` branch instead,
    // so the standalone output ships without `esm/` and `server.js` dies on
    // startup with MODULE_NOT_FOUND — a build that succeeds and an image that
    // will not boot. Force the directory in until the tracer honours the
    // condition.
    outputFileTracingIncludes: {
        '**': [
            'node_modules/.pnpm/@swc+helpers@*/node_modules/@swc/helpers/esm/**',
            // Documentation sources are read at request time by a computed path,
            // which the tracer cannot see. Without this the image builds and then
            // answers 404 for every /docs page. Keyed on '**' rather than the
            // route glob because escaping `[locale]/docs/[[...slug]]` for
            // picomatch is a footgun for a payload measured in kilobytes.
            'content/docs/**/*.md',
        ],
    },
    env: {
        NEXT_PUBLIC_APP_VERSION: version,
    },
    // The consent page of external MCP clients hands out access to an agent:
    // never framed, or an invisible frame over another site collects the clicks.
    async headers() {
        return [
            {
                source: '/:locale(ru|en)/mcp/authorize',
                headers: [
                    { key: 'Content-Security-Policy', value: "frame-ancestors 'none'" },
                    { key: 'X-Frame-Options', value: 'DENY' },
                ],
            },
        ];
    },
    async redirects() {
        return [
            { source: '/dashboard/connectors', destination: '/dashboard/apps', permanent: true },
            { source: '/dashboard/connectors/:id', destination: '/dashboard/apps/:id', permanent: true },
            // The connector pages were renamed once the Android chat app got a page of its own.
            { source: '/android', destination: '/android-connector', permanent: true },
            { source: '/:locale(ru|en)/android', destination: '/:locale/android-connector', permanent: true },
            { source: '/desktop', destination: '/desktop-connector', permanent: true },
            { source: '/:locale(ru|en)/desktop', destination: '/:locale/desktop-connector', permanent: true },
            // Registration lives on the combined /login screen.
            { source: '/register', destination: '/login?mode=register', permanent: true },
            { source: '/:locale(ru|en)/register', destination: '/:locale/login?mode=register', permanent: true },
        ];
    },
};

export default withNextIntl(nextConfig);
