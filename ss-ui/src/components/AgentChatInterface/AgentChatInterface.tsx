import React, { useState, useCallback, useEffect, useRef } from 'react';
import { useAuth, useAppMode } from '../../contexts';
import { AgentChatClient } from '../../services/api/agent-chat';
import { SourceReference, SourcePreviewResponse, SourcePreviewData, SourcePreviewTableData, StreamEvent, ProposedAction, ApprovedAction, ThinkingStep } from '../../services/models/agent-chat';
import { Button, Badge, TextInput, Text, Spinner, FlexRow, Tooltip } from '@epam/uui';
import { IoSend, IoChevronDown, IoCopyOutline, IoCheckmarkOutline, IoRefreshOutline } from 'react-icons/io5';
import { ThinkingPanel } from './ThinkingPanel';
import styles from './AgentChatInterface.module.scss';

interface ChatMessage {
  id: string;
  role: 'human' | 'ai';
  content: string;
  intent?: string;
  sources?: SourceReference[];
  activeTool?: string;
  isStreaming?: boolean;
  /** When status is awaiting_approval */
  status?: string;
  sessionId?: string;
  proposedActions?: ProposedAction[];
  riskLevel?: string;
  requiresApproval?: boolean;
  confidence?: number;
  steps?: ThinkingStep[];
  thinkingCollapsed?: boolean;
  thinkingStartTime?: number;
}

interface SourcePreviewState {
  isOpen: boolean;
  isLoading: boolean;
  previewUrl: string | null;
  filename: string | null;
  contentType: string | null;
  mode: string | null;
  message: string | null;
  previewData: SourcePreviewData | null;
  selectedSheet: string | null;
}

/** Format a preview cell into displayable text. */
const formatPreviewCell = (value: unknown): string => {
  if (value === null || value === undefined) {
    return '';
  }
  if (typeof value === 'string') {
    return value;
  }
  if (typeof value === 'number' || typeof value === 'boolean' || typeof value === 'bigint') {
    return String(value);
  }

  try {
    return JSON.stringify(value);
  } catch {
    return String(value);
  }
};

const SendIcon = () => <IoSend />;

/** Self-Service AI avatar — ChatOps assistant bot icon */
const SsAiIcon = () => (
  <svg width="22" height="22" viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg">
    {/* Head */}
    <rect x="5" y="7" width="14" height="10" rx="3" stroke="#58a6ff" strokeWidth="1.6" />
    {/* Eyes */}
    <circle cx="9" cy="12" r="1.2" fill="#58a6ff" />
    <circle cx="15" cy="12" r="1.2" fill="#58a6ff" />
    {/* Antenna */}
    <line x1="12" y1="7" x2="12" y2="4" stroke="#58a6ff" strokeWidth="1.4" strokeLinecap="round" />
    <circle cx="12" cy="3.2" r="1" fill="#58a6ff" opacity="0.8" />
    {/* Ears / side connectors */}
    <line x1="5" y1="11" x2="3" y2="11" stroke="#58a6ff" strokeWidth="1.3" strokeLinecap="round" />
    <line x1="19" y1="11" x2="21" y2="11" stroke="#58a6ff" strokeWidth="1.3" strokeLinecap="round" />
    {/* Mouth — subtle smile */}
    <path d="M9.5 14.5 Q12 16 14.5 14.5" stroke="#58a6ff" strokeWidth="1.2" strokeLinecap="round" fill="none" />
  </svg>
);

/** User avatar — person icon with subtle stroke */
const UserIcon = () => (
  <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
    <circle cx="12" cy="8" r="4" />
    <path d="M20 21v-2a4 4 0 00-4-4H8a4 4 0 00-4 4v2" />
  </svg>
);

/** Empty state — chat-with-sparkle icon */
const EmptyStateIcon = () => (
  <svg width="36" height="36" viewBox="0 0 40 40" fill="none" xmlns="http://www.w3.org/2000/svg">
    <rect x="4" y="6" width="26" height="20" rx="4" stroke="currentColor" strokeWidth="1.8" opacity="0.6" />
    <path d="M10 14h14M10 18h9" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" opacity="0.4" />
    <circle cx="31" cy="11" r="6" fill="currentColor" opacity="0.15" />
    <path d="M31 8v6M28 11h6" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" opacity="0.65" />
  </svg>
);

const INTENT_LABELS: Record<string, string> = {
  rag: 'Knowledge Base',
  graph_rag: 'Knowledge Graph',
  web_search: 'Web Search',
  general_llm: 'General',
};

interface AgentChatInterfaceProps {
  conversationId: string | null;
  projectKey: string | null;
  initialPrompt?: string;
  onConversationCreated: (convId: string) => void;
  onTitleUpdated?: (convId: string, title: string) => void;
}

