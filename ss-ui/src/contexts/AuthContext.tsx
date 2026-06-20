import React, {
  createContext,
  useContext,
  useState,
  useEffect,
  useCallback,
  ReactNode,
} from 'react';
import { AuthClient, UserDetails } from '../services/api/auth';

/**
 * Auth context state and actions
 */
interface AuthContextState {
  /** Current user details */
  user: UserDetails | null;
  /** Authentication token */
  token: string | null;
  /** Loading state */
  isLoading: boolean;
  /** Whether user is authenticated */
  isAuthenticated: boolean;
  /** Login function */
  login: (email: string, password: string) => Promise<void>;
  /** Signup function */
  signup: (email: string, password: string, firstName: string, lastName: string) => Promise<void>;
  /** Logout function */
  logout: () => void;
  /** Get auth headers for API calls */
  getAuthHeaders: () => Record<string, string>;
  /** Refresh user details (updates RBAC permissions) */
  refreshUser: () => Promise<void>;
}

const AuthContext = createContext<AuthContextState | undefined>(undefined);

const TOKEN_KEY = 'ss_auth_token';
const USER_KEY = 'ss_user';

interface AuthProviderProps {
  children: ReactNode;
}

/**
 * AuthProvider - Manages authentication state across the application
 */
export const AuthProvider: React.FC<AuthProviderProps> = ({ children }) => {
  const [user, setUser] = useState<UserDetails | null>(() => {
    const saved = localStorage.getItem(USER_KEY);
    return saved ? JSON.parse(saved) : null;
  });
  const [token, setToken] = useState<string | null>(() => {
    return localStorage.getItem(TOKEN_KEY);
  });
  const [isLoading, setIsLoading] = useState(true);

  // Load user details on mount if we have a token
  useEffect(() => {
    const loadUser = async () => {
      const savedToken = localStorage.getItem(TOKEN_KEY);
      if (savedToken) {
        try {
          const userDetails = await AuthClient.getUserDetails(savedToken);
          setUser(userDetails);
          setToken(savedToken);
          localStorage.setItem(USER_KEY, JSON.stringify(userDetails));
        } catch (err) {
          console.error('Failed to load user details:', err);
          // Token is invalid, clear it
          localStorage.removeItem(TOKEN_KEY);
          localStorage.removeItem(USER_KEY);
          setToken(null);
          setUser(null);
        }
      }
      setIsLoading(false);
    };

    loadUser();
  }, []);

  const login = useCallback(async (email: string, password: string) => {
    setIsLoading(true);
    try {
      const authResponse = await AuthClient.login(email, password);
      const userDetails = await AuthClient.getUserDetails(authResponse.access_token);

      setToken(authResponse.access_token);
      setUser(userDetails);
      localStorage.setItem(TOKEN_KEY, authResponse.access_token);
      localStorage.setItem(USER_KEY, JSON.stringify(userDetails));
    } catch (err) {
      console.error('Login failed:', err);
      throw err;
    } finally {
      setIsLoading(false);
    }
  }, []);

  const signup = useCallback(
    async (email: string, password: string, firstName: string, lastName: string) => {
      setIsLoading(true);
      try {
        await AuthClient.signup({
          email,
          hashed_password: password, // Backend expects this field name
          first_name: firstName,
          last_name: lastName,
        });
        // After signup, automatically login
        await login(email, password);
      } catch (err) {
        setIsLoading(false);
        console.error('Signup failed:', err);
        throw err;
      }
    },
    [login]
  );

  const logout = useCallback(() => {
    setToken(null);
    setUser(null);
    localStorage.removeItem(TOKEN_KEY);
    localStorage.removeItem(USER_KEY);
  }, []);

  const getAuthHeaders = useCallback(() => {
    if (!token) {
      return {};
    }
    return {
      Authorization: `Bearer ${token}`,
    };
  }, [token]);

  const refreshUser = useCallback(async () => {
    if (!token) return;

    try {
      const userDetails = await AuthClient.getUserDetails(token);
      setUser(userDetails);
      localStorage.setItem(USER_KEY, JSON.stringify(userDetails));
    } catch (err) {
      console.error('Failed to refresh user details:', err);
      // If token is invalid, log out
      if (err instanceof Error && err.message.includes('401')) {
        logout();
      }
    }
  }, [token, logout]);

  const value: AuthContextState = {
    user,
    token,
    isLoading,
    isAuthenticated: !!token && !!user,
    login,
    signup,
    logout,
    getAuthHeaders,
    refreshUser,
  };

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
};

/**
 * Hook to use auth context
 */
export const useAuth = (): AuthContextState => {
  const context = useContext(AuthContext);
  if (!context) {
    throw new Error('useAuth must be used within AuthProvider');
  }
  return context;
};
