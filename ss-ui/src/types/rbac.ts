/**
 * RBAC (Role-Based Access Control) Types and Utilities
 * 
 * Defines role hierarchy and permission checking for the application.
 */

/**
 * Project-level roles, hierarchically ordered
 */
export enum ProjectRole {
  ADMIN = 'admin',
  EDITOR = 'editor',
  VIEWER = 'viewer',
}

/**
 * Role hierarchy levels for permission comparison
 */
const ROLE_HIERARCHY: Record<ProjectRole, number> = {
  [ProjectRole.ADMIN]: 3,
  [ProjectRole.EDITOR]: 2,
  [ProjectRole.VIEWER]: 1,
};

/**
 * User information including superuser status
 */
export interface UserInfo {
  id: number;
  email: string;
  first_name: string;
  last_name: string;
  is_super_user?: boolean;
  full_name?: string;
}

/**
 * Project membership with role information
 */
export interface ProjectMembership {
  project_key: string;
  project_name: string;
  role_name: string;
}

/**
 * Extended user info with project memberships
 */
export interface UserWithProjects extends UserInfo {
  projects_active_in: ProjectMembership[];
}

/**
 * Check if user is a superuser
 */
export function isSuperuser(user: UserInfo | null | undefined): boolean {
  return user?.is_super_user === true;
}

/**
 * Get user's role for a specific project
 */
export function getUserRoleForProject(
  user: UserWithProjects | null | undefined,
  projectKey: string
): ProjectRole | null {
  if (!user) return null;
  
  const membership = user.projects_active_in?.find(
    (p) => p.project_key === projectKey
  );
  
  if (!membership) return null;
  
  const roleName = membership.role_name.toLowerCase();
  if (roleName === 'admin') return ProjectRole.ADMIN;
  if (roleName === 'editor') return ProjectRole.EDITOR;
  if (roleName === 'viewer') return ProjectRole.VIEWER;
  
  return null;
}

/**
 * Check if user has at least the required role for a project
 * Returns true if user's role meets or exceeds the required role
 * Superusers always have access
 */
export function hasRequiredRole(
  user: UserWithProjects | null | undefined,
  projectKey: string,
  requiredRole: ProjectRole
): boolean {
  // Superusers bypass all project-level checks
  if (isSuperuser(user)) {
    return true;
  }
  
  const userRole = getUserRoleForProject(user, projectKey);
  if (!userRole) return false;
  
  return ROLE_HIERARCHY[userRole] >= ROLE_HIERARCHY[requiredRole];
}

/**
 * Check if user can view project content (any role)
 */
export function canViewProject(
  user: UserWithProjects | null | undefined,
  projectKey: string
): boolean {
  if (isSuperuser(user)) return true;
  return getUserRoleForProject(user, projectKey) !== null;
}

/**
 * Check if user can edit project content (editor or admin)
 */
export function canEditProject(
  user: UserWithProjects | null | undefined,
  projectKey: string
): boolean {
  return hasRequiredRole(user, projectKey, ProjectRole.EDITOR);
}

/**
 * Check if user can manage project settings and users (admin only)
 */
export function canManageProject(
  user: UserWithProjects | null | undefined,
  projectKey: string
): boolean {
  return hasRequiredRole(user, projectKey, ProjectRole.ADMIN);
}

/**
 * Check if user can delete project (admin only)
 */
export function canDeleteProject(
  user: UserWithProjects | null | undefined,
  projectKey: string
): boolean {
  return hasRequiredRole(user, projectKey, ProjectRole.ADMIN);
}

/**
 * Check if user can invite/manage users in project (admin only)
 */
export function canManageUsers(
  user: UserWithProjects | null | undefined,
  projectKey: string
): boolean {
  return hasRequiredRole(user, projectKey, ProjectRole.ADMIN);
}

/**
 * Check if user can create content (documents, sync jobs, etc.) - editor or admin
 */
export function canCreateContent(
  user: UserWithProjects | null | undefined,
  projectKey: string
): boolean {
  return hasRequiredRole(user, projectKey, ProjectRole.EDITOR);
}

/**
 * Check if user can modify ontology (editor or admin)
 */
export function canModifyOntology(
  user: UserWithProjects | null | undefined,
  projectKey: string
): boolean {
  return hasRequiredRole(user, projectKey, ProjectRole.EDITOR);
}

export function getRoleDisplayName(role: ProjectRole | string | null): string {
  if (!role) return 'No Access';
  
  const roleStr = typeof role === 'string' ? role.toLowerCase() : role;
  
  switch (roleStr) {
    case 'admin':
    case ProjectRole.ADMIN:
      return 'Administrator';
    case 'editor':
    case ProjectRole.EDITOR:
      return 'Editor';
    case 'viewer':
    case ProjectRole.VIEWER:
      return 'Viewer';
    default:
      return role.toString();
  }
}

export function getRoleBadgeColor(role: ProjectRole | string | null): string {
  if (!role) return '#666';
  
  const roleStr = typeof role === 'string' ? role.toLowerCase() : role;
  
  switch (roleStr) {
    case 'admin':
    case ProjectRole.ADMIN:
      return '#f43f5e';
    case 'editor':
    case ProjectRole.EDITOR:
      return '#3b82f6';
    case 'viewer':
    case ProjectRole.VIEWER:
      return '#10b981';
    default:
      return '#8b5cf6';
  }
}
