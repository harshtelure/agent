/**
 * RBAC Permission Hooks
 * 
 * React hooks for checking user permissions throughout the application.
 */

import { useMemo } from 'react';
import { useAuth, useProject } from 'contexts';
import {
  ProjectRole,
  canViewProject,
  canEditProject,
  canManageProject,
  canDeleteProject,
  canManageUsers,
  canCreateContent,
  canModifyOntology,
  getUserRoleForProject,
  isSuperuser,
  hasRequiredRole,
} from 'types/rbac';
import type { UserDetails } from 'services/api/auth';

/**
 * Convert UserDetails to the format expected by RBAC utils
 */
function toUserWithProjects(user: UserDetails | null) {
  if (!user) return null;
  
  return {
    ...user,
    is_super_user: user.is_super_user || false,
    projects_active_in: user.projects_active_in || [],
  };
}

/**
 * Hook for accessing RBAC permissions for the current project.
 */
export function useRbac() {
  const { user } = useAuth();
  const { currentProject } = useProject();
  
  const userWithProjects = useMemo(() => toUserWithProjects(user), [user]);
  const projectKey = currentProject?.id ?? '';
  
  const permissions = useMemo(() => {
    if (!userWithProjects || !projectKey) {
      return {
        isLoading: false,
        isSuperuser: false,
        role: null,
        canView: false,
        canEdit: false,
        canManage: false,
        canDelete: false,
        canManageUsers: false,
        canCreateContent: false,
        canModifyOntology: false,
        hasRole: (required: ProjectRole) => false,
      };
    }
    
    return {
      isLoading: false,
      isSuperuser: isSuperuser(userWithProjects),
      role: getUserRoleForProject(userWithProjects, projectKey),
      canView: canViewProject(userWithProjects, projectKey),
      canEdit: canEditProject(userWithProjects, projectKey),
      canManage: canManageProject(userWithProjects, projectKey),
      canDelete: canDeleteProject(userWithProjects, projectKey),
      canManageUsers: canManageUsers(userWithProjects, projectKey),
      canCreateContent: canCreateContent(userWithProjects, projectKey),
      canModifyOntology: canModifyOntology(userWithProjects, projectKey),
      hasRole: (required: ProjectRole) => hasRequiredRole(userWithProjects, projectKey, required),
    };
  }, [userWithProjects, projectKey]);
  
  return permissions;
}

/**
 * Hook for checking if user is a superuser.
 */
export function useSuperuser() {
  const { user } = useAuth();
  
  const userWithProjects = useMemo(() => toUserWithProjects(user), [user]);
  
  return useMemo(() => ({
    isSuperuser: isSuperuser(userWithProjects),
    showAdminPanel: isSuperuser(userWithProjects),
    canAccessAllProjects: isSuperuser(userWithProjects),
  }), [userWithProjects]);
}

/**
 * Hook for checking permissions for a specific project.
 */
export function useProjectPermissions(projectKey: string) {
  const { user } = useAuth();
  
  const userWithProjects = useMemo(() => toUserWithProjects(user), [user]);
  
  return useMemo(() => {
    if (!userWithProjects || !projectKey) {
      return {
        role: null,
        canView: false,
        canEdit: false,
        canManage: false,
        canDelete: false,
        canManageUsers: false,
        canCreateContent: false,
        canModifyOntology: false,
        hasRole: (required: ProjectRole) => false,
      };
    }
    
    return {
      role: getUserRoleForProject(userWithProjects, projectKey),
      canView: canViewProject(userWithProjects, projectKey),
      canEdit: canEditProject(userWithProjects, projectKey),
      canManage: canManageProject(userWithProjects, projectKey),
      canDelete: canDeleteProject(userWithProjects, projectKey),
      canManageUsers: canManageUsers(userWithProjects, projectKey),
      canCreateContent: canCreateContent(userWithProjects, projectKey),
      canModifyOntology: canModifyOntology(userWithProjects, projectKey),
      hasRole: (required: ProjectRole) => hasRequiredRole(userWithProjects, projectKey, required),
    };
  }, [userWithProjects, projectKey]);
}
