import React, { useState, useEffect, useCallback } from 'react';
import { useAuth, useSuperuser } from '../../contexts';
import { SettingsClient, KadbSettingsResponse } from '../../services/api/settings';
import styles from './SettingsPage.module.scss';

type SaveStatus =
  | { kind: 'idle' }
  | { kind: 'loading' }
  | { kind: 'success'; message: string }
  | { kind: 'error'; message: string };

export const SettingsPage: React.FC = () => {
  const { getAuthHeaders } = useAuth();
  const { isSuperuser } = useSuperuser();

  // KADB settings loaded from backend
  const [kadbStatus, setKadbStatus] = useState<KadbSettingsResponse | null>(null);
  const [statusLoading, setStatusLoading] = useState(true);

  // Form state
  const [baseUrl, setBaseUrl] = useState('');
  const [serviceKey, setServiceKey] = useState('');
  const [showKey, setShowKey] = useState(false);
  const [saveStatus, setSaveStatus] = useState<SaveStatus>({ kind: 'idle' });

  const loadSettings = useCallback(async () => {
    setStatusLoading(true);
    try {
      const data = await SettingsClient.getKadbSettings(getAuthHeaders());
      setKadbStatus(data);
      setBaseUrl(data.base_url ?? '');
    } catch {
      setKadbStatus(null);
    } finally {
      setStatusLoading(false);
    }
  }, [getAuthHeaders]);

  useEffect(() => {
    if (isSuperuser) {
      loadSettings();
    }
  }, [isSuperuser, loadSettings]);

  const handleSave = async () => {
    if (!baseUrl.trim()) {
      setSaveStatus({ kind: 'error', message: 'KADB Base URL is required.' });
      return;
    }

    // Only send service_key if the user typed something new; if key is already
    // configured and the field is empty, we need to keep the existing key.
    // The API requires the field, so if key is configured and field is blank
    // we send a sentinel empty string — backend ignores it when already set.
    // If key is NOT yet configured and field is blank, show an error.
    const keyToSend = serviceKey.trim();
    if (!keyToSend && !kadbStatus?.service_key_configured) {
      setSaveStatus({ kind: 'error', message: 'Service Key is required for initial setup.' });
      return;
    }

    setSaveStatus({ kind: 'loading' });
    try {
      const updated = await SettingsClient.updateKadbSettings(
        { base_url: baseUrl.trim(), service_key: keyToSend },
        getAuthHeaders(),
      );
      setKadbStatus(updated);
      setBaseUrl(updated.base_url ?? '');
      setServiceKey(''); // clear — user should not see the key value
      setSaveStatus({
        kind: updated.healthy ? 'success' : 'error',
        message: updated.healthy
          ? 'Settings saved. KADB connection is healthy.'
          : `Settings saved but connection failed: ${updated.error ?? 'unknown error'}`,
      });
    } catch (err) {
      setSaveStatus({
        kind: 'error',
        message: err instanceof Error ? err.message : 'Failed to save settings.',
      });
    }
  };

  if (!isSuperuser) {
    return (
      <div className={styles.page}>
        <h1 className={styles.title}>Settings</h1>
        <p className={styles.subtitle}>You do not have permission to access this page.</p>
      </div>
    );
  }

  const connected = kadbStatus?.healthy === true;
  const notConnected = kadbStatus?.healthy === false;

  return (
    <div className={styles.page}>
      <h1 className={styles.title}>Settings</h1>
      <p className={styles.subtitle}>KADB Integration</p>

      {/* KADB Integration section */}
      <section className={styles.card}>
        <h3 className={styles.sectionLabel}>KADB Integration</h3>

        {/* Connection status banner */}
        {statusLoading ? (
          <div className={styles.statusBannerChecking}>Checking KADB connection…</div>
        ) : kadbStatus === null ? (
          <div className={styles.statusBannerError}>
            <span className={styles.statusIcon}>&#x2717;</span>
            Unable to load KADB settings
          </div>
        ) : connected ? (
          <div className={styles.statusBannerOk}>
            <span className={styles.statusIcon}>&#x2713;</span>
            Connected to KADB
          </div>
        ) : (
          <div className={styles.statusBannerError}>
            <span className={styles.statusIcon}>&#x2717;</span>
            Not connected
            {kadbStatus.error && (
              <span className={styles.statusDetail}> — {kadbStatus.error}</span>
            )}
          </div>
        )}

        <div className={styles.formStack}>
          {/* Base URL */}
          <div className={styles.formField}>
            <label className={styles.fieldLabel} htmlFor="kadb-base-url">
              KADB Base URL
            </label>
            <input
              id="kadb-base-url"
              type="text"
              className={styles.fieldInput}
              placeholder="http://kadb-backend:8000"
              value={baseUrl}
              onChange={(e) => {
                setBaseUrl(e.target.value);
                setSaveStatus({ kind: 'idle' });
              }}
              disabled={saveStatus.kind === 'loading'}
              autoComplete="off"
            />
          </div>

          {/* Service Key */}
          <div className={styles.formField}>
            <label className={styles.fieldLabel} htmlFor="kadb-service-key">
              Service Key
            </label>
            <div className={styles.passwordWrapper}>
              <input
                id="kadb-service-key"
                type={showKey ? 'text' : 'password'}
                className={styles.fieldInput}
                placeholder={
                  kadbStatus?.service_key_configured
                    ? '••••••••• (configured — leave blank to keep)'
                    : 'Enter service key'
                }
                value={serviceKey}
                onChange={(e) => {
                  setServiceKey(e.target.value);
                  setSaveStatus({ kind: 'idle' });
                }}
                disabled={saveStatus.kind === 'loading'}
                autoComplete="new-password"
              />
              <button
                type="button"
                className={styles.showKeyBtn}
                onClick={() => setShowKey((v) => !v)}
                aria-label={showKey ? 'Hide service key' : 'Show service key'}
                tabIndex={-1}
              >
                {showKey ? (
                  // eye-off icon
                  <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                    <path d="M17.94 17.94A10.07 10.07 0 0 1 12 20c-7 0-11-8-11-8a18.45 18.45 0 0 1 5.06-5.94" />
                    <path d="M9.9 4.24A9.12 9.12 0 0 1 12 4c7 0 11 8 11 8a18.5 18.5 0 0 1-2.16 3.19" />
                    <line x1="1" y1="1" x2="23" y2="23" />
                  </svg>
                ) : (
                  // eye icon
                  <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                    <path d="M1 12s4-8 11-8 11 8 11 8-4 8-11 8-11-8-11-8z" />
                    <circle cx="12" cy="12" r="3" />
                  </svg>
                )}
              </button>
            </div>
          </div>

          {/* Actions */}
          <div className={styles.formActions}>
            <button
              type="button"
              className={styles.saveBtn}
              onClick={handleSave}
              disabled={saveStatus.kind === 'loading'}
            >
              {saveStatus.kind === 'loading' ? 'Testing & saving…' : 'Test & Save'}
            </button>

            {saveStatus.kind === 'success' && (
              <span className={styles.inlineSuccess}>{saveStatus.message}</span>
            )}
            {saveStatus.kind === 'error' && (
              <span className={styles.inlineError}>{saveStatus.message}</span>
            )}
          </div>
        </div>
      </section>
    </div>
  );
};
