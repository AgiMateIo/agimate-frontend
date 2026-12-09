'use client';

import { useId, useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { useTranslations } from 'next-intl';
import { useAdminUserQuery, adminUsersListOptions } from '@/queries/admin';
import { useDebouncedValue } from '@/hooks/useDebouncedValue';
import { Input } from '@/components/ui/FormField';
import { UUID_RE } from '@/utils/id';
import type { AdminUserResponse } from '@/types';

const PAGE_SIZE = 8;

// What the directory's `search` can match: an email or a display name. Nothing
// else is printed — a name the list shows but the search cannot find reads as a
// broken search.
const userPrimary = (user: AdminUserResponse): string =>
  user.displayName?.trim() || user.email;
const userSecondary = (user: AdminUserResponse): string | null =>
  user.email !== userPrimary(user) ? user.email : null;

// The person filter of the expenses journal: a name or email searches the admin
// directory, a pasted UUID is taken as is. Only an id ever leaves here.
export function AdminUserFilter({
  value,
  onChange,
}: {
  value: string;
  onChange: (id: string) => void;
}) {
  const t = useTranslations('Expenses');
  const selectedId = UUID_RE.test(value.trim()) ? value.trim() : null;
  const [text, setText] = useState('');
  const [editing, setEditing] = useState(false);
  const [open, setOpen] = useState(false);
  const [active, setActive] = useState(0);
  const listId = useId();

  // A pasted id still resolves to a name: the directory answers one row.
  const { data: selected } = useAdminUserQuery(selectedId ?? '', !!selectedId);
  const selectedLabel = selected ? userPrimary(selected) : (selectedId ?? '');

  const search = useDebouncedValue(text.trim(), 300);
  // The dropdown must never show (or Enter-commit) rows for an older query.
  const settled = search === text.trim();
  const typedUuid = UUID_RE.test(search);
  // An empty search lists the newest accounts, which makes a pick one click.
  const enabled = editing && open && !typedUuid;
  const { data: matches, isFetching } = useQuery({
    ...adminUsersListOptions(search, 'ALL', 0, PAGE_SIZE),
    enabled,
  });
  const results = settled ? (matches?.content ?? []) : [];
  // A shrinking result list must never leave the highlight past its end.
  const activeIndex = Math.min(active, Math.max(results.length - 1, 0));
  const activeOption = open && settled ? results[activeIndex] : undefined;

  const pick = (user: AdminUserResponse) => {
    onChange(user.id);
    setText('');
    setEditing(false);
    setOpen(false);
    // Focus stays in the field otherwise, so a click could not reopen the list.
    if (document.activeElement instanceof HTMLElement) document.activeElement.blur();
  };

  const clear = () => {
    onChange('');
    setText('');
    setEditing(false);
    setOpen(false);
  };

  const handleFocus = () => {
    if (!editing) {
      // Focusing a selection starts a new search rather than editing its label.
      setText('');
      setEditing(true);
    }
    setActive(0);
    setOpen(true);
  };

  const handleChange = (next: string) => {
    setText(next);
    setActive(0);
    setEditing(true);
    if (UUID_RE.test(next.trim())) {
      onChange(next.trim());
      setOpen(false);
    } else {
      setOpen(true);
    }
  };

  const handleKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === 'Escape') {
      setOpen(false);
    } else if (e.key === 'ArrowDown' && editing && results.length > 0) {
      e.preventDefault();
      setOpen(true);
      setActive((index) => Math.min(index + 1, results.length - 1));
    } else if (e.key === 'ArrowUp' && editing && results.length > 0) {
      e.preventDefault();
      setActive((index) => Math.max(index - 1, 0));
    } else if (e.key === 'Enter' && editing && open && settled && results.length > 0) {
      e.preventDefault();
      pick(results[activeIndex]);
    }
  };

  const handleBlur = (e: React.FocusEvent<HTMLDivElement>) => {
    if (e.currentTarget.contains(e.relatedTarget as Node | null)) return;
    setOpen(false);
    // An abandoned search reverts to the selection: the field never shows text
    // that is not the filter and the journal is actually running.
    if (editing) {
      setEditing(false);
      setText('');
    }
  };

  return (
    <div className="flex items-center gap-2" onBlur={handleBlur}>
      <div className="relative flex-1">
        <Input
          role="combobox"
          aria-label={t('userId')}
          aria-expanded={open}
          aria-autocomplete="list"
          aria-controls={open ? listId : undefined}
          aria-activedescendant={
            activeOption ? `${listId}-option-${activeOption.id}` : undefined
          }
          value={editing ? text : selectedLabel}
          title={editing ? undefined : (selectedId ?? undefined)}
          placeholder={t('userSearchPlaceholder')}
          onChange={(e) => handleChange(e.target.value)}
          onFocus={handleFocus}
          onKeyDown={handleKeyDown}
        />
        {open && (
          <div
            id={listId}
            role="listbox"
            aria-label={t('userId')}
            className="absolute inset-x-0 top-full z-20 mt-1 max-h-64 overflow-auto rounded-lg border border-border bg-surface shadow-lg"
          >
            {!settled || (isFetching && results.length === 0) ? (
              <div className="px-3 py-2 text-xs text-muted">{t('userSearching')}</div>
            ) : results.length === 0 ? (
              <div className="px-3 py-2 text-xs text-muted">{t('userSearchEmpty')}</div>
            ) : (
              results.map((user, index) => {
                const secondary = userSecondary(user);
                return (
                  <button
                    key={user.id}
                    id={`${listId}-option-${user.id}`}
                    type="button"
                    role="option"
                    aria-selected={index === activeIndex}
                    // Keeping the input focused lets a click land after mousedown.
                    onMouseDown={(e) => e.preventDefault()}
                    onMouseEnter={() => setActive(index)}
                    onClick={() => pick(user)}
                    className={`flex w-full flex-col items-start px-3 py-2 text-left transition-colors ${
                      index === activeIndex ? 'bg-surface-secondary' : ''
                    }`}
                  >
                    <span className="text-sm text-foreground">{userPrimary(user)}</span>
                    {secondary && <span className="text-[11px] text-muted">{secondary}</span>}
                  </button>
                );
              })
            )}
          </div>
        )}
      </div>

      {selectedId && !editing && (
        <button
          type="button"
          onClick={clear}
          title={t('userClear')}
          aria-label={t('userClear')}
          className="rounded-lg border border-border px-3 py-2.5 text-sm text-muted transition-colors hover:text-foreground"
        >
          ✕
        </button>
      )}
    </div>
  );
}
