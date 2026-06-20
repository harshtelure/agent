import React, { useState, useEffect, useCallback } from 'react';
import styles from './TracesPage.module.scss';

interface Notification {
  incident_id: string;
  severity: string;
  message: string;
  timestamp: number;
  has_response: boolean;
}

interface RCAResult {
  incident_id: string;
  severity: string;
  affected_services: string[];
  summary: string;
  rca_response: string;
  confidence: number;
  status: string;
  timestamp: number;
}

interface APMStatus {
  enabled: boolean;
  running: boolean;
  events_processed: number;
  alerts_triggered: number;
}

const SEVERITY_CLASS: Record<string, string> = {
  critical: 'severityCritical',
  high: 'severityHigh',
  medium: 'severityMedium',
  low: 'severityLow',
};

const TracesPage: React.FC = () => {
  const [status, setStatus] = useState<APMStatus | null>(null);
  const [notifications, setNotifications] = useState<Notification[]>([]);
  const [rcaResults, setRcaResults] = useState<RCAResult[]>([]);
  const [expandedId, setExpandedId] = useState<string | null>(null);
  const [lastUpdate, setLastUpdate] = useState<string>('--');

  const baseUrl = process.env.REACT_APP_CHAT_API_URL || '/api/v1/';

  const fetchData = useCallback(async () => {
    try {
      const [statusResp, notifResp, rcaResp] = await Promise.all([
        fetch(`${baseUrl}apm/status`),
        fetch(`${baseUrl}apm/notifications`),
        fetch(`${baseUrl}apm/rca-results`),
      ]);

      if (statusResp.ok) setStatus(await statusResp.json());
      if (notifResp.ok) {
        const data = await notifResp.json();
        setNotifications(data.notifications || []);
      }
      if (rcaResp.ok) {
        const data = await rcaResp.json();
        setRcaResults((data.results || []).reverse());
      }
      setLastUpdate(new Date().toLocaleTimeString());
    } catch {
      // silently fail
    }
  }, [baseUrl]);

  useEffect(() => {
    fetchData();
    const interval = setInterval(fetchData, 10000);
    return () => clearInterval(interval);
  }, [fetchData]);

  const toggleExpand = (id: string) => {
    setExpandedId(expandedId === id ? null : id);
  };

  return (
    <div className={styles.page}>
      <div className={styles.header}>
        <div>
          <h1 className={styles.pageTitle}>APM Traces and Incidents</h1>
          <p className={styles.pageSubtitle}>
            Live anomaly detection and automated RCA results from the push-model pipeline
          </p>
        </div>
        <div className={styles.headerMeta}>
          <span className={styles.lastUpdate}>Last update: {lastUpdate}</span>
          <button className={styles.refreshBtn} onClick={fetchData}>Refresh</button>
        </div>
      </div>

      <div className={styles.statsRow}>
        <div className={styles.statCard}>
          <span className={styles.statValue}>{status?.events_processed?.toLocaleString() ?? '--'}</span>
          <span className={styles.statLabel}>Events Processed</span>
        </div>
        <div className={styles.statCard}>
          <span className={styles.statValue}>{status?.alerts_triggered ?? '--'}</span>
          <span className={styles.statLabel}>Alerts Triggered</span>
        </div>
        <div className={styles.statCard}>
          <span className={styles.statValue}>{rcaResults.length}</span>
          <span className={styles.statLabel}>RCA Completed</span>
        </div>
        <div className={styles.statCard}>
          <span className={`${styles.statValue} ${status?.running ? styles.running : styles.stopped}`}>
            {status?.running ? 'Active' : status?.enabled ? 'Stopped' : 'Disabled'}
          </span>
          <span className={styles.statLabel}>Consumer Status</span>
        </div>
      </div>

      {notifications.length > 0 && (
        <div className={styles.notificationBanner}>
          <span className={styles.bannerIcon}>!</span>
          <span className={styles.bannerText}>
            {notifications.length} recent incident{notifications.length > 1 ? 's' : ''} detected and analyzed
          </span>
        </div>
      )}

      <div className={styles.resultsSection}>
        <h2 className={styles.sectionTitle}>RCA Results</h2>
        {rcaResults.length === 0 ? (
          <div className={styles.emptyState}>
            No RCA results yet. Waiting for anomalies to trigger the pipeline...
          </div>
        ) : (
          <div className={styles.resultsList}>
            {rcaResults.map((r) => (
              <div key={r.incident_id} className={styles.resultCard}>
                <div className={styles.resultHeader} onClick={() => toggleExpand(r.incident_id)}>
                  <span className={`${styles.severityBadge} ${styles[SEVERITY_CLASS[r.severity] || 'severityMedium']}`}>
                    {r.severity}
                  </span>
                  <span className={styles.incidentId}>{r.incident_id}</span>
                  <span className={styles.resultServices}>
                    {r.affected_services?.slice(0, 3).join(', ')}
                    {(r.affected_services?.length || 0) > 3 ? ` +${r.affected_services.length - 3}` : ''}
                  </span>
                  <span className={styles.resultTime}>
                    {r.timestamp ? new Date(r.timestamp * 1000).toLocaleTimeString() : '--'}
                  </span>
                  <span className={styles.expandIcon}>{expandedId === r.incident_id ? '-' : '+'}</span>
                </div>
                {expandedId === r.incident_id && (
                  <div className={styles.resultBody}>
                    <div className={styles.resultSummary}>{r.summary}</div>
                    {r.rca_response && (
                      <div className={styles.rcaResponse}>
                        <span className={styles.rcaLabel}>RCA Analysis</span>
                        <div className={styles.rcaText}>{r.rca_response}</div>
                      </div>
                    )}
                    <div className={styles.resultMeta}>
                      <span>Confidence: {Math.round((r.confidence || 0) * 100)}%</span>
                      <span>Status: {r.status}</span>
                      <span>Services: {r.affected_services?.join(', ')}</span>
                    </div>
                  </div>
                )}
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
};

export { TracesPage };
