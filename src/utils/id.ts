// Ids are read by their tail: in a narrow column the end tells two rows apart
// better than the head, and the full value stays in the title attribute.
export const shortId = (id: string, length = 8): string => `…${id.slice(-length)}`;
