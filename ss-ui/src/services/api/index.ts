export * from './auth';
export * from './agent-chat';
export * from './projects';
export * from './epam-ui-core-services';
export * from './settings';

/** Stub ChatClient — KADB-only, not used in ss-ui */
export class ChatClient {
  public static async getAssistanceByChatAsText(_query: string): Promise<Record<string, unknown>> {
    throw new Error('ChatClient is not available in ss-ui');
  }
}
