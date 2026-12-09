// Ids are read by their tail: in a narrow column the end tells two rows apart
// better than the head, and the full value stays in the title attribute.
export const shortId = (id: string, length = 8): string => `…${id.slice(-length)}`;

// The admin endpoints take exact UUIDs, so "looks like one" is decided once.
export const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
