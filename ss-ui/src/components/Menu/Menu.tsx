import React from 'react';
import { useLocation, useHistory } from 'react-router-dom';
import { Button, Tooltip } from '@epam/uui';
import { useAuth, useTheme } from 'contexts';
import epamLogo from 'static/images/epam.png';
import styles from './Menu.module.scss';

/* ── Inline SVG icons ─────────────────────────────────────────────────────── */

const IconHome = () => (
  <svg
    width='16'
    height='16'
    viewBox='0 0 24 24'
    fill='none'
    stroke='currentColor'
    strokeWidth='1.75'
    strokeLinecap='round'
    strokeLinejoin='round'
  >
    <path d='M3 9.5L12 3l9 6.5V20a1 1 0 01-1 1H5a1 1 0 01-1-1V9.5z' />
    <path d='M9 21V12h6v9' />
  </svg>
);

const IconDatabase = () => (
  <svg
    width='16'
    height='16'
    viewBox='0 0 24 24'
    fill='none'
    stroke='currentColor'
    strokeWidth='1.75'
    strokeLinecap='round'
    strokeLinejoin='round'
  >
    <ellipse cx='12' cy='5' rx='9' ry='3' />
    <path d='M3 5v4c0 1.657 4.03 3 9 3s9-1.343 9-3V5' />
    <path d='M3 9v4c0 1.657 4.03 3 9 3s9-1.343 9-3V9' />
    <path d='M3 13v4c0 1.657 4.03 3 9 3s9-1.343 9-3v-4' />
  </svg>
);

const IconUpload = () => (
  <svg
    width='16'
    height='16'
    viewBox='0 0 24 24'
    fill='none'
    stroke='currentColor'
    strokeWidth='1.75'
    strokeLinecap='round'
    strokeLinejoin='round'
  >
    <path d='M21 15v4a2 2 0 01-2 2H5a2 2 0 01-2-2v-4' />
    <polyline points='17 8 12 3 7 8' />
    <line x1='12' y1='3' x2='12' y2='15' />
  </svg>
);

const IconBookmarks = () => (
  <svg
    width='16'
    height='16'
    viewBox='0 0 24 24'
    fill='none'
    stroke='currentColor'
    strokeWidth='1.75'
    strokeLinecap='round'
    strokeLinejoin='round'
  >
    <path d='M19 21l-7-5-7 5V5a2 2 0 012-2h10a2 2 0 012 2z' />
  </svg>
);

const IconGraph = () => (
  <svg
    width='16'
    height='16'
    viewBox='0 0 24 24'
    fill='none'
    stroke='currentColor'
    strokeWidth='1.75'
    strokeLinecap='round'
    strokeLinejoin='round'
  >
    <circle cx='18' cy='5' r='3' />
    <circle cx='6' cy='12' r='3' />
    <circle cx='18' cy='19' r='3' />
    <line x1='8.59' y1='13.51' x2='15.42' y2='17.49' />
    <line x1='15.41' y1='6.51' x2='8.59' y2='10.49' />
  </svg>
);

const IconGrid = () => (
  <svg
    width='16'
    height='16'
    viewBox='0 0 24 24'
    fill='none'
    stroke='currentColor'
    strokeWidth='1.75'
    strokeLinecap='round'
    strokeLinejoin='round'
  >
    <rect x='3' y='3' width='7' height='7' />
    <rect x='14' y='3' width='7' height='7' />
    <rect x='14' y='14' width='7' height='7' />
    <rect x='3' y='14' width='7' height='7' />
  </svg>
);

const IconUser = () => (
  <svg
    width='14'
    height='14'
    viewBox='0 0 24 24'
    fill='none'
    stroke='currentColor'
    strokeWidth='1.75'
    strokeLinecap='round'
    strokeLinejoin='round'
  >
    <path d='M20 21v-2a4 4 0 00-4-4H8a4 4 0 00-4 4v2' />
    <circle cx='12' cy='7' r='4' />
  </svg>
);

const IconSun = () => (
  <svg
    width='16'
    height='16'
    viewBox='0 0 24 24'
    fill='none'
    stroke='currentColor'
    strokeWidth='1.75'
    strokeLinecap='round'
    strokeLinejoin='round'
  >
    <circle cx='12' cy='12' r='5' />
    <line x1='12' y1='1' x2='12' y2='3' />
    <line x1='12' y1='21' x2='12' y2='23' />
    <line x1='4.22' y1='4.22' x2='5.64' y2='5.64' />
    <line x1='18.36' y1='18.36' x2='19.78' y2='19.78' />
    <line x1='1' y1='12' x2='3' y2='12' />
    <line x1='21' y1='12' x2='23' y2='12' />
    <line x1='4.22' y1='19.78' x2='5.64' y2='18.36' />
    <line x1='18.36' y1='5.64' x2='19.78' y2='4.22' />
  </svg>
);

