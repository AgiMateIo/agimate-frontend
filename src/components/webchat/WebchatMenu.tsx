'use client';

import { useTranslations } from 'next-intl';
import {
  Bars3Icon,
  ChatBubbleLeftRightIcon,
  PlusIcon,
} from '@heroicons/react/24/outline';
import { DropdownMenu } from '@/components/ui/DropdownMenu';

interface WebchatMenuProps {
  sessionsOpen: boolean;
  onNewSession: () => void;
  onToggleSessions: () => void;
}

export default function WebchatMenu({
  sessionsOpen,
  onNewSession,
  onToggleSessions,
}: WebchatMenuProps) {
  const t = useTranslations('Chat');
  return (
    <DropdownMenu
      icon={Bars3Icon}
      label={t('menu')}
      align="left"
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
      ]}
    />
  );
}
