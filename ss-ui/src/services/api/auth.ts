/**
 * Authentication API client
 */

export interface LoginRequest {
  email: string;
  password: string;
}

export interface SignupRequest {
  email: string;
  hashed_password: string;  // Note: Backend expects this field name, will hash it server-side
  first_name: string;
  last_name: string;
}

export interface AuthResponse {
  access_token: string;
  refresh_token?: string;
  token_type: string;
}

export interface UserDetails {
  id: number;
  email: string;
  first_name: string;
  last_name: string;
  full_name: string;
  is_super_user: boolean;
  projects_active_in?: Array<{
    project_key: string;
    project_name: string;
    role_name: string;
  }>;
}

/**
 * AuthClient - API client for authentication operations
 */
export class AuthClient {
  private static baseUrl = process.env.REACT_APP_API_URL || '/api/';

  /**
   * Login user and get access token
   */
  public static async login(email: string, password: string): Promise<AuthResponse> {
    const formData = new FormData();
    formData.append('email', email);
    formData.append('password', password);

    const response = await fetch(`${this.baseUrl}auth/login`, {
      method: 'POST',
      body: formData,
    });

    if (!response.ok) {
      const error = await response.text();
      throw new Error(error || `Login failed: ${response.status}`);
    }

    return response.json();
  }

  /**
   * Sign up new user
   */
  public static async signup(data: SignupRequest): Promise<void> {
    const response = await fetch(`${this.baseUrl}auth/signup`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
      },
      body: JSON.stringify(data),
    });

    if (!response.ok) {
      const error = await response.text();
      throw new Error(error || `Signup failed: ${response.status}`);
    }
  }

  /**
   * Get current user details
   */
  public static async getUserDetails(token: string): Promise<UserDetails> {
    const response = await fetch(`${this.baseUrl}auth/user-details`, {
      method: 'GET',
      headers: {
        'Authorization': `Bearer ${token}`,
      },
    });

    if (!response.ok) {
      throw new Error(`Failed to get user details: ${response.status}`);
    }

    return response.json();
  }
}
