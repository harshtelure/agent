export interface Conversation {
  id: string;
  user_id: number;
  project_key: string | null;
  title: string | null;
  summary: string | null;
  is_active: boolean;
  created_at: string;
  updated_at: string;
}

export interface ConversationListItem {
  id: string;
  title: string | null;
  project_key: string | null;
  is_active: boolean;
  updated_at: string;
}

export interface SourceReference {
  title?: string | null;
  page_url?: string | null;
  source_type?: string | null;
  chunk_id?: string | null;
  relevance_score?: number | null;
  mcp_server?: string | null;
}

/** Tabular data returned for a single preview sheet or table. */
export interface SourcePreviewTableData {
  name?: string | null;
  columns?: string[] | null;
  rows?: unknown[][] | null;
  total_rows?: number | null;
  preview_row_count?: number | null;
  column_count?: number | null;
  is_truncated?: boolean | null;
}

/** Structured preview payload returned for text and table sources. */
export interface SourcePreviewData {
  format?: string | null;
  text?: string | null;
  total_char_count?: number | null;
  preview_char_count?: number | null;
  metadata?: Record<string, unknown> | null;
  sheet_names?: string[] | null;
  active_sheet?: string | null;
  sheets?: SourcePreviewTableData[] | null;
  columns?: string[] | null;
  rows?: unknown[][] | null;
  total_rows?: number | null;
  preview_row_count?: number | null;
  column_count?: number | null;
  is_truncated?: boolean | null;
}

/** API response for opening a cited source preview. */
export interface SourcePreviewResponse {
  preview_url?: string | null;
  filename?: string | null;
  content_type?: string | null;
  source_type?: string | null;
  mode?:
    | 'object_store'
    | 'external_url'
    | 'unavailable'
    | 'table_preview'
    | 'text_preview'
    | string;
  message?: string | null;
  preview_data?: SourcePreviewData | null;
}

export interface Turn {
  id: string;
  conversation_id: string;
  role: 'human' | 'ai' | 'system' | 'tool';
  content: string;
  tool_name?: string | null;
  intent?: string | null;
  sources?: SourceReference[] | null;
  token_count?: number | null;
  latency_ms?: number | null;
  created_at: string;
}

export interface ConversationHistory {
  conversation: Conversation;
  turns: Turn[];
}

/** A single step in the Thinking Panel progress display. */
export interface ThinkingStep {
  id: string;
  title: string;
  status: 'active' | 'done';
  detail?: string;
  streamedContent?: string;
  durationMs?: number;
}

export interface StreamEvent {
  event:
    | 'token'
    | 'sources'
    | 'tool_start'
    | 'tool_end'
    | 'intent'
    | 'step_start'   // node started
    | 'step_done'    // node finished with optional detail
    | 'step_token'   // per-token LLM output during a thinking step
    | 'stage'        // legacy — kept for safety, treated as no-op
    | 'error'
    | 'done'
    | 'title';
  data: Record<string, unknown> | string | null;
}

/** Proposed action from RCA workflow (awaiting human approval). */
export interface ProposedAction {
  action_type?: string;
  action?: string;
  target?: string;
  reason?: string;
  dry_run?: boolean;
  [key: string]: unknown;
}

/** Payload for approve API (subset of proposed actions). */
export interface ApprovedAction {
  action_type?: string;
  action?: string;
  target?: string;
  [key: string]: unknown;
}
