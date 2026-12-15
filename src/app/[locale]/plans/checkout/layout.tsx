import { getTranslations } from 'next-intl/server';
import { resolveLocale } from '@/i18n/routing';

// Private checkout: not indexed and no canonical of its own.
export async function generateMetadata({
  params,
}: {
  params: Promise<{ locale: string }>;
}) {
  const { locale: requested } = await params;
  const locale = resolveLocale(requested);
  const t = await getTranslations({ locale, namespace: 'PlansPage' });
  return {
    title: t('meta.checkoutTitle'),
    alternates: {},
    robots: { index: false, follow: false },
  };
}

export default function CheckoutLayout({ children }: { children: React.ReactNode }) {
  return children;
}