const AgentChatInterface: React.FC<AgentChatInterfaceProps> = ({
  conversationId,
  projectKey,
  initialPrompt,
  onConversationCreated,
  onTitleUpdated,
}) => {
  const { getAuthHeaders } = useAuth();
  const { isSelfService } = useAppMode();
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [inputValue, setInputValue] = useState('');
  const [isLoading, setIsLoading] = useState(false);
  const [currentIntent, setCurrentIntent] = useState<string | null>(null);
  const [, setActiveTool] = useState<string | null>(null);
  
  const messagesEndRef = useRef<HTMLDivElement>(null);
  const messagesAreaRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);
  const prevConvIdRef = useRef<string | null>(null);
  const initialPromptSentRef = useRef(false);
  const skipNextHistoryRef = useRef(false);
  const stepsRef = useRef<ThinkingStep[]>([]);
  const stepStartTimesRef = useRef<Map<string, number>>(new Map());
  const [copiedMsgId, setCopiedMsgId] = useState<string | null>(null);
  const [editingActions, setEditingActions] = useState<Record<string, boolean>>({});
  const [editedActions, setEditedActions] = useState<Record<string, ProposedAction[]>>({});
  const [showScrollBtn, setShowScrollBtn] = useState(false);
  const [selectedForApproval, setSelectedForApproval] = useState<Record<string, number[]>>({});
  const [approvingMsgId, setApprovingMsgId] = useState<string | null>(null);
  const [approveErrors, setApproveErrors] = useState<Record<string, string>>({});
  const [sourcePreview, setSourcePreview] = useState<SourcePreviewState>({
    isOpen: false,
    isLoading: false,
    previewUrl: null,
    filename: null,
    contentType: null,
    mode: null,
    message: null,
    previewData: null,
    selectedSheet: null,
  });

  const activeTablePreview: SourcePreviewTableData | null = sourcePreview.previewData?.sheets?.length
    ? (sourcePreview.previewData.sheets.find((sheet) => sheet.name === sourcePreview.selectedSheet) ?? sourcePreview.previewData.sheets[0])
    : sourcePreview.previewData;

  const previewMetadataEntries = Object.entries(sourcePreview.previewData?.metadata || {}).filter(([, value]) => {
    if (value === null || value === undefined || value === '') {
      return false;
    }
    if (Array.isArray(value)) {
      return value.length > 0;
    }
    return true;
  });

  const isAtBottom = () => {
    const el = messagesAreaRef.current;
    if (!el) return true;
    return el.scrollHeight - el.scrollTop - el.clientHeight < 100;
  };

  const scrollToBottom = useCallback(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
    setShowScrollBtn(false);
  }, []);

  /** Reset the source preview modal state. */
  const closeSourcePreview = useCallback(() => {
    setSourcePreview({
      isOpen: false,
      isLoading: false,
      previewUrl: null,
      filename: null,
      contentType: null,
      mode: null,
      message: null,
      previewData: null,
      selectedSheet: null,
    });
  }, []);

  /** Check whether the source can be rendered inline in the modal. */
  const isInlinePreviewable = useCallback((contentType?: string | null) => {
    if (!contentType) return true;
    const normalized = contentType.toLowerCase();
    return (
      normalized.startsWith('image/') ||
      normalized.startsWith('text/') ||
      normalized === 'application/pdf' ||
      normalized.includes('json') ||
      normalized.includes('xml')
    );
  }, []);

  const handleScroll = useCallback(() => {
    const el = messagesAreaRef.current;
    if (!el) return;
    setShowScrollBtn(el.scrollHeight - el.scrollTop - el.clientHeight >= 100);
  }, []);

  /** Open the best available preview for a cited source. */
  const handleSourceClick = useCallback(async (src: SourceReference) => {
    if (!src.chunk_id) {
      if (src.page_url && /^https?:\/\//i.test(src.page_url)) {
        window.open(src.page_url, '_blank', 'noopener,noreferrer');
        return;
      }

      setSourcePreview({
        isOpen: true,
        isLoading: false,
        previewUrl: null,
        filename: src.title ?? 'Source preview',
        contentType: null,
        mode: 'unavailable',
        message: 'Preview is not available for this source.',
        previewData: null,
        selectedSheet: null,
      });
      return;
    }

    setSourcePreview({
      isOpen: true,
      isLoading: true,
      previewUrl: null,
      filename: src.title ?? 'Source preview',
      contentType: null,
      mode: null,
      message: null,
      previewData: null,
      selectedSheet: null,
    });

    try {
      const preview: SourcePreviewResponse = await AgentChatClient.getSourcePreviewUrl(src.chunk_id, getAuthHeaders());
      if (preview.mode === 'external_url' && preview.preview_url) {
        closeSourcePreview();
        window.open(preview.preview_url, '_blank', 'noopener,noreferrer');
        return;
      }

      setSourcePreview({
        isOpen: true,
        isLoading: false,
        previewUrl: preview.preview_url ?? null,
        filename: preview.filename ?? src.title ?? 'Source preview',
        contentType: preview.content_type ?? null,
        mode: preview.mode ?? null,
        message: preview.message ?? null,
        previewData: preview.preview_data ?? null,
        selectedSheet: preview.preview_data?.active_sheet ?? preview.preview_data?.sheet_names?.[0] ?? null,
      });
    } catch (error) {
      setSourcePreview({
        isOpen: true,
        isLoading: false,
        previewUrl: null,
        filename: src.title ?? 'Source preview',
        contentType: null,
        mode: 'unavailable',
        message: error instanceof Error ? error.message : 'Failed to load source preview.',
        previewData: null,
        selectedSheet: null,
      });
    }
  }, [closeSourcePreview, getAuthHeaders]);

  useEffect(() => {
    if (isAtBottom()) {
      messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
    } else {
      setShowScrollBtn(true);
    }
  }, [messages]);

  useEffect(() => {
    inputRef.current?.focus();
  }, [conversationId]);

  useEffect(() => {
    if (conversationId !== prevConvIdRef.current) {
      prevConvIdRef.current = conversationId;

      if (!conversationId) {
        setMessages([]);
        setCurrentIntent(null);
        setActiveTool(null);
        stepsRef.current = [];
        initialPromptSentRef.current = false;
        return;
      }

      if (skipNextHistoryRef.current) {
        skipNextHistoryRef.current = false;
        return;
      }

      initialPromptSentRef.current = false;

      (async () => {
        try {
          const history = await AgentChatClient.getHistory(conversationId, getAuthHeaders());
          const restored: ChatMessage[] = history.turns
            .filter((t) => t.role === 'human' || t.role === 'ai')
            .map((t) => ({
              id: t.id,
              role: t.role as 'human' | 'ai',
              content: t.content,
              intent: t.intent ?? undefined,
              sources: t.sources ?? undefined,
            }));
          setMessages(restored);
          setCurrentIntent(null);
          setActiveTool(null);
        } catch {
          setMessages([]);
        }
      })();
    }
  }, [conversationId, getAuthHeaders]);

  useEffect(() => {
    if (initialPrompt && conversationId && !initialPromptSentRef.current && messages.length === 0) {
      initialPromptSentRef.current = true;
      setInputValue(initialPrompt);
      setTimeout(() => {
        sendMessage(initialPrompt, conversationId);
      }, 100);
    }
  }, [initialPrompt, conversationId, messages.length]);

  const sendMessage = useCallback(
    async (content: string, convId: string, regenerate?: { targetMsgId: string }) => {
      if (!content.trim() || isLoading) return;

      stepsRef.current = [];
      stepStartTimesRef.current.clear();

      let streamingMsgId: string;

      if (regenerate) {
        streamingMsgId = regenerate.targetMsgId;
        setMessages((prev) =>
          prev.map((m) =>
            m.id === streamingMsgId
              ? { id: streamingMsgId, role: 'ai' as const, content: '', isStreaming: true, steps: [], thinkingCollapsed: false, sources: undefined, intent: undefined, activeTool: undefined, proposedActions: undefined, requiresApproval: undefined, sessionId: undefined, riskLevel: undefined, confidence: undefined, thinkingStartTime: undefined }
              : m,
          ),
        );
      } else {
        streamingMsgId = `ai-${Date.now()}`;
        const userMsg: ChatMessage = {
          id: `user-${Date.now()}`,
          role: 'human',
          content: content.trim(),
        };
        const streamingMsg: ChatMessage = {
          id: streamingMsgId,
          role: 'ai',
          content: '',
          isStreaming: true,
          steps: [],
          thinkingCollapsed: false,
        };
        setMessages((prev) => [...prev, userMsg, streamingMsg]);
        setInputValue('');
      }

      setIsLoading(true);
      setCurrentIntent(null);
      setActiveTool(null);

      // ── Streaming typewriter state ──
      // Tokens arrive in bursts from the LLM. We accumulate the full text in
      // `receivedText` and use a setInterval to reveal it gradually in the UI,
      // producing a smooth typing animation regardless of network timing.
      let receivedText = '';
      let displayedLen = 0;
      let streamDone = false;
      let donePayload: Record<string, unknown> | null = null;
      let typingTimer: ReturnType<typeof setInterval> | null = null;

      const CHARS_PER_TICK = 3;   // characters to reveal per interval
      const TICK_MS = 16;         // ~60fps

      const startTyping = () => {
        if (typingTimer) return;
        typingTimer = setInterval(() => {
          if (displayedLen < receivedText.length) {
            const nextLen = Math.min(displayedLen + CHARS_PER_TICK, receivedText.length);
            const visibleText = receivedText.slice(0, nextLen);
            displayedLen = nextLen;
            setMessages((prev) =>
              prev.map((m) =>
                m.id === streamingMsgId
                  ? { ...m, content: visibleText }
                  : m,
              ),
            );
          } else if (streamDone && donePayload) {
            // All text revealed and stream is done — finalize
            if (typingTimer) { clearInterval(typingTimer); typingTimer = null; }
            const dp = donePayload;
            const finalSources = (dp?.sources as SourceReference[]) ?? [];
            const finalIntent = (dp?.intent as string) ?? '';
            const updatedTitle = (dp?.title as string) ?? null;
            const doneStatus = (dp?.status as string) ?? 'completed';
            const sessionId = (dp?.session_id as string) ?? undefined;
            const proposedActions = (dp?.proposed_actions as ProposedAction[]) ?? [];
            const riskLevel = (dp?.risk_level as string) ?? undefined;
            const requiresApproval = (dp?.requires_approval as boolean) ?? (doneStatus === 'awaiting_approval' && proposedActions.length > 0);
            const finalConfidence = (dp?.confidence as number) ?? undefined;
            const finalContent = (dp?.content as string) ?? '';
            if (updatedTitle && convId) {
              onTitleUpdated?.(convId, updatedTitle);
            }
            setMessages((prev) =>
              prev.map((m) =>
                m.id === streamingMsgId
                  ? {
                      ...m,
                      content: receivedText || finalContent,
                      sources: finalSources.length > 0 ? finalSources : m.sources,
                      intent: finalIntent || m.intent,
                      isStreaming: false,
                      activeTool: undefined,
                      status: doneStatus,
                      sessionId,
                      proposedActions: proposedActions.length > 0 ? proposedActions : undefined,
                      riskLevel,
                      requiresApproval,
                      confidence: finalConfidence,
                      steps: m.steps,
                      thinkingCollapsed: true,
                    }
                  : m,
              ),
            );
            setIsLoading(false);
          }
          // else: queue caught up, wait for more tokens or done event
        }, TICK_MS);
      };

      try {
        await AgentChatClient.sendMessageStream(
          convId,
          content.trim(),
          getAuthHeaders(),
          (event: StreamEvent) => {
            const data = event.data as Record<string, unknown>;
            switch (event.event) {
              case 'step_start': {
                const node = (data?.node as string) ?? '';
                const label = (data?.label as string) ?? 'Processing...';
                const isFirstStep = stepsRef.current.length === 0;
                stepStartTimesRef.current.set(node, Date.now());
                stepsRef.current = [
                  ...stepsRef.current.filter(s => s.id !== node),
                  { id: node, title: label, status: 'active' },
                ];
                setMessages((prev) =>
                  prev.map((m) =>
                    m.id === streamingMsgId
                      ? { ...m, steps: [...stepsRef.current], ...(isFirstStep ? { thinkingStartTime: Date.now() } : {}) }
                      : m,
                  ),
                );
                break;
              }

              case 'step_done': {
                const node = (data?.node as string) ?? '';
                const label = (data?.label as string) ?? '';
                const detail = (data?.detail as string | undefined) ?? undefined;
                const startTs = stepStartTimesRef.current.get(node);
                const durationMs = startTs !== undefined ? Date.now() - startTs : undefined;
                stepsRef.current = stepsRef.current.map(s =>
                  s.id === node ? { ...s, status: 'done' as const, title: label, detail, durationMs } : s,
                );
                setMessages((prev) =>
                  prev.map((m) =>
                    m.id === streamingMsgId
                      ? { ...m, steps: [...stepsRef.current] }
                      : m,
                  ),
                );
                break;
              }

              case 'step_token': {
                const node = (data?.node as string) ?? '';
                const token = (data?.token as string) ?? '';
                stepsRef.current = stepsRef.current.map(s =>
                  s.id === node ? { ...s, streamedContent: (s.streamedContent ?? '') + token } : s,
                );
                setMessages((prev) =>
                  prev.map((m) =>
                    m.id === streamingMsgId
                      ? { ...m, steps: [...stepsRef.current] }
                      : m,
                  ),
                );
                break;
              }

              // legacy no-op — kept for safety if any other emitter sends 'stage'
              case 'stage':
                break;

              case 'intent': {
                const intent = (data?.intent as string) ?? null;
                setCurrentIntent(intent);
                break;
              }

              case 'tool_start':
                setActiveTool((data?.tool as string) ?? null);
                setMessages((prev) =>
                  prev.map((m) =>
                    m.id === streamingMsgId
                      ? { ...m, activeTool: (data?.tool as string) ?? undefined }
                      : m,
                  ),
                );
                break;

              case 'tool_end':
                setActiveTool(null);
                break;

              case 'token':
                setMessages((prev) =>
                  prev.map((m) =>
                    m.id === streamingMsgId ? { ...m, thinkingCollapsed: true } : m,
                  ),
                );
                receivedText += (data?.token as string) ?? '';
                startTyping();
                break;

              case 'sources':
                setMessages((prev) =>
                  prev.map((m) =>
                    m.id === streamingMsgId
                      ? { ...m, sources: data as unknown as SourceReference[] }
                      : m,
                  ),
                );
                break;

              case 'done': {
                streamDone = true;
                donePayload = data;
                startTyping();
                break;
              }

              case 'title': {
                const newTitle = (data?.title as string) ?? null;
                if (newTitle && convId) {
                  onTitleUpdated?.(convId, newTitle);
                }
                break;
              }

              case 'error':
                if (typingTimer) { clearInterval(typingTimer); typingTimer = null; }
                // Mark any active step as failed
                stepsRef.current = stepsRef.current.map(s =>
                  s.status === 'active' ? { ...s, status: 'done' as const, detail: '⚠ Error occurred' } : s,
                );
                setMessages((prev) =>
                  prev.map((m) =>
                    m.id === streamingMsgId
                      ? {
                          ...m,
                          content: `Error: ${(data?.message as string) ?? 'Unknown error'}`,
                          isStreaming: false,
                          steps: [...stepsRef.current],
                          thinkingCollapsed: true,
                        }
                      : m,
                  ),
                );
                break;
            }
          },
        );
      } catch {
        if (typingTimer) { clearInterval(typingTimer); typingTimer = null; }
        setMessages((prev) =>
          prev.map((m) =>
            m.id === streamingMsgId
              ? {
                  ...m,
                  content: 'Sorry, something went wrong. Please try again.',
                  isStreaming: false,
                }
              : m,
          ),
        );
      } finally {
        setIsLoading(false);
        setActiveTool(null);
        stepsRef.current = [];
      }
    },
    [isLoading, getAuthHeaders, onTitleUpdated],
  );

  const handleSubmit = useCallback(async () => {
    if (!inputValue.trim() || isLoading) return;

    let convId = conversationId;
    if (!convId) {
      try {
        const conv = await AgentChatClient.createConversation(
          projectKey,
          null,
          getAuthHeaders(),
        );
        convId = conv.id;
        skipNextHistoryRef.current = true;
        onConversationCreated(conv.id);
      } catch {
        return;
      }
    }

    await sendMessage(inputValue, convId);
  }, [inputValue, isLoading, conversationId, projectKey, getAuthHeaders, onConversationCreated, sendMessage]);

  const handleKeyDown = useCallback(
    (e: React.KeyboardEvent) => {
      if (e.key === 'Enter' && !e.shiftKey) {
        e.preventDefault();
        handleSubmit();
      }
    },
    [handleSubmit],
  );

  const toggleActionSelection = useCallback((msgId: string, index: number, total: number) => {
    setSelectedForApproval((prev) => {
      const current = prev[msgId] ?? Array.from({ length: total }, (_, i) => i);
      const next = current.includes(index)
        ? current.filter((i) => i !== index)
        : [...current, index].sort((a, b) => a - b);
      return { ...prev, [msgId]: next };
    });
  }, []);

  const handleApprove = useCallback(
    async (msgId: string) => {
      const msg = messages.find((m) => m.id === msgId);
      if (!msg?.sessionId || !msg.proposedActions?.length) return;
      const total = msg.proposedActions.length;
      const selected = selectedForApproval[msgId] ?? Array.from({ length: total }, (_, i) => i);
      const approvedActions: ApprovedAction[] = selected.map((i) => {
        const a = msg.proposedActions![i];
        return {
          action_type: a.action_type ?? a.action,
          action: a.action ?? a.action_type,
          target: a.target,
        };
      });
      setApproveErrors((prev) => { const next = { ...prev }; delete next[msgId]; return next; });
      setApprovingMsgId(msgId);
      try {
        const result = await AgentChatClient.approve(
          msg.sessionId,
          approvedActions,
          getAuthHeaders(),
        );
        const approvedSummary = approvedActions.map(a => a.action_type ?? a.action ?? 'action').join(', ');
        setMessages((prev) =>
          prev
            .map((m) =>
              m.id === msgId
                ? {
                    ...m,
                    proposedActions: undefined,
                    sessionId: undefined,
                    requiresApproval: undefined,
                    status: 'approved',
                    riskLevel: undefined,
                  }
                : m,
            )
            .concat(
              {
                id: `approve-choice-${msgId}-${Date.now()}`,
                role: 'human' as const,
                content: `Approved: ${approvedSummary}`,
              },
              {
                id: `approve-result-${msgId}-${Date.now()}`,
                role: 'ai' as const,
                content: result.response || 'Actions executed successfully.',
                isStreaming: false,
              },
            ),
        );
        setSelectedForApproval((prev) => {
          const next = { ...prev };
          delete next[msgId];
          return next;
        });
      } catch (err) {
        setApproveErrors((prev) => ({ ...prev, [msgId]: err instanceof Error ? err.message : 'Approval failed' }));
      } finally {
        setApprovingMsgId(null);
      }
    },
    [messages, selectedForApproval, getAuthHeaders],
  );

  const handleReject = useCallback(async (msgId: string) => {
    const msg = messages.find((m) => m.id === msgId);
    if (!msg?.sessionId) return;

    setApprovingMsgId(msgId);
    try {
      // Call approve with empty actions = rejection
      const result = await AgentChatClient.approve(msg.sessionId, [], getAuthHeaders());
      setMessages((prev) =>
        prev
          .map((m) =>
            m.id === msgId
              ? {
                  ...m,
                  proposedActions: undefined,
                  sessionId: undefined,
                  requiresApproval: undefined,
                  status: 'rejected',
                  riskLevel: undefined,
                }
              : m,
          )
          .concat(
            {
              id: `reject-choice-${msgId}-${Date.now()}`,
              role: 'human' as const,
              content: 'Rejected all proposed actions',
            },
            {
              id: `reject-result-${msgId}-${Date.now()}`,
              role: 'ai' as const,
              content: result.response || 'No changes were applied.',
              isStreaming: false,
            },
          ),
      );
    } catch (err) {
      setApproveErrors((prev) => ({ ...prev, [msgId]: err instanceof Error ? err.message : 'Rejection failed' }));
    } finally {
      setApprovingMsgId(null);
    }

    setSelectedForApproval((prev) => {
      const next = { ...prev };
      delete next[msgId];
      return next;
    });
    setApproveErrors((prev) => { const next = { ...prev }; delete next[msgId]; return next; });
  }, [messages, getAuthHeaders]);

  const handleModify = useCallback((msgId: string) => {
    const msg = messages.find((m) => m.id === msgId);
    if (!msg?.proposedActions) return;
    setEditedActions((prev) => ({ ...prev, [msgId]: msg.proposedActions!.map(a => ({ ...a })) }));
    setEditingActions((prev) => ({ ...prev, [msgId]: true }));
  }, [messages]);

  const handleEditField = useCallback((msgId: string, index: number, field: string, value: unknown) => {
    setEditedActions((prev) => {
      const actions = [...(prev[msgId] || [])];
      actions[index] = { ...actions[index], [field]: value };
      return { ...prev, [msgId]: actions };
    });
  }, []);

  const handleSaveEdits = useCallback((msgId: string) => {
    const edited = editedActions[msgId];
    if (!edited) return;
    setMessages((prev) => prev.map((m) => m.id === msgId ? { ...m, proposedActions: edited } : m));
    setEditingActions((prev) => { const next = { ...prev }; delete next[msgId]; return next; });
    setEditedActions((prev) => { const next = { ...prev }; delete next[msgId]; return next; });
  }, [editedActions]);

  const handleCancelEdit = useCallback((msgId: string) => {
    setEditingActions((prev) => { const next = { ...prev }; delete next[msgId]; return next; });
    setEditedActions((prev) => { const next = { ...prev }; delete next[msgId]; return next; });
  }, []);

  const handleCopy = useCallback((msgId: string, content: string) => {
    navigator.clipboard.writeText(content).then(() => {
      setCopiedMsgId(msgId);
      setTimeout(() => setCopiedMsgId(null), 2000);
    });
  }, []);

  const handleRegenerate = useCallback((msgId: string, msgIndex: number) => {
    if (!conversationId || isLoading) return;
    const prevHuman = messages.slice(0, msgIndex).reverse().find(m => m.role === 'human');
    if (!prevHuman) return;
    sendMessage(prevHuman.content, conversationId, { targetMsgId: msgId });
  }, [conversationId, isLoading, messages, sendMessage]);

  return (
    <div className={styles.chatContainer}>
      <div className={styles.chatHeader}>
        <FlexRow cx={styles.headerRow} alignItems="center">
          <Text cx={styles.headerTitle} fontSize="14" fontWeight="600">
            ChatOps Assistant
          </Text>
        </FlexRow>
      </div>

      <div className={styles.messagesWrapper}>
      <div ref={messagesAreaRef} className={styles.messagesArea} onScroll={handleScroll}>
        {messages.length === 0 && (
          <div className={styles.emptyState}>
            <div className={styles.emptyIcon}>
              <EmptyStateIcon />
            </div>
            <Text cx={styles.emptyTitle} fontSize="16" fontWeight="600">
              Start a conversation
            </Text>
            <Text cx={styles.emptySubtitle} fontSize="14" color="secondary">
              Ask about incidents, run diagnostics, or explore your connected data sources
            </Text>
          </div>
        )}

        {messages.map((msg) => (
          <div
            key={msg.id}
            className={`${styles.message} ${msg.role === 'human' ? styles.userMessage : styles.assistantMessage}`}
          >
            <div className={styles.avatar}>
              {msg.role === 'human'
                ? <UserIcon />
                : <SsAiIcon />
              }
            </div>
            <div className={styles.messageContent}>
              <div className={styles.roleLabel}>
                {msg.role === 'human' ? 'You' : <><span style={{ color: 'var(--accent)' }}>✦</span> Assistant{msg.intent && <span className={styles.agentTag}>{INTENT_LABELS[msg.intent] ?? msg.intent}</span>}</>}
              </div>
              {msg.activeTool && msg.isStreaming && (
                <div className={styles.toolInfo}>
                  <div className={styles.toolDot} />
                  Using {INTENT_LABELS[msg.activeTool] ?? msg.activeTool}...
                </div>
              )}
              <p>{msg.content || (msg.isStreaming ? '' : '')}</p>
              {msg.steps && msg.steps.length > 0 && (
                <ThinkingPanel
                  steps={msg.steps}
                  isStreaming={msg.isStreaming ?? false}
                  collapsed={msg.thinkingCollapsed ?? false}
                  startTimeMs={msg.thinkingStartTime}
                  onToggleCollapse={() =>
                    setMessages((prev) =>
                      prev.map((m) =>
                        m.id === msg.id
                          ? { ...m, thinkingCollapsed: !m.thinkingCollapsed }
                          : m,
                      ),
                    )
                  }
                />
              )}
              {msg.isStreaming && !msg.content && (!msg.steps || msg.steps.length === 0) && (
                <div className={styles.thinkingIndicator}>
                  <Spinner />
                  <Text cx={styles.thinkingText} fontSize="12" color="secondary">
                    Thinking...
                  </Text>
                </div>
              )}
              {msg.sources && msg.sources.length > 0 && (
                <div className={styles.sourcesList}>
                  <span className={styles.sourcesLabel}>Sources</span>
                  {msg.sources.map((src, i) => (
                    <span key={i} className={styles.sourceItem}>
                      <Badge
                        cx={styles.sourceBadge}
                        caption={src.mcp_server || src.source_type || 'unknown'}
                        color={src.source_type === 'kadb' ? 'warning' : src.source_type === 'mcp' ? 'info' : 'neutral'}
                        size="18"
                        fill="outline"
                      />
                      <button
                        type="button"
                        className={styles.sourceLink}
                        onClick={() => handleSourceClick(src)}
                      >
                        {src.title || src.page_url || 'Unknown'}
                      </button>
                    </span>
                  ))}
                </div>
              )}
              {msg.role === 'ai' && !msg.isStreaming && msg.content && (
                <div className={styles.msgActions}>
                  <Tooltip content={copiedMsgId === msg.id ? 'Copied!' : 'Copy response'} placement="top">
                    <button
                      className={`${styles.msgActionBtn} ${copiedMsgId === msg.id ? styles.msgActionBtnDone : ''}`}
                      onClick={() => handleCopy(msg.id, msg.content)}
                    >
                      {copiedMsgId === msg.id ? <IoCheckmarkOutline size={13} /> : <IoCopyOutline size={13} />}
                    </button>
                  </Tooltip>
                  <Tooltip content="Regenerate response" placement="top">
                    <button
                      className={styles.msgActionBtn}
                      onClick={() => handleRegenerate(msg.id, messages.indexOf(msg))}
                      disabled={isLoading}
                    >
                      <IoRefreshOutline size={13} />
                    </button>
                  </Tooltip>
                </div>
              )}
              {msg.requiresApproval && msg.proposedActions && msg.proposedActions.length > 0 && msg.sessionId && (
                <div className={styles.actionPane}>
                  {msg.riskLevel && (
                    <span className={styles.actionPaneRisk}>Risk: {msg.riskLevel}</span>
                  )}
                  <div className={styles.actionPaneTitle}>
                    {editingActions[msg.id] ? 'Edit proposed actions' : 'Proposed actions (select to approve)'}
                  </div>
                  <ul className={styles.actionPaneList}>
                    {(editingActions[msg.id] ? (editedActions[msg.id] || msg.proposedActions) : msg.proposedActions).map((action, i) => {
                      const total = msg.proposedActions!.length;
                      const selected = selectedForApproval[msg.id] ?? Array.from({ length: total }, (_, j) => j);
                      const checked = selected.includes(i);
                      const isEditing = editingActions[msg.id];

                      if (isEditing) {
                        return (
                          <li key={i} className={styles.actionPaneItem}>
                            <div className={styles.editRow}>
                              <span className={styles.editLabel}>{action.action_type ?? action.action ?? 'action'}</span>
                              <div className={styles.editField}>
                                <span className={styles.editFieldLabel}>Target:</span>
                                <input
                                  type="text"
                                  className={styles.editInput}
                                  value={action.target ?? ''}
                                  onChange={(e) => handleEditField(msg.id, i, 'target', e.target.value)}
                                />
                              </div>
                              <div className={styles.editField}>
                                <label className={styles.editToggle}>
                                  <input
                                    type="checkbox"
                                    checked={!!action.dry_run}
                                    onChange={(e) => handleEditField(msg.id, i, 'dry_run', e.target.checked)}
                                  />
                                  <span>Dry run</span>
                                </label>
                              </div>
                              {action.reason && (
                                <div className={styles.editField}>
                                  <span className={styles.editFieldLabel}>Reason:</span>
                                  <input
                                    type="text"
                                    className={styles.editInput}
                                    value={action.reason ?? ''}
                                    onChange={(e) => handleEditField(msg.id, i, 'reason', e.target.value)}
                                  />
                                </div>
                              )}
                            </div>
                          </li>
                        );
                      }

                      const label = (action.action_type ?? action.action ?? 'action') + (action.target ? ` → ${action.target}` : '');
                      return (
                        <li key={i} className={styles.actionPaneItem}>
                          <label>
                            <input
                              type="checkbox"
                              checked={checked}
                              onChange={() => toggleActionSelection(msg.id, i, total)}
                              disabled={approvingMsgId === msg.id}
                            />
                            <span className={styles.actionLabel}>{label}</span>
                            {action.dry_run && <span className={styles.actionDryRun}> (dry run)</span>}
                          </label>
                          {action.reason && (
                            <div className={styles.actionReason}>{action.reason}</div>
                          )}
                        </li>
                      );
                    })}
                  </ul>
                  <div className={styles.actionPaneButtons}>
                    {editingActions[msg.id] ? (
                      <>
                        <Button caption="Save changes" color="primary" size="30" fill="solid" onClick={() => handleSaveEdits(msg.id)} />
                        <Button caption="Cancel" color="secondary" size="30" fill="outline" onClick={() => handleCancelEdit(msg.id)} />
                      </>
                    ) : (
                      <>
                        <Button
                          caption={approvingMsgId === msg.id ? 'Submitting…' : 'Approve selected'}
                          color="primary"
                          size="30"
                          fill="solid"
                          onClick={() => handleApprove(msg.id)}
                          isDisabled={approvingMsgId === msg.id}
                        />
                        <Button
                          caption="Modify"
                          color="primary"
                          size="30"
                          fill="outline"
                          onClick={() => handleModify(msg.id)}
                          isDisabled={approvingMsgId === msg.id}
                        />
                        <Button
                          caption="Reject all"
                          color="critical"
                          size="30"
                          fill="outline"
                          onClick={() => handleReject(msg.id)}
                          isDisabled={approvingMsgId === msg.id}
                        />
                      </>
                    )}
                  </div>
                  {approveErrors[msg.id] && (
                    <div className={styles.actionPaneError}>{approveErrors[msg.id]}</div>
                  )}
                </div>
              )}
            </div>
          </div>
        ))}
        <div ref={messagesEndRef} />
      </div>
      {showScrollBtn && (
        <button className={styles.scrollToBottomBtn} onClick={scrollToBottom}>
          <IoChevronDown />
        </button>
      )}
      </div>

      <div className={styles.inputArea}>
        <div className={styles.inputWrapper}>
          <TextInput
            cx={styles.textInput}
            value={inputValue}
            onValueChange={(val) => setInputValue(val ?? '')}
            onKeyDown={handleKeyDown}
            placeholder="Ask anything..."
            isDisabled={isLoading}
            size="36"
          />
          <Tooltip content="Send message" placement="top">
            <Button
              cx={styles.sendButton}
              icon={SendIcon}
              onClick={handleSubmit}
              isDisabled={!inputValue.trim() || isLoading}
              color="primary"
              size="36"
              fill="solid"
            />
          </Tooltip>
        </div>
      </div>
      {sourcePreview.isOpen && (
        <div className={styles.previewOverlay} onClick={closeSourcePreview}>
          <div className={styles.previewModal} onClick={(event) => event.stopPropagation()}>
            <div className={styles.previewHeader}>
              <div className={styles.previewTitle}>{sourcePreview.filename || 'Source preview'}</div>
              <Button caption="Close" fill="outline" color="secondary" onClick={closeSourcePreview} />
            </div>
            <div className={styles.previewBody}>
              {sourcePreview.isLoading ? (
                <div className={styles.previewFallback}>
                  <Spinner />
                  <Text fontSize="14" color="secondary">Loading source preview...</Text>
                </div>
              ) : sourcePreview.mode === 'text_preview' && sourcePreview.previewData?.text ? (
                <div className={styles.previewStructured}>
                  <div className={styles.previewMetaRow}>
                    <Text fontSize="12" color="secondary">
                      Showing {sourcePreview.previewData.preview_char_count ?? sourcePreview.previewData.text.length}
                      {' '}of {sourcePreview.previewData.total_char_count ?? sourcePreview.previewData.text.length} characters
                    </Text>
                    {sourcePreview.previewUrl && (
                      <a
                        className={styles.sourceLink}
                        href={sourcePreview.previewUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                      >
                        Open source file
                      </a>
                    )}
                  </div>
                  {previewMetadataEntries.length > 0 && (
                    <div className={styles.previewMetadataList}>
                      {previewMetadataEntries.map(([key, value]) => (
                        <span key={key} className={styles.previewMetadataItem}>
                          <strong>{key.replace(/_/g, ' ')}:</strong> {Array.isArray(value) ? value.join(', ') : formatPreviewCell(value)}
                        </span>
                      ))}
                    </div>
                  )}
                  <div className={styles.previewTextBlock}>
                    {sourcePreview.previewData.text}
                  </div>
                  {sourcePreview.previewData.is_truncated && (
                    <Text cx={styles.previewHint} fontSize="12" color="secondary">
                      This preview is truncated to the first {sourcePreview.previewData.preview_char_count ?? sourcePreview.previewData.text.length} characters.
                    </Text>
                  )}
                </div>
              ) : sourcePreview.mode === 'table_preview' && sourcePreview.previewData ? (
                <div className={styles.previewStructured}>
                  <div className={styles.previewMetaRow}>
                    <Text fontSize="12" color="secondary">
                      Showing {activeTablePreview?.preview_row_count ?? activeTablePreview?.rows?.length ?? 0}
                      {' '}of {activeTablePreview?.total_rows ?? activeTablePreview?.rows?.length ?? 0} rows
                      {' '}across {activeTablePreview?.column_count ?? activeTablePreview?.columns?.length ?? 0} columns
                    </Text>
                    {sourcePreview.previewUrl && (
                      <a
                        className={styles.sourceLink}
                        href={sourcePreview.previewUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                      >
                        Open source file
                      </a>
                    )}
                  </div>
                  {(sourcePreview.previewData.sheets?.length ?? 0) > 1 && (
                    <div className={styles.previewSheetTabs}>
                      {sourcePreview.previewData.sheets?.map((sheet) => (
                        <button
                          key={sheet.name}
                          type="button"
                          className={`${styles.previewSheetTab} ${sheet.name === activeTablePreview?.name ? styles.previewSheetTabActive : ''}`}
                          onClick={() => setSourcePreview((prev) => ({ ...prev, selectedSheet: sheet.name ?? null }))}
                        >
                          {sheet.name}
                        </button>
                      ))}
                    </div>
                  )}
                  <div className={styles.previewTableWrap}>
                    <table className={styles.previewTable}>
                      <thead>
                        <tr>
                          {(activeTablePreview?.columns || []).map((column, index) => (
                            <th key={`${column ?? 'column'}-${index}`}>{column || `Column ${index + 1}`}</th>
                          ))}
                        </tr>
                      </thead>
                      <tbody>
                        {(activeTablePreview?.rows || []).map((row, rowIndex) => (
                          <tr key={`row-${rowIndex}`}>
                            {row.map((cell, cellIndex) => (
                              <td key={`cell-${rowIndex}-${cellIndex}`} title={formatPreviewCell(cell)}>
                                {formatPreviewCell(cell)}
                              </td>
                            ))}
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                  {activeTablePreview?.is_truncated && (
                    <Text cx={styles.previewHint} fontSize="12" color="secondary">
                      This preview is truncated to the first {activeTablePreview.preview_row_count ?? activeTablePreview.rows?.length ?? 0} rows.
                    </Text>
                  )}
                </div>
              ) : sourcePreview.previewUrl ? (
                isInlinePreviewable(sourcePreview.contentType) ? (
                  sourcePreview.contentType?.startsWith('image/') ? (
                    <img className={styles.previewImage} src={sourcePreview.previewUrl} alt={sourcePreview.filename || 'Preview'} />
                  ) : (
                    <iframe className={styles.previewFrame} src={sourcePreview.previewUrl} title={sourcePreview.filename || 'Source preview'} />
                  )
                ) : (
                  <div className={styles.previewFallback}>
                    <Text fontSize="14" color="secondary">
                      This file type cannot be previewed inline. Open it in a new tab instead.
                    </Text>
                    <a
                      className={styles.sourceLink}
                      href={sourcePreview.previewUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                    >
                      Open source file
                    </a>
                  </div>
                )
              ) : (
                <div className={styles.previewFallback}>
                  <Text fontSize="14" color="secondary">
                    {sourcePreview.message || 'Preview is not available for this source.'}
                  </Text>
                </div>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export { AgentChatInterface };
