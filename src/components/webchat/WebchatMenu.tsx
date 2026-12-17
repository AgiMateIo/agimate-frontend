'use client';

import { useTranslations } from 'next-intl';
import {
  Bars3Icon,
  ChatBubbleLeftRightIcon,
  PlusIcon,
} from '@heroicons/react/24/outline';
import { DropdownMenu, type DropdownMenuItem } from '@/components/ui/DropdownMenu';

interface WebchatMenuProps {
  sessionsOpen: boolean;
  onNewSession: () => void;
  onToggleSessions: () => void;
  // Session-scoped actions (rename, runs, close) follow the chat navigation in
  // the same menu so the header keeps one button.
  extraItems?: DropdownMenuItem[];
}

export default function WebchatMenu({
  sessionsOpen,
  onNewSession,
  onToggleSessions,
  extraItems,
}: WebchatMenuProps) {
  const t = useTranslations('Chat');
  return (
    <DropdownMenu
      icon={Bars3Icon}
      label={t('menu')}
      items={[
        {
          label: t('newSession'),
          icon: PlusIcon,
          onClick: onNewSession,
        },
        {
          label: t('sessions'),
          icon: ChatBubbleLeftRightIcon,
          onClick: onToggleSessions,
          checked: sessionsOpen,
        },
        ...(extraItems ?? []),
      ]}
    />
  );
}
