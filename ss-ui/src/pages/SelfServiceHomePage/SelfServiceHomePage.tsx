import React, { useState, useCallback, useEffect } from 'react';
import { useAuth } from '../../contexts';
import { useProjectKey } from '../../contexts';
import { AgentChatInterface } from '../../components/AgentChatInterface';
import { ChatHistorySidebar } from '../../components/ChatHistorySidebar';
import { AgentChatClient } from '../../services/api/agent-chat';
import { ConversationListItem } from '../../services/models/agent-chat';
import styles from './SelfServiceHomePage.module.scss';

/**
 * Self-Service home page.
 *
 * Layout:
 *   ┌──────────────────┬─────────────────────────────────────┐
 *   │  Chat History     │         Chat Interface              │
 *   │  (collapsible)    │                                     │
 *   └──────────────────┴─────────────────────────────────────┘
 *
 * No project sidebar, no feature cards — just conversations.
 */
const SelfServiceHomePage: React.FC = () => {
  const { isAuthenticated, getAuthHeaders } = useAuth();
  const projectKey = useProjectKey();

  const [conversations, setConversations] = useState<ConversationListItem[]>([]);
  const [activeConvId, setActiveConvId] = useState<string | null>(null);
  const [historyCollapsed, setHistoryCollapsed] = useState(false);

  // ── Load conversation list ────────────────────────────────────────
  const refreshConversations = useCallback(async () => {
    if (!isAuthenticated) return;
    try {
      const list = await AgentChatClient.listConversations(getAuthHeaders());
      setConversations(list);
    } catch {
      setConversations([]);
    }
  }, [isAuthenticated, getAuthHeaders]);

  useEffect(() => {
    refreshConversations();
  }, [refreshConversations]);

  // ── Handlers ──────────────────────────────────────────────────────
  const handleSelectConversation = useCallback((id: string) => {
    setActiveConvId(id);
  }, []);

  const handleNewChat = useCallback(() => {
    setActiveConvId(null);
  }, []);

  const handleConversationCreated = useCallback(
    (convId: string) => {
      setActiveConvId(convId);
      refreshConversations();
    },
    [refreshConversations]
  );

  const handleTitleUpdated = useCallback((convId: string, title: string) => {
    setConversations((prev) => prev.map((c) => (c.id === convId ? { ...c, title } : c)));
  }, []);

  const handleRename = useCallback(
    async (convId: string, title: string) => {
      try {
        await AgentChatClient.renameConversation(convId, title, getAuthHeaders());
        setConversations((prev) => prev.map((c) => (c.id === convId ? { ...c, title } : c)));
        refreshConversations();
      } catch {
        /* ignore */
      }
    },
    [getAuthHeaders, refreshConversations]
  );

  const handleDelete = useCallback(
    async (convId: string) => {
      try {
        await AgentChatClient.deleteConversation(convId, getAuthHeaders());
        setConversations((prev) => prev.filter((c) => c.id !== convId));
        if (activeConvId === convId) {
          setActiveConvId(null);
        }
      } catch {
        /* ignore */
      }
    },
    [getAuthHeaders, activeConvId]
  );

  // ── Render ────────────────────────────────────────────────────────
  return (
    <div className={styles.pageWrapper}>
      <div className={styles.chatArea}>
        {isAuthenticated ? (
          <>
            <AgentChatInterface
              conversationId={activeConvId}
              projectKey={projectKey}
              onConversationCreated={handleConversationCreated}
              onTitleUpdated={handleTitleUpdated}
            />
          </>
        ) : (
          <div className={styles.welcomePanel}>
            <div className={styles.welcomeIcon}>✦</div>
            <h2 className={styles.welcomeTitle}>Self-Service Agent</h2>
            <p className={styles.welcomeSubtitle}>
              Log in to start a conversation with the ChatOps assistant.
            </p>
          </div>
        )}
      </div>

      <ChatHistorySidebar
        conversations={conversations}
        activeConvId={activeConvId}
        onSelect={handleSelectConversation}
        onNewChat={handleNewChat}
        onDelete={handleDelete}
        onRename={handleRename}
        isCollapsed={historyCollapsed}
        onToggle={() => setHistoryCollapsed(!historyCollapsed)}
      />
    </div>
  );
};

export { SelfServiceHomePage };
