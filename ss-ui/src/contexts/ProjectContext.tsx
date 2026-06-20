import React, { createContext, useContext, useState, useEffect, useCallback, useRef, ReactNode } from 'react';
import { Project, ProjectClient } from 'services/api/projects';
import { SettingsClient } from 'services/api/settings';
import { useAuth } from 'contexts/AuthContext';

/**
 * Project context state and actions
 */
interface ProjectContextState {
  /** Currently selected project */
  currentProject: Project | null;
  /** All available projects for the user */
  projects: Project[];
  /** Loading state */
  isLoading: boolean;
  /** Error message if any */
  error: string | null;
  /** Select a project by ID or by passing the Project object directly */
  selectProject: (projectOrKey: Project | string) => void;
  /** Refresh the projects list */
  refreshProjects: () => Promise<void>;
  /** Clear current project selection */
  clearProject: () => void;
}

const ProjectContext = createContext<ProjectContextState | undefined>(undefined);

const LOCAL_STORAGE_KEY = 'kbm_selected_project_key';

interface ProjectProviderProps {
  children: ReactNode;
}

/**
 * ProjectProvider - Manages project selection state across the application
 * 
 * Features:
 * - Persists selected project to localStorage
 * - Auto-loads projects on mount
 * - Provides project selection/switching
 */
export const ProjectProvider: React.FC<ProjectProviderProps> = ({ children }) => {
  const { getAuthHeaders, isAuthenticated } = useAuth();
  const [currentProject, setCurrentProject] = useState<Project | null>(null);
  const [projects, setProjects] = useState<Project[]>([]);
  const projectsRef = useRef<Project[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  // Load projects from API
  const refreshProjects = useCallback(async () => {
    if (!isAuthenticated) {
      setProjects([]);
      setCurrentProject(null);
      setIsLoading(false);
      return;
    }

    setIsLoading(true);
    setError(null);
    try {
      // Gate: only load projects if KADB integration is configured and healthy
      const kadbStatus = await SettingsClient.getKadbSettings(getAuthHeaders());
      if (!kadbStatus.healthy) {
        setProjects([]);
        setError('KADB not connected. Configure the service key in Settings.');
        setIsLoading(false);
        return;
      }

      const projectList = await ProjectClient.getProjects(getAuthHeaders());
      setProjects(projectList);
      projectsRef.current = projectList;

      // Restore previously selected project from localStorage (never auto-select)
      if (projectList.length > 0 && !currentProject) {
        const savedProjectKey = localStorage.getItem(LOCAL_STORAGE_KEY);
        if (savedProjectKey) {
          const savedProject = projectList.find(p => p.id === savedProjectKey);
          if (savedProject) {
            setCurrentProject(savedProject);
          } else {
            // Saved project no longer exists — clear key, show tiles dashboard
            localStorage.removeItem(LOCAL_STORAGE_KEY);
          }
        }
        // No saved key → show tiles dashboard so user can pick a project
      }
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Failed to load projects';
      setError(message);
      console.error('Failed to load projects:', err);
    } finally {
      setIsLoading(false);
    }
  }, [currentProject, getAuthHeaders, isAuthenticated]);

  // Select a project by ID or by passing a Project object directly.
  // Accepts a full Project object to avoid stale-closure issues when called
  // immediately after refreshProjects() (React state hasn't flushed yet).
  const selectProject = useCallback((projectOrKey: Project | string) => {
    const project =
      typeof projectOrKey === 'string'
        ? projectsRef.current.find(p => p.id === projectOrKey)
        : projectOrKey;
    if (project) {
      setCurrentProject(project);
      localStorage.setItem(LOCAL_STORAGE_KEY, project.id);
    }
  }, []);

  // Clear current project selection
  const clearProject = useCallback(() => {
    setCurrentProject(null);
    localStorage.removeItem(LOCAL_STORAGE_KEY);
  }, []);

  // Load projects on mount and when auth changes
  useEffect(() => {
    refreshProjects();
  }, [isAuthenticated]); // eslint-disable-line react-hooks/exhaustive-deps

  const value: ProjectContextState = {
    currentProject,
    projects,
    isLoading,
    error,
    selectProject,
    refreshProjects,
    clearProject,
  };

  return (
    <ProjectContext.Provider value={value}>
      {children}
    </ProjectContext.Provider>
  );
};

/**
 * Hook to access project context
 * @throws Error if used outside of ProjectProvider
 */
export const useProject = (): ProjectContextState => {
  const context = useContext(ProjectContext);
  if (context === undefined) {
    throw new Error('useProject must be used within a ProjectProvider');
  }
  return context;
};

/**
 * Hook to get current project key (convenience)
 * @returns Current project key or null
 */
export const useProjectKey = (): string | null => {
  const { currentProject } = useProject();
  return currentProject?.project_key ?? null;
};

export { ProjectContext };
