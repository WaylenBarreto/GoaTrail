import { getSpecularColors, useTheme } from '../context/ThemeContext';
import { ComplaintRecord, PortalView } from '../types/cybershield';
import { BrandLogo } from './BrandLogo';
import { JellyRadio, JellyRadioItemObject } from './JellyRadio';
import { SpecularButton } from './SpecularButton';

interface TopTaskBarProps {
  activePortal: PortalView;
  activeComplaint?: ComplaintRecord;
  onNavigatePortal: (portal: PortalView) => void;
  onOpenLogin: () => void;
  onOpenReportModal: () => void;
}

const PORTAL_TASK_ITEMS: JellyRadioItemObject[] = [
  {
    value: 'landing',
    label: 'Home',
    icon: (
      <span
        className="material-symbols-outlined text-[16px]"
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
        className="material-symbols-outlined text-[16px]"
        aria-hidden="true"
      >
        person_shield
      </span>
    ),
  },
  {
    value: 'investigator',
    label: 'Investigator',
    icon: (
      <span
        className="material-symbols-outlined text-[16px]"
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
        className="material-symbols-outlined text-[16px]"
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
        className="material-symbols-outlined text-[16px]"
        aria-hidden="true"
      >
        admin_panel_settings
      </span>
    ),
  },
];

