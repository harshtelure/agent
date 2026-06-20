import React from 'react';
import { Link, useLocation } from 'react-router-dom';
import styles from './TabSidebar.module.scss';

interface TabItem {
  path: string;
  label: string;
  icon: React.ReactNode;
  bottom?: boolean;
}

/* SVG icons — no external library needed */
const ChatIcon = () => (
  <svg viewBox="0 0 24 24">
    <path d="M21 15a2 2 0 01-2 2H7l-4 4V5a2 2 0 012-2h14a2 2 0 012 2z" />
  </svg>
);

const WorkflowIcon = () => (
  <svg viewBox="0 0 24 24">
    <circle cx="12" cy="5" r="2" />
    <circle cx="6" cy="19" r="2" />
    <circle cx="18" cy="19" r="2" />
    <line x1="12" y1="7" x2="6" y2="17" />
    <line x1="12" y1="7" x2="18" y2="17" />
  </svg>
);

const AdminIcon = () => (
  <svg viewBox="0 0 24 24">
    <path d="M12 1L3 5v6c0 5.55 3.84 10.74 9 12 5.16-1.26 9-6.45 9-12V5l-9-4z" />
    <path d="M10 17l-3.5-3.5 1.41-1.41L10 14.17l6.59-6.59L18 9l-8 8z" fill="currentColor" opacity="0.5" />
  </svg>
);

const TracesIcon = () => (
  <svg viewBox="0 0 24 24">
    <polyline points="22 12 18 12 15 21 9 3 6 12 2 12" />
  </svg>
);

const SettingsIcon = () => (
  <svg viewBox="0 0 24 24">
    <line x1="4" y1="21" x2="4" y2="14" />
    <line x1="4" y1="10" x2="4" y2="3" />
    <line x1="12" y1="21" x2="12" y2="12" />
    <line x1="12" y1="8" x2="12" y2="3" />
    <line x1="20" y1="21" x2="20" y2="16" />
    <line x1="20" y1="12" x2="20" y2="3" />
    <line x1="1" y1="14" x2="7" y2="14" />
    <line x1="9" y1="8" x2="15" y2="8" />
    <line x1="17" y1="16" x2="23" y2="16" />
  </svg>
);

const tabs: TabItem[] = [
  { path: '/', label: 'Chat', icon: <ChatIcon /> },
  { path: '/workflow', label: 'Workflow', icon: <WorkflowIcon /> },
  { path: '/admin', label: 'Admin', icon: <AdminIcon /> },
  { path: '/traces', label: 'Traces', icon: <TracesIcon /> },
  { path: '/settings', label: 'Settings', icon: <SettingsIcon /> },
];

const TabSidebar: React.FC = () => {
  const location = useLocation();

  const isActive = (path: string) => {
    if (path === '/') return location.pathname === '/';
    return location.pathname.startsWith(path);
  };

  const topTabs = tabs.filter((t) => !t.bottom);
  const bottomTabs = tabs.filter((t) => t.bottom);

  return (
    <nav className={styles.tabSidebar}>
      {topTabs.map((tab) => (
        <Link
          key={tab.path}
          to={tab.path}
          className={`${styles.tabLink} ${isActive(tab.path) ? styles.active : ''}`}
        >
          <span className={styles.tabIcon}>{tab.icon}</span>
          <span className={styles.tabLabel}>{tab.label}</span>
        </Link>
      ))}
      <div className={styles.spacer} />
      <div className={styles.bottomSection}>
        {bottomTabs.map((tab) => (
          <Link
            key={tab.path}
            to={tab.path}
            className={`${styles.tabLink} ${isActive(tab.path) ? styles.active : ''}`}
          >
            <span className={styles.tabIcon}>{tab.icon}</span>
            <span className={styles.tabLabel}>{tab.label}</span>
          </Link>
        ))}
      </div>
    </nav>
  );
};

export { TabSidebar };
