import { useTheme } from '../context/ThemeContext';
import { PortalView } from '../types/cybershield';
import { JellyRadio, JellyRadioItemObject } from './JellyRadio';

interface MobilePortalBarProps {
  activePortal: PortalView;
  onNavigatePortal: (portal: PortalView) => void;
}

const MOBILE_TABS: JellyRadioItemObject[] = [
  {
    value: 'landing',
    label: 'Home',
    icon: (
      <span
        className="material-symbols-outlined text-[18px]"
        aria-hidden="true"
      >
        home
      </span>
    ),
  },
  {
    value: 'victim',
    label: 'Victim',
    icon: (
      <span
        className="material-symbols-outlined text-[18px]"
        aria-hidden="true"
      >
        person_shield
      </span>
    ),
  },
  {
    value: 'investigator',
    label: 'Investigate',
    icon: (
      <span
        className="material-symbols-outlined text-[18px]"
        aria-hidden="true"
      >
        policy
      </span>
    ),
  },
  {
    value: 'bank',
    label: 'Bank',
    icon: (
      <span
        className="material-symbols-outlined text-[18px]"
        aria-hidden="true"
      >
        account_balance
      </span>
    ),
  },
  {
    value: 'admin',
    label: 'Admin',
    icon: (
      <span
        className="material-symbols-outlined text-[18px]"
        aria-hidden="true"
      >
        admin_panel_settings
      </span>
    ),
  },
];

export function MobilePortalBar({
  activePortal,
  onNavigatePortal,
}: MobilePortalBarProps) {
  const { isDark } = useTheme();

  return (
    <nav
      aria-label="Mobile portal task bar"
      className="lg:hidden fixed bottom-0 left-0 right-0 z-40 border-t border-dark-outline-variant bg-dark-surface-container-lowest/95 backdrop-blur-md pb-[env(safe-area-inset-bottom)]"
    >
      <div className="flex items-center justify-center px-1 py-0.5 overflow-x-auto">
        <JellyRadio
          items={MOBILE_TABS}
          value={activePortal}
          onChange={(next) => onNavigatePortal(next as PortalView)}
          chipColor={isDark ? '#18181b' : '#e4e4e7'}
          activeColor={isDark ? '#ffffff' : '#111318'}
          textColor={isDark ? '#a1a1aa' : '#3f3f46'}
          activeTextColor={isDark ? '#09090b' : '#ffffff'}
          size="lg"
          gap={4}
          radius={12}
          swell={0.12}
          barge={3}
          shrink={0.04}
          jelly={1}
          bounce={0.25}
          stagger={22}
          stiffness={580}
          ariaLabel="Mobile portal task bar"
          className="jelly-radio--mobile"
        />
      </div>
    </nav>
  );
}