export function TopTaskBar({
  activePortal,
  activeComplaint,
  onNavigatePortal,
  onOpenLogin,
  onOpenReportModal,
}: TopTaskBarProps) {
  const { isDark, toggleTheme } = useTheme();
  const specular = getSpecularColors(isDark, 0.06);

  const identityMeta = (() => {
    if (activePortal === 'victim' && activeComplaint) {
      return {
        name: activeComplaint.victimName,
        sub: `${activeComplaint.location} · ${activeComplaint.maskedPhone}`,
      };
    }
    if (activePortal === 'investigator') {
      return {
        name: 'Insp. R. Kulkarni',
        sub: 'Panaji & District Cells',
      };
    }
    if (activePortal === 'bank') {
      return {
        name: 'S. Deshmukh',
        sub: 'Nodal Desk · Goa Region',
      };
    }
    if (activePortal === 'admin') {
      return {
        name: 'A. Naik',
        sub: 'Super Admin · Goa State Cell',
      };
    }
    return null;
  })();

  const handleBankRespondClick = () => {
    const el = document.getElementById('freeze-coordination');
    if (el) {
      el.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }
  };

  return (
    <header className="sticky top-0 z-40 border-b border-dark-outline-variant bg-dark-surface/90 backdrop-blur-md">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-14 lg:h-16 flex items-center justify-between gap-3 sm:gap-gutter-md">
        {/* Zone 1: Brand */}
        <button
          type="button"
          onClick={() => onNavigatePortal('landing')}
          className="flex items-center gap-2 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-dark-primary rounded shrink-0 cursor-pointer"
        >
          <BrandLogo className="w-10 h-10" />
          <span className="font-headline text-title-md tracking-tight text-dark-on-surface whitespace-nowrap">
            GOATRAIL
          </span>
        </button>

        {/* Zone 2: Desktop JellyRadio Task Bar */}
        <nav
          aria-label="Portal task bar"
          className="hidden lg:flex items-center justify-center min-w-0"
        >
          <JellyRadio
            items={PORTAL_TASK_ITEMS}
            value={activePortal}
            onChange={(next) => onNavigatePortal(next as PortalView)}
            chipColor={isDark ? '#18181b' : '#e4e4e7'}
            activeColor={isDark ? '#f5f5f5' : '#111318'}
            textColor={isDark ? '#d4d4d8' : '#3f3f46'}
            activeTextColor={isDark ? '#09090b' : '#ffffff'}
            size="md"
            gap={6}
            radius={18}
            swell={0.14}
            barge={4}
            shrink={0.04}
            jelly={1}
            bounce={0.25}
            stagger={22}
            stiffness={580}
            ariaLabel="Portal switcher"
          />
        </nav>

        {/* Zone 3: Active Context, Theme Toggle & Primary Actions */}
        <div className="flex items-center gap-2 sm:gap-gutter-sm shrink-0">
          {identityMeta && (
            <div className="hidden xl:flex flex-col items-end mr-gutter-xs max-w-[160px] shrink-0">
              <span className="font-label text-label-lg text-dark-on-surface whitespace-nowrap truncate w-full text-right">
                {identityMeta.name}
              </span>
              <span className="font-label text-label-sm text-dark-on-surface-variant whitespace-nowrap truncate w-full text-right">
                {identityMeta.sub}
              </span>
            </div>
          )}

          <button
            type="button"
            onClick={toggleTheme}
            title={isDark ? 'Switch to light mode' : 'Switch to dark mode'}
            aria-label={isDark ? 'Switch to light mode' : 'Switch to dark mode'}
            className="cs-btn-tactile inline-flex items-center justify-center min-h-[44px] min-w-[44px] sm:min-h-10 sm:min-w-10 rounded bg-dark-surface-container-high border border-dark-outline-variant text-dark-on-surface hover:bg-dark-surface-container-highest focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-dark-primary shrink-0 cursor-pointer"
          >
            <span
              className="material-symbols-outlined text-title-md"
              aria-hidden="true"
            >
              {isDark ? 'light_mode' : 'dark_mode'}
            </span>
          </button>

          {activePortal === 'landing' ? (
            <SpecularButton
              size="sm"
              radius={8}
              {...specular}
              intensity={1}
              idleIntensity={0.35}
              shineSize={10}
              shineFade={34}
              thickness={1.2}
              glow={1}
              followMouse
              proximity={250}
              onClick={onOpenLogin}
              className="min-h-[44px] sm:min-h-10 px-3 sm:px-4 whitespace-nowrap shrink-0"
            >
              <span className="sm:hidden">Login</span>
              <span className="hidden sm:inline">Portal Login</span>
            </SpecularButton>
          ) : (
            <SpecularButton
              size="sm"
              radius={8}
              {...specular}
              intensity={1}
              idleIntensity={0.35}
              shineSize={10}
              shineFade={34}
              thickness={1.2}
              glow={1}
              followMouse
              proximity={250}
              onClick={onOpenLogin}
              title="Account & Sign In"
              aria-label="Account & Sign In"
              className={
                activePortal === 'admin'
                  ? 'px-3 sm:px-gutter-md py-2 min-h-[44px] sm:min-h-10 whitespace-nowrap shrink-0'
                  : 'px-2.5 sm:px-gutter-sm py-2 min-h-[44px] min-w-[44px] sm:min-h-10 sm:min-w-10 whitespace-nowrap shrink-0'
              }
            >
              <span
                className="material-symbols-outlined text-title-md"
                aria-hidden="true"
              >
                account_circle
              </span>
              {activePortal === 'admin' ? (
                <>
                  <span className="sm:hidden">Account</span>
                  <span className="hidden sm:inline">Account</span>
                </>
              ) : (
                <span className="sr-only">Account & Sign In</span>
              )}
            </SpecularButton>
          )}

          {(activePortal === 'landing' || activePortal === 'victim') && (
            <button
              type="button"
              onClick={onOpenReportModal}
              className="cs-btn-tactile inline-flex items-center justify-center gap-1.5 sm:gap-gutter-sm px-3 sm:px-gutter-md py-2 min-h-[44px] sm:min-h-10 rounded bg-dark-primary text-dark-on-primary font-label text-label-lg hover:bg-dark-primary-container hover:text-dark-on-primary-container focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-dark-primary whitespace-nowrap shrink-0 cursor-pointer"
            >
              <span
                className="material-symbols-outlined text-title-md"
                aria-hidden="true"
              >
                {activePortal === 'landing' ? 'report' : 'add_circle'}
              </span>
              <span className="sm:hidden">Report</span>
              <span className="hidden sm:inline">Report Cyber Fraud</span>
            </button>
          )}

          {activePortal === 'investigator' && (
            <button
              type="button"
              onClick={() => onNavigatePortal('bank')}
              className="cs-btn-tactile inline-flex items-center justify-center gap-gutter-sm px-3 sm:px-gutter-md py-2 min-h-[44px] sm:min-h-10 rounded bg-dark-primary text-dark-on-primary font-label text-label-lg hover:bg-dark-primary-container hover:text-dark-on-primary-container focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-dark-primary whitespace-nowrap shrink-0 cursor-pointer"
            >
              <span className="sm:hidden">Bank Desk</span>
              <span className="hidden sm:inline">Bank Desk View</span>
            </button>
          )}

          {activePortal === 'bank' && (
            <button
              type="button"
              onClick={handleBankRespondClick}
              className="cs-btn-tactile inline-flex items-center justify-center gap-1.5 sm:gap-gutter-sm px-3 sm:px-gutter-md py-2 min-h-[44px] sm:min-h-10 rounded bg-dark-primary text-dark-on-primary font-label text-label-lg hover:bg-dark-primary-container hover:text-dark-on-primary-container focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-dark-primary whitespace-nowrap shrink-0 cursor-pointer"
            >
              <span
                className="material-symbols-outlined text-title-md"
                aria-hidden="true"
              >
                upload_file
              </span>
              <span className="sm:hidden">Respond</span>
              <span className="hidden sm:inline">Upload Response</span>
            </button>
          )}
        </div>
      </div>
    </header>
  );
}
