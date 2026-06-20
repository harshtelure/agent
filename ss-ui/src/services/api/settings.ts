/**
 * Settings API client — KADB integration configuration
 */

const BASE_URL = process.env.REACT_APP_CHAT_API_URL || '/api/v1/';

export interface KadbSettingsResponse {
  base_url: string | null;
  service_key_configured: boolean;
  healthy: boolean;
  error: string | null;
}

export interface KadbSettingsUpdate {
  base_url: string;
  service_key: string;
}

export class SettingsClient {
  public static async getKadbSettings(
    authHeaders: Record<string, string>,
  ): Promise<KadbSettingsResponse> {
    const response = await fetch(`${BASE_URL}settings/kadb`, {
      method: 'GET',
      headers: {
        'Content-Type': 'application/json',
        ...authHeaders,
      },
    });

    if (!response.ok) {
      const err = await response.json().catch(() => ({}));
      throw new Error(
        (err as { detail?: string }).detail ?? `Failed to load KADB settings: ${response.status}`,
      );
    }

    return response.json();
  }

  public static async updateKadbSettings(
    data: KadbSettingsUpdate,
    authHeaders: Record<string, string>,
  ): Promise<KadbSettingsResponse> {
    const response = await fetch(`${BASE_URL}settings/kadb`, {
      method: 'PUT',
      headers: {
        'Content-Type': 'application/json',
        ...authHeaders,
      },
      body: JSON.stringify(data),
    });

    if (!response.ok) {
      const err = await response.json().catch(() => ({}));
      throw new Error(
        (err as { detail?: string }).detail ?? `Failed to save KADB settings: ${response.status}`,
      );
    }

    return response.json();
  }
}
