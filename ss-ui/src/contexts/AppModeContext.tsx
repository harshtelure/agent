import { createContext, useContext } from 'react';

/**
 * Application mode — hardcoded to 'self-service' in this repo.
 * This context exists for API compatibility with components that
 * call useAppMode(), but mode switching logic has been removed.
 */
export type AppMode = 'self-service';

interface AppModeContextValue {
  mode: AppMode;
  isKadb: boolean;
  isSelfService: boolean;
}

const value: AppModeContextValue = {
  mode: 'self-service',
  isKadb: false,
  isSelfService: true,
};

const AppModeContext = createContext<AppModeContextValue>(value);

/**
 * Hook to access the current application mode.
 * Always returns isSelfService: true in this repo.
 */
export const useAppMode = (): AppModeContextValue => useContext(AppModeContext);

/**
 * Provider is a no-op wrapper for test/storybook compatibility.
 */
export const AppModeProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => (
  <AppModeContext.Provider value={value}>{children}</AppModeContext.Provider>
);
