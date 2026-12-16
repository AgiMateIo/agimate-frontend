// Which on-site window sent a visitor into the plans → checkout funnel.
// Carried through the funnel in `?from=`: `/plans`, checkout and the post-login `next`.
export const PURCHASE_ENTRIES = [
  'landing',
  'catalog',
  'docs',
  'business',
  'site',
  'chat_quota',
  'direct',
] as const;

export type PurchaseEntry = (typeof PURCHASE_ENTRIES)[number];

export function isPurchaseEntry(value: string | null | undefined): value is PurchaseEntry {
  return !!value && (PURCHASE_ENTRIES as readonly string[]).includes(value);
}

export function resolvePurchaseEntry(value: string | null | undefined): PurchaseEntry {
  return isPurchaseEntry(value) ? value : 'direct';
}

// The public page whose header link brought the visitor to /plans.
export function purchaseEntryForPath(pathname: string): PurchaseEntry {
  if (pathname === '/') return 'landing';
  if (pathname.startsWith('/catalog')) return 'catalog';
  if (pathname.startsWith('/docs')) return 'docs';
  if (pathname.startsWith('/business')) return 'business';
  return 'site';
}

// Entry encoded inside `/login?next=/plans/checkout?...&from=...`.
export function entryFromCheckoutNext(next: string | null | undefined): PurchaseEntry | null {
  if (!next || !next.startsWith('/plans/checkout')) return null;
  const queryStart = next.indexOf('?');
  if (queryStart === -1) return null;
  const from = new URLSearchParams(next.slice(queryStart + 1)).get('from');
  return isPurchaseEntry(from) ? from : null;
}