const IconMoon = () => (
  <svg
    width='16'
    height='16'
    viewBox='0 0 24 24'
    fill='none'
    stroke='currentColor'
    strokeWidth='1.75'
    strokeLinecap='round'
    strokeLinejoin='round'
  >
    <path d='M21 12.79A9 9 0 1111.21 3 7 7 0 0021 12.79z' />
  </svg>
);

const IconArrowRight = () => (
  <svg
    width='14'
    height='14'
    viewBox='0 0 24 24'
    fill='none'
    stroke='currentColor'
    strokeWidth='2'
    strokeLinecap='round'
    strokeLinejoin='round'
  >
    <line x1='5' y1='12' x2='19' y2='12' />
    <polyline points='12 5 19 12 12 19' />
  </svg>
);

const IconChat = () => (
  <svg
    width='16'
    height='16'
    viewBox='0 0 24 24'
    fill='none'
    stroke='currentColor'
    strokeWidth='1.75'
    strokeLinecap='round'
    strokeLinejoin='round'
  >
    <path d='M21 15a2 2 0 01-2 2H7l-4 4V5a2 2 0 012-2h14a2 2 0 012 2z' />
  </svg>
);

const IconWorkflow = () => (
  <svg
    width='16'
    height='16'
    viewBox='0 0 24 24'
    fill='none'
    stroke='currentColor'
    strokeWidth='1.75'
    strokeLinecap='round'
    strokeLinejoin='round'
  >
    <path d='M22 12h-4l-3 9L9 3l-3 9H2' />
  </svg>
);

const IconShield = () => (
  <svg width='16' height='16' viewBox='0 0 24 24' fill='currentColor' stroke='none'>
    <path
      fillRule='evenodd'
      d='M12 12c2.21 0 4-1.79 4-4s-1.79-4-4-4-4 1.79-4 4 1.79 4 4 4zm0 2c-2.67 0-8 1.34-8 4v2h16v-2c0-2.66-5.33-4-8-4z'
      clipRule='evenodd'
    />
  </svg>
);

const IconActivity = () => (
  <svg
    width='16'
    height='16'
    viewBox='0 0 24 24'
    fill='none'
    stroke='currentColor'
    strokeWidth='1.75'
    strokeLinecap='round'
    strokeLinejoin='round'
  >
    <polyline points='22 12 18 12 15 21 9 3 6 12 2 12' />
  </svg>
);

const IconSettings = () => (
  <svg
    width='16'
    height='16'
    viewBox='0 0 24 24'
    fill='none'
    stroke='currentColor'
    strokeWidth='1.75'
    strokeLinecap='round'
    strokeLinejoin='round'
  >
    <circle cx='12' cy='12' r='3' />
    <path d='M19.4 15a1.65 1.65 0 00.33 1.82l.06.06a2 2 0 010 2.83 2 2 0 01-2.83 0l-.06-.06a1.65 1.65 0 00-1.82-.33 1.65 1.65 0 00-1 1.51V21a2 2 0 01-2 2 2 2 0 01-2-2v-.09A1.65 1.65 0 009 19.4a1.65 1.65 0 00-1.82.33l-.06.06a2 2 0 01-2.83 0 2 2 0 010-2.83l.06-.06A1.65 1.65 0 004.68 15a1.65 1.65 0 00-1.51-1H3a2 2 0 01-2-2 2 2 0 012-2h.09A1.65 1.65 0 004.6 9a1.65 1.65 0 00-.33-1.82l-.06-.06a2 2 0 010-2.83 2 2 0 012.83 0l.06.06A1.65 1.65 0 009 4.68a1.65 1.65 0 001-1.51V3a2 2 0 012-2 2 2 0 012 2v.09a1.65 1.65 0 001 1.51 1.65 1.65 0 001.82-.33l.06-.06a2 2 0 012.83 0 2 2 0 010 2.83l-.06.06A1.65 1.65 0 0019.4 9a1.65 1.65 0 001.51 1H21a2 2 0 012 2 2 2 0 01-2 2h-.09a1.65 1.65 0 00-1.51 1z' />
  </svg>
);

