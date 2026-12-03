'use client';

import { useTranslations } from 'next-intl';
import LandingHeader from '@/components/landing/LandingHeader';
import LandingBackground from '@/components/landing/LandingBackground';
import LandingFooter from '@/components/landing/LandingFooter';
import {
  ArrowTopRightOnSquareIcon,
  ChatBubbleLeftRightIcon,
  ComputerDesktopIcon,
  DevicePhoneMobileIcon,
  RectangleGroupIcon,
  ServerStackIcon,
} from '@heroicons/react/24/outline';

const ORG_URL = 'https://github.com/AgiMateIo';

// The five public repositories of the organisation, in the order a reader
// meets them: the core first, then the dashboard, then the clients.
const REPOS = [
  { key: 'backend', name: 'agimate-backend', icon: ServerStackIcon },
  { key: 'frontend', name: 'agimate-frontend', icon: RectangleGroupIcon },
  { key: 'androidChat', name: 'agimate-chat-android', icon: ChatBubbleLeftRightIcon },
  { key: 'desktopConnector', name: 'connector-desktop', icon: ComputerDesktopIcon },
  { key: 'androidConnector', name: 'connector-android', icon: DevicePhoneMobileIcon },
] as const;

const CARD_CLASS =
  'group flex flex-col rounded-2xl border border-border/50 bg-surface shadow-card p-4 sm:p-6 transition-colors hover:border-accent/30';

export default function AboutPage() {
  const t = useTranslations('AboutPage');

  return (
    <div className="min-h-screen text-foreground">
      <LandingBackground />

      <LandingHeader />

      {/* Hero */}
      <section className="mx-auto max-w-6xl px-4 sm:px-6 pb-12 pt-14 sm:pb-16 sm:pt-16 md:pt-24 text-center">
        <h1 className="text-4xl font-bold leading-tight tracking-tight sm:text-5xl md:text-6xl">
          {t('hero.title')}{' '}
          <span className="bg-gradient-to-r from-accent to-purple-400 bg-clip-text text-transparent">
            {t('hero.titleHighlight')}
          </span>
        </h1>
        <p className="mx-auto mt-6 max-w-2xl text-lg leading-relaxed text-muted">
          {t('hero.subtitle')}
        </p>
      </section>

      {/* Repositories */}
      <section id="repositories" className="mx-auto max-w-6xl px-4 sm:px-6 pb-16 sm:pb-20 md:pb-24">
        <h2 className="mb-4 text-center text-2xl sm:text-3xl font-bold tracking-tight">
          {t('repos.title')}
        </h2>
        <p className="mx-auto mb-8 sm:mb-10 md:mb-14 max-w-xl text-center text-muted">
          {t('repos.subtitle')}
        </p>
        <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
          {REPOS.map(({ key, name, icon: Icon }) => (
            <a
              key={key}
              href={`${ORG_URL}/${name}`}
              target="_blank"
              rel="noopener noreferrer"
              className={CARD_CLASS}
            >
              <div className="mb-3 flex items-center gap-3">
                <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-accent/10 text-accent">
                  <Icon className="h-6 w-6" />
                </div>
                <div className="min-w-0">
                  <h3 className="font-semibold">{t(`repos.items.${key}.role`)}</h3>
                  <p className="truncate font-mono text-xs text-muted">{name}</p>
                </div>
                <ArrowTopRightOnSquareIcon className="ml-auto h-5 w-5 shrink-0 text-muted transition-colors group-hover:text-accent" />
              </div>
              <p className="text-sm leading-relaxed text-muted">
                {t(`repos.items.${key}.description`)}
              </p>
              <span className="mt-4 self-start rounded-full border border-border/60 px-3 py-1 text-xs font-medium text-muted">
                {t(`repos.items.${key}.stack`)}
              </span>
            </a>
          ))}
        </div>

        <a
          href={ORG_URL}
          target="_blank"
          rel="noopener noreferrer"
          className="group mt-8 flex flex-col items-start gap-3 rounded-2xl border border-border/50 bg-surface shadow-card p-4 transition-colors hover:border-accent/30 sm:mt-10 sm:flex-row sm:items-center sm:justify-between sm:p-6"
        >
          <div>
            <h2 className="font-semibold">{t('org.title')}</h2>
            <p className="mt-1 text-sm text-muted">{t('org.description')}</p>
          </div>
          <span className="inline-flex items-center gap-2 text-sm font-medium text-accent">
            {t('org.cta')}
            <ArrowTopRightOnSquareIcon className="h-4 w-4" />
          </span>
        </a>
      </section>

      <LandingFooter />
    </div>
  );
}
