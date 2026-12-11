import { PortalView } from '../types/cybershield';

interface MobilePortalBarProps {
  activePortal: PortalView;
  onNavigatePortal: (portal: PortalView) => void;
}

const MOBILE_TABS: Array<{
  id: PortalView;
  label: string;
  icon: string;
}> = [
  { id: 'landing', label: 'Home', icon: 'home' },
  { id: 'victim', label: 'Victim', icon: 'person_shield' },
  { id: 'investigator', label: 'Investigate', icon: 'policy' },
  { id: 'bank', label: 'Bank', icon: 'account_balance' },
  { id: 'admin', label: 'Admin', icon: 'admin_panel_settings' },
];

export function MobilePortalBar({
  activePortal,
  onNavigatePortal,
}: MobilePortalBarProps) {
  return (
    <nav
      aria-label="Mobile portal switcher"
      className="lg:hidden fixed bottom-0 left-0 right-0 z-40 border-t border-dark-outline-variant bg-dark-surface-container-lowest/95 backdrop-blur-md pb-[env(safe-area-inset-bottom)]"
    >
      <div className="grid grid-cols-5 h-14">
        {MOBILE_TABS.map((tab) => {
          const isActive = activePortal === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              onClick={() => onNavigatePortal(tab.id)}
              aria-current={isActive ? 'page' : undefined}
              className={`cs-btn-tactile relative flex flex-col items-center justify-center gap-0.5 min-h-[44px] px-1 cursor-pointer transition-colors ${
                isActive
                  ? 'text-dark-primary'
                  : 'text-dark-on-surface-variant hover:text-dark-on-surface'
              }`}
            >
              {isActive && (
                <span
                  aria-hidden="true"
                  className="absolute top-0 left-1/4 right-1/4 h-0.5 bg-dark-primary rounded-full"
                />
              )}
              <span
                className="material-symbols-outlined text-[20px]"
                style={{
                  fontVariationSettings: isActive ? "'FILL' 1" : "'FILL' 0",
                }}
                aria-hidden="true"
              >
                {tab.icon}
              </span>
              <span className="font-label text-[11px] leading-none whitespace-nowrap">
                {tab.label}
              </span>
            </button>
          );
        })}
      </div>
    </nav>
  );
}
