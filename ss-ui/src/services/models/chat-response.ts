import { ChatMessage } from "./chat-message";

export interface ChatResponse {
    message?: ChatMessage | null;
    user_query?: string | null;
};