const IconPlus = () => (
  <svg
    width='16'
    height='16'
    viewBox='0 0 24 24'
    fill='none'
    stroke='currentColor'
    strokeWidth='1.75'
    strokeLinecap='round'
    strokeLinejoin='round'
  >
    <line x1='12' y1='5' x2='12' y2='19' />
    <line x1='5' y1='12' x2='19' y2='12' />
  </svg>
);

const IconSelfService = () => (
  <svg viewBox='0 0 28 28' fill='none' xmlns='http://www.w3.org/2000/svg'>
    <rect x='2' y='2' width='24' height='24' rx='7' stroke='currentColor' strokeWidth='1.75' />
    <path
      d='M9 11c0-2.761 2.239-5 5-5s5 2.239 5 5'
      stroke='currentColor'
      strokeWidth='1.75'
      strokeLinecap='round'
    />
    <circle cx='14' cy='17' r='2.5' stroke='currentColor' strokeWidth='1.5' />
    <path d='M11.5 17h-2M16.5 17h2' stroke='currentColor' strokeWidth='1.5' strokeLinecap='round' />
  </svg>
);

/* ── UUI icon wrappers ────────────────────────────────────────────────────── */

const SunIcon = () => <IconSun />;
const MoonIcon = () => <IconMoon />;
const ArrowRightIcon = () => <IconArrowRight />;

/* ── Component ────────────────────────────────────────────────────────────── */

const Menu: React.FC = () => {
  const location = useLocation();
  const history = useHistory();
  const { isAuthenticated, user, logout } = useAuth();
  const { isDark, toggleTheme } = useTheme();
  const [userMenuOpen, setUserMenuOpen] = React.useState(false);
  const userMenuRef = React.useRef<HTMLDivElement>(null);

  React.useEffect(() => {
    const handleClickOutside = (e: MouseEvent) => {
      if (userMenuRef.current && !userMenuRef.current.contains(e.target as Node)) {
        setUserMenuOpen(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  if (location.pathname === '/login' || location.pathname === '/signup') {
    return null;
  }

  return (
    <header className={styles.header}>
      <div className={styles.headerInner}>
        {/* Brand */}
        <div className={styles.brandSection}>
          <div className={styles.epamBrand}>
            <img src={epamLogo} alt='EPAM' className={styles.epamLogo} />
          </div>
          <div className={styles.logo} onClick={() => history.push('/')}>
            <div className={styles.logoIcon}>
              <IconSelfService />
            </div>
            <div className={styles.logoText}>
              <span className={styles.brandLabel}>SELF-SERVICE</span>
              <span className={styles.tagline}>ChatOps Agent</span>
            </div>
          </div>
        </div>

        {/* Auth */}
        <div className={styles.authSection}>
          {isAuthenticated ? (
            <>
              <span className={styles.userInfo}>
                <IconUser />
                {user?.full_name || user?.email}
              </span>
              <Tooltip
                content={isDark ? 'Switch to light theme' : 'Switch to dark theme'}
                placement='bottom'
              >
                <button
                  className={styles.themeToggle}
                  onClick={toggleTheme}
                  aria-label={isDark ? 'Switch to light theme' : 'Switch to dark theme'}
                >
                  {isDark ? <IconSun /> : <IconMoon />}
                </button>
              </Tooltip>
              <Button
                cx={styles.loginBtn}
                caption='Log out'
                onClick={logout}
                fill='outline'
                color='secondary'
                size='30'
              />
            </>
          ) : (
            <>
              <Tooltip
                content={isDark ? 'Switch to light theme' : 'Switch to dark theme'}
                placement='bottom'
              >
                <button
                  className={styles.themeToggle}
                  onClick={toggleTheme}
                  aria-label={isDark ? 'Switch to light theme' : 'Switch to dark theme'}
                >
                  {isDark ? <IconSun /> : <IconMoon />}
                </button>
              </Tooltip>
              <Button
                cx={styles.loginBtn}
                caption='Log in'
                onClick={() => history.push('/login')}
                fill='outline'
                color='secondary'
                size='30'
              />
              <Button
                cx={styles.signupBtn}
                caption='Get Started'
                onClick={() => history.push('/signup')}
                icon={ArrowRightIcon}
                iconPosition='right'
                color='primary'
                fill='solid'
                size='30'
              />
            </>
          )}
        </div>
      </div>
    </header>
  );
};

export { Menu };
