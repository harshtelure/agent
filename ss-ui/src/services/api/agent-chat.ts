import {
  Conversation,
  ConversationListItem,
  ConversationHistory,
  StreamEvent,
  ApprovedAction,
  SourcePreviewResponse,
} from '../models/agent-chat';

const BASE_URL = process.env.REACT_APP_CHAT_API_URL || '/api/';

const CONVERSATIONS_BASE = `${BASE_URL}agent-chat/conversations`;

function getConversationHistoryUrl(conversationId: string): string {
  return `${CONVERSATIONS_BASE}/${conversationId}/history`;
}

function getConversationMessagesUrl(conversationId: string): string {
  return `${CONVERSATIONS_BASE}/${conversationId}/messages`;
}

export class AgentChatClient {
  public static async createConversation(
    projectKey: string | null,
    title: string | null,
    authHeaders: Record<string, string>,
  ): Promise<Conversation> {
    const response = await fetch(CONVERSATIONS_BASE, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        ...authHeaders,
      },
      body: JSON.stringify({ project_key: projectKey, title }),
    });

    if (!response.ok) {
      throw new Error(`Failed to create conversation: ${response.status}`);
    }

    return response.json();
  }

  public static async listConversations(
    authHeaders: Record<string, string>,
    limit = 20,
    offset = 0,
  ): Promise<ConversationListItem[]> {
    const params = new URLSearchParams({ limit: String(limit), offset: String(offset) });
    const response = await fetch(`${CONVERSATIONS_BASE}?${params}`, {
      method: 'GET',
      headers: {
        'Content-Type': 'application/json',
        ...authHeaders,
      },
    });

    if (!response.ok) {
      throw new Error(`Failed to list conversations: ${response.status}`);
    }

    return response.json();
  }

  public static async getHistory(
    conversationId: string,
    authHeaders: Record<string, string>,
  ): Promise<ConversationHistory> {
    const response = await fetch(getConversationHistoryUrl(conversationId), {
      method: 'GET',
      headers: {
        'Content-Type': 'application/json',
        ...authHeaders,
      },
    });

    if (!response.ok) {
      throw new Error(`Failed to get conversation history: ${response.status}`);
    }

    return response.json();
  }

  public static async sendMessageStream(
    conversationId: string,
    content: string,
    authHeaders: Record<string, string>,
    onEvent: (event: StreamEvent) => void,
  ): Promise<void> {
    const response = await fetch(
      getConversationMessagesUrl(conversationId),
      {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          ...authHeaders,
        },
        body: JSON.stringify({ content, stream: true }),
      },
    );

    if (!response.ok) {
      throw new Error(`Failed to send message: ${response.status}`);
    }

    const reader = response.body?.getReader();
    if (!reader) {
      throw new Error('ReadableStream not supported');
    }

    const decoder = new TextDecoder();
    let buffer = '';

    while (true) {
      const { done, value } = await reader.read();
      if (done) break;

      buffer += decoder.decode(value, { stream: true });

      const lines = buffer.split('\n');
      buffer = lines.pop() || '';

      for (const line of lines) {
        const trimmed = line.trim();
        if (!trimmed || !trimmed.startsWith('data: ')) continue;

        const jsonStr = trimmed.slice(6);
        try {
          const event: StreamEvent = JSON.parse(jsonStr);
          onEvent(event);
        } catch {
          // skip malformed events
        }
      }
    }

    if (buffer.trim().startsWith('data: ')) {
      try {
        const event: StreamEvent = JSON.parse(buffer.trim().slice(6));
        onEvent(event);
      } catch {
        // skip
      }
    }
  }

  /** POST /api/v1/approve – submit approved actions to resume a paused workflow. */
  public static async approve(
    sessionId: string,
    approvedActions: ApprovedAction[],
    authHeaders: Record<string, string>,
    workflow = 'rca_pipeline',
  ): Promise<{ response: string; confidence: number; actions: unknown[]; status: string }> {
    const response = await fetch(`${BASE_URL}approve`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        ...authHeaders,
      },
      body: JSON.stringify({
        session_id: sessionId,
        approved_actions: approvedActions,
        workflow,
      }),
    });

    if (!response.ok) {
      const err = await response.json().catch(() => ({}));
      throw new Error((err as { message?: string }).message ?? `Approve failed: ${response.status}`);
    }

    return response.json();
  }

  /** Load the preview payload for a cited source chunk. */
  public static async getSourcePreviewUrl(
    chunkId: string,
    authHeaders: Record<string, string>,
  ): Promise<SourcePreviewResponse> {
    const params = new URLSearchParams({ chunk_id: chunkId });
    const response = await fetch(`${BASE_URL}content-items/preview-url?${params}`, {
      method: 'GET',
      headers: {
        'Content-Type': 'application/json',
        ...authHeaders,
      },
    });

    if (!response.ok) {
      const err = await response.json().catch(() => ({}));
      throw new Error((err as { detail?: string }).detail ?? `Failed to load source preview: ${response.status}`);
    }

    return response.json();
  }

  /** Rename a conversation. */
  public static async renameConversation(
    conversationId: string,
    title: string,
    authHeaders: Record<string, string>,
  ): Promise<void> {
    const response = await fetch(`${CONVERSATIONS_BASE}/${conversationId}`, {
      method: 'PATCH',
      headers: {
        'Content-Type': 'application/json',
        ...authHeaders,
      },
      body: JSON.stringify({ title }),
    });

    if (!response.ok) {
      throw new Error(`Failed to rename conversation: ${response.status}`);
    }
  }

  /** Delete a conversation. */
  public static async deleteConversation(
    conversationId: string,
    authHeaders: Record<string, string>,
  ): Promise<void> {
    const response = await fetch(`${CONVERSATIONS_BASE}/${conversationId}`, {
      method: 'DELETE',
      headers: {
        'Content-Type': 'application/json',
        ...authHeaders,
      },
    });

    if (!response.ok) {
      throw new Error(`Failed to delete conversation: ${response.status}`);
    }
  }
}
