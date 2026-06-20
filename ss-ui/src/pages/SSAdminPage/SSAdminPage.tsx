import React, { useState, useEffect } from 'react';
import { useAuth } from '../../contexts';
import styles from './SSAdminPage.module.scss';

interface McpServer {
  name: string;
  url: string;
  enabled: boolean;
}

const USE_CASE_LABELS: Record<string, string> = {
  dark_noc: 'Dark NOC — Network Operations Center',
  base: 'Base — General ChatOps',
  loyalty_program: 'Loyalty Program — BK Franchise',
};

const SSAdminPage: React.FC = () => {
  const { getAuthHeaders } = useAuth();
  const [useCase, setUseCase] = useState('--');
  const [mcpServers, setMcpServers] = useState<McpServer[]>([]);
  const [ssHealthy, setSsHealthy] = useState<boolean | null>(null);
  const [kadbHealthy, setKadbHealthy] = useState<boolean | null>(null);
  const [agents, setAgents] = useState<string[]>([]);
  const [workflows, setWorkflows] = useState<string[]>([]);
  const [workflowNodeCount, setWorkflowNodeCount] = useState(0);
  const [availableUseCases, setAvailableUseCases] = useState<string[]>([]);
  const [switchingUseCase, setSwitchingUseCase] = useState(false);
  const [useCaseMessage, setUseCaseMessage] = useState<string | null>(null);
  const [langfuseOk, setLangfuseOk] = useState<boolean | null>(null);
  const [inviteEmail, setInviteEmail] = useState('');
  const [inviteResult, setInviteResult] = useState<string | null>(null);
  const [inviteLoading, setInviteLoading] = useState(false);

  useEffect(() => {
    let cancelled = false;
    const baseUrl = process.env.REACT_APP_CHAT_API_URL || '/api/v1/';

    async function loadData() {
      // Load config from ss-backend (also serves as health check)
      try {
        const resp = await fetch(`${baseUrl}workflow/config`, {
          headers: { ...getAuthHeaders() },
        });
        if (!cancelled) {
          setSsHealthy(resp.ok);
          if (resp.ok) {
            const data = await resp.json();
            setUseCase(data.use_case || '--');
            setAvailableUseCases(data.available_use_cases || []);
            setWorkflows(data.workflows || []);
            setAgents(data.agents || []);
            setWorkflowNodeCount(data.workflow_node_count || 0);
            setMcpServers(data.mcp_servers || []);
            setKadbHealthy(true);
          }
        }
      } catch {
        if (!cancelled) { setSsHealthy(false); setKadbHealthy(false); }
      }

      // Check Langfuse connectivity
      try {
        const resp = await fetch(`${baseUrl}observability/traces?limit=1`, {
          headers: { ...getAuthHeaders() },
        });
        if (!cancelled) setLangfuseOk(resp.ok);
      } catch {
        if (!cancelled) setLangfuseOk(false);
      }

      // MCP server list is now loaded from workflow/config API.
    }

    loadData();
    return () => { cancelled = true; };
  }, [getAuthHeaders]);

  const sendInvite = async () => {
    setInviteLoading(true);
    setInviteResult(null);
    try {
      const resp = await fetch(`${process.env.REACT_APP_CHAT_API_URL || '/api/v1/'}auth/invitations`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', ...getAuthHeaders() },
        body: JSON.stringify({ email: inviteEmail || null }),
      });
      if (resp.ok) {
        const data = await resp.json();
        setInviteResult(data.invite_url || 'Invite created');
        setInviteEmail('');
      } else {
        const err = await resp.json().catch(() => ({}));
        setInviteResult(`Error: ${(err as { detail?: string }).detail || resp.statusText}`);
      }
    } catch {
      setInviteResult('Failed to create invitation');
    } finally {
      setInviteLoading(false);
    }
  };

  const switchUseCase = async (newUc: string) => {
    if (newUc === useCase || switchingUseCase) return;
    setSwitchingUseCase(true);
    setUseCaseMessage(null);
    try {
      const resp = await fetch(`${process.env.REACT_APP_CHAT_API_URL || '/api/v1/'}workflow/switch-use-case`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', ...getAuthHeaders() },
        body: JSON.stringify({ use_case: newUc }),
      });
      if (resp.ok) {
        const data = await resp.json();
        setUseCase(data.use_case);
        setWorkflows(data.workflows || []);
        setAgents(data.agents || []);
        setUseCaseMessage(`Switched to ${data.use_case}`);
      } else {
        const err = await resp.json().catch(() => ({}));
        setUseCaseMessage(`Error: ${(err as { detail?: string }).detail || resp.statusText}`);
      }
    } catch {
      setUseCaseMessage('Failed to switch use case');
    } finally {
      setSwitchingUseCase(false);
    }
  };

  const toggleMcp = async (name: string) => {
    const current = mcpServers.find((s) => s.name === name);
    if (!current) return;
    const nextEnabled = !current.enabled;

    // Optimistic UI update
    setMcpServers((prev) =>
      prev.map((s) => (s.name === name ? { ...s, enabled: nextEnabled } : s)),
    );

    try {
      const baseUrl = process.env.REACT_APP_CHAT_API_URL || '/api/v1/';
      const resp = await fetch(`${baseUrl}workflow/mcp-server`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', ...getAuthHeaders() },
        body: JSON.stringify({ server_name: name, enabled: nextEnabled }),
      });
      if (!resp.ok) {
        // Roll back on backend rejection/failure
        setMcpServers((prev) =>
          prev.map((s) => (s.name === name ? { ...s, enabled: current.enabled } : s)),
        );
      }
    } catch {
      // Roll back on transport failures
      setMcpServers((prev) =>
        prev.map((s) => (s.name === name ? { ...s, enabled: current.enabled } : s)),
      );
    }
  };

  return (
    <div className={styles.page}>
      <div>
        <h1 className={styles.pageTitle}>Admin</h1>
        <p className={styles.pageSubtitle}>Self-service agent configuration and system status</p>
      </div>

      <div className={styles.grid}>
        <div className={styles.card}>
          <h2 className={styles.cardTitle}>Use Case</h2>
          <div className={styles.statusRow}>
            <span className={styles.statusLabel}>Active</span>
            <span className={`${styles.statusValue} ${styles.ok}`}>{useCase}</span>
          </div>
          <div className={styles.selectWrapper}>
            <select
              className={styles.select}
              value={useCase}
              disabled={switchingUseCase}
              onChange={(e) => switchUseCase(e.target.value)}
            >
              {availableUseCases.map((uc) => (
                <option key={uc} value={uc}>{USE_CASE_LABELS[uc] || uc}</option>
              ))}
              {!availableUseCases.includes(useCase) && useCase !== '--' && (
                <option value={useCase}>{USE_CASE_LABELS[useCase] || useCase}</option>
              )}
            </select>
            {switchingUseCase && <span className={styles.selectNote}>Switching...</span>}
            {useCaseMessage && (
              <span className={useCaseMessage.startsWith('Error') ? styles.inviteError : styles.selectNote}>
                {useCaseMessage}
              </span>
            )}
          </div>
          <div className={styles.statusRow}>
            <span className={styles.statusLabel}>Workflows</span>
            <span className={styles.healthValue}>{workflows.join(', ') || '--'}</span>
          </div>
          <div className={styles.statusRow}>
            <span className={styles.statusLabel}>Agents available</span>
            <span className={styles.healthValue}>
              {agents.length || '--'}{workflowNodeCount > 0 ? ` (${workflowNodeCount} used in active workflow)` : ''}
            </span>
          </div>
        </div>

        <div className={styles.card}>
          <h2 className={styles.cardTitle}>System Health</h2>
          <div className={styles.healthGrid}>
            <div className={styles.healthRow}>
              <span className={styles.healthLabel}>ss-backend</span>
              <span className={`${styles.badge} ${ssHealthy === null ? styles.badgeWarn : ssHealthy ? styles.badgeOk : styles.badgeError}`}>
                {ssHealthy === null ? 'Checking...' : ssHealthy ? 'Healthy' : 'Unhealthy'}
              </span>
            </div>
            <div className={styles.healthRow}>
              <span className={styles.healthLabel}>KADB service</span>
              <span className={`${styles.badge} ${kadbHealthy === null ? styles.badgeWarn : kadbHealthy ? styles.badgeOk : styles.badgeError}`}>
                {kadbHealthy === null ? 'Checking...' : kadbHealthy ? 'Connected' : 'Unreachable'}
              </span>
            </div>
            <div className={styles.healthRow}>
              <span className={styles.healthLabel}>MCP servers</span>
              <span className={`${styles.badge} ${styles.badgeOk}`}>
                {mcpServers.filter((s) => s.enabled).length}/{mcpServers.length} enabled
              </span>
            </div>
            <div className={styles.healthRow}>
              <span className={styles.healthLabel}>Langfuse tracing</span>
              <span className={`${styles.badge} ${langfuseOk === null ? styles.badgeWarn : langfuseOk ? styles.badgeOk : styles.badgeError}`}>
                {langfuseOk === null ? 'Checking...' : langfuseOk ? 'Connected' : 'Not connected'}
              </span>
            </div>
          </div>
        </div>

        <div className={styles.card}>
          <h2 className={styles.cardTitle}>MCP Servers</h2>
          <div className={styles.mcpList}>
            {mcpServers.map((server) => (
              <div key={server.name} className={styles.mcpItem}>
                <div>
                  <div className={styles.mcpName}>{server.name}</div>
                  <div className={styles.mcpUrl}>{server.url}</div>
                </div>
                <label className={styles.toggle}>
                  <input
                    type="checkbox"
                    className={styles.toggleInput}
                    checked={server.enabled}
                    onChange={() => toggleMcp(server.name)}
                  />
                  <span className={styles.toggleSlider} />
                </label>
              </div>
            ))}
          </div>
        </div>

        <div className={styles.card}>
          <h2 className={styles.cardTitle}>User Invitations</h2>
          <p className={styles.cardSubtext}>Send invite links to new users. Only admins can create invitations.</p>
          <div className={styles.inviteRow}>
            <input
              type="email"
              className={styles.inviteInput}
              placeholder="Email (optional)"
              value={inviteEmail}
              onChange={(e) => setInviteEmail(e.target.value)}
            />
            <button
              className={styles.inviteBtn}
              onClick={sendInvite}
              disabled={inviteLoading}
            >
              {inviteLoading ? 'Sending...' : 'Create Invite'}
            </button>
          </div>
          {inviteResult && (
            <div className={inviteResult.startsWith('Error') ? styles.inviteError : styles.inviteSuccess}>
              {inviteResult.startsWith('http') ? (
                <span>
                  Invite link: <a href={inviteResult} target="_blank" rel="noopener noreferrer" className={styles.inviteLink}>{inviteResult}</a>
                </span>
              ) : inviteResult}
            </div>
          )}
        </div>

        <div className={styles.card}>
          <h2 className={styles.cardTitle}>KADB Connection</h2>
          <div className={styles.statusRow}>
            <span className={`${styles.statusDot} ${kadbHealthy === null ? '' : kadbHealthy ? styles.connected : styles.disconnected}`} />
            <span className={styles.statusLabel}>
              {kadbHealthy === null ? 'Checking...' : kadbHealthy ? 'Connected' : 'Disconnected'}
            </span>
            <span className={`${styles.statusValue} ${kadbHealthy ? styles.ok : styles.fail}`}>
              {kadbHealthy === null ? '--' : kadbHealthy ? 'OK' : 'ERROR'}
            </span>
          </div>
        </div>
      </div>
    </div>
  );
};

export { SSAdminPage };
