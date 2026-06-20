import { ChatSource } from "./chat-source";

export interface ChatMessage {
    response_concise?: string | null;
    response_detailed?: string | null;
    source?: ChatSource
};