import React, { useState } from 'react';
import { useHistory, useLocation } from 'react-router-dom';
import { Text, TextInput, Button, Badge, Spinner } from '@epam/uui';
import { useProject, useAuth, useAppMode } from '../../contexts';
import { ProjectClient } from '../../services/api/projects';
import { IoAdd, IoFolder, IoFolderOpen, IoChevronDown, IoPeople, IoChatbubblesOutline, IoShieldOutline, IoSettingsOutline } from 'react-icons/io5';
import styles from './ProjectSidebar.module.scss';

const AddProjectIcon = () => <IoAdd />;

interface ProjectSidebarProps {
  isCollapsed?: boolean;
  onToggleCollapse?: () => void;
}

/**
 * ProjectSidebar - Left sidebar showing all projects with create option
 */
const ProjectSidebar: React.FC<ProjectSidebarProps> = ({ 
  isCollapsed = false,
  onToggleCollapse 
}) => {
  const { projects, currentProject, selectProject, refreshProjects, isLoading } = useProject();
  const history = useHistory();
  const location = useLocation();
  const { getAuthHeaders, user, refreshUser, isAuthenticated } = useAuth();
  const { isSelfService } = useAppMode();
  const [showNewProject, setShowNewProject] = useState(false);
  const [newProjectName, setNewProjectName] = useState('');
  const [newDomainContext, setNewDomainContext] = useState('');
  const [isCreating, setIsCreating] = useState(false);
  const [toast, setToast] = useState<{ message: string; type: 'success' | 'error' } | null>(null);

  const showToast = (message: string, type: 'success' | 'error') => {
    setToast({ message, type });
    setTimeout(() => setToast(null), 3500);
  };

  const currentUserEmail = user?.email?.toLowerCase();
  const roleByProjectId = new Map(
    (user?.projects_active_in || []).map((membership) => [
      membership.project_key,
      membership.role_name.toLowerCase(),
    ]),
  );
  const isSuperUser = Boolean(user?.is_super_user);

  const getRoleLabel = (role: string | undefined): string => {
    if (role === 'admin') return 'Admin';
    if (role === 'editor') return 'Editor';
    if (role === 'viewer') return 'Viewer';
    return 'Member';
  };

  const ownedProjects = projects.filter(
    (project) => project.owner_email?.toLowerCase() === currentUserEmail,
  );
  const sharedProjects = projects.filter(
    (project) => project.owner_email?.toLowerCase() !== currentUserEmail,
  );

  const renderProjectItem = (project: (typeof projects)[number], isShared: boolean) => {
    const rawRole = roleByProjectId.get(project.id);
    const role = rawRole || (isSuperUser ? 'admin' : (isShared ? 'viewer' : 'admin'));
    const roleLabel = getRoleLabel(role);
    const rowClass = `${styles.projectItem} ${currentProject?.id === project.id ? styles.active : ''}`;

    return (
      <button
        key={project.id}
        className={rowClass}
        onClick={() => selectProject(project.id)}
        title={isShared ? `Shared by ${project.owner_email || 'another user'}` : 'Owned by you'}
      >
        <span className={styles.projectMain}>
          {isShared ? (
            <IoPeople className={`${styles.projectIcon} ${styles.sharedIcon}`} />
          ) : currentProject?.id === project.id ? (
            <IoFolderOpen className={styles.projectIcon} />
          ) : (
            <IoFolder className={styles.projectIcon} />
          )}
          <span className={styles.projectName}>{project.name}</span>
        </span>
        {!isSelfService && (
          <Badge
            cx={styles.roleBadge}
            caption={roleLabel}
            color={role === 'admin' ? 'info' : role === 'editor' ? 'info' : role === 'viewer' ? 'success' : 'neutral'}
            size="18"
            fill="outline"
          />
        )}
      </button>
    );
  };

  const handleCreateProject = async () => {
    if (newProjectName.trim() && !isCreating) {
      setIsCreating(true);
      try {
        const createdProject = await ProjectClient.createProject(
          {
            name: newProjectName.trim(),
            domain_context: newDomainContext.trim() || undefined,
          },
          getAuthHeaders()
        );
        await refreshUser();
        setNewProjectName('');
        setNewDomainContext('');
        setShowNewProject(false);
        await refreshProjects();
        selectProject(createdProject);
      } catch (error) {
        console.error('Failed to create project:', error);
        showToast('Failed to create namespace. Please try again.', 'error');
      } finally {
        setIsCreating(false);
      }
    }
  };

  if (isCollapsed) {
    return (
      <div className={styles.sidebarCollapsed}>
        <button className={styles.expandBtn} onClick={onToggleCollapse} title="Expand sidebar">
          <IoFolder />
        </button>
        <div className={styles.collapsedNav}>
          <button
            className={`${styles.collapsedNavBtn} ${location.pathname === '/' ? styles.collapsedNavBtnActive : ''}`}
            onClick={() => history.push('/')}
            title="Chat"
          >
            <IoChatbubblesOutline />
          </button>
          {isAuthenticated && (
            <button
              className={`${styles.collapsedNavBtn} ${location.pathname === '/admin' ? styles.collapsedNavBtnActive : ''}`}
              onClick={() => history.push('/admin')}
              title="Admin"
            >
              <IoShieldOutline />
            </button>
          )}
          <button
            className={`${styles.collapsedNavBtn} ${location.pathname === '/settings' ? styles.collapsedNavBtnActive : ''}`}
            onClick={() => history.push('/settings')}
            title="Settings"
          >
            <IoSettingsOutline />
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className={styles.sidebar}>
      {/* Header */}
      <div className={styles.header}>
        <Text fontSize="14" fontWeight="600" cx={styles.headerText}>
          {isSelfService ? 'Namespaces' : 'Projects'}
        </Text>
        <button className={styles.collapseBtn} onClick={onToggleCollapse}>
          <IoChevronDown />
        </button>
      </div>

      {/* New Project Button — hidden in self-service mode */}
      {!isSelfService && <div className={styles.newProjectSection}>
        {!showNewProject ? (
          <Button
            cx={styles.newProjectBtn}
            caption="New Project"
            icon={AddProjectIcon}
            onClick={() => setShowNewProject(true)}
            color="primary"
            fill="outline"
            size="36"
          />
        ) : (
          <div className={styles.newProjectForm}>
            <TextInput
              cx={styles.newProjectInput}
              value={newProjectName}
              onValueChange={(val) => setNewProjectName(val ?? '')}
              placeholder="Project name..."
              onKeyDown={(e: React.KeyboardEvent) => e.key === 'Enter' && !e.shiftKey && handleCreateProject()}
              autoFocus
              size="30"
            />
            <textarea
              className={styles.newProjectTextarea}
              placeholder="Domain context (optional) — e.g. Cloud infrastructure with AWS services, VPCs, IAM…"
              value={newDomainContext}
              onChange={(e) => setNewDomainContext(e.target.value)}
              rows={3}
              style={{ resize: 'vertical', fontFamily: 'inherit' }}
            />
            <div className={styles.newProjectActions}>
              <Button
                cx={styles.createBtn}
                caption={isCreating ? 'Creating...' : 'Create'}
                color="primary"
                fill="solid"
                size="30"
                onClick={handleCreateProject}
                isDisabled={!newProjectName.trim() || isCreating}
              />
              <Button
                cx={styles.cancelBtn}
                caption="Cancel"
                color="secondary"
                fill="outline"
                size="30"
                onClick={() => {
                  setShowNewProject(false);
                  setNewProjectName('');
                  setNewDomainContext('');
                }}
              />
            </div>
          </div>
        )}
      </div>}

      {/* Project List */}
      <div className={styles.projectList}>
        {isLoading ? (
          <div className={styles.loading}>
            <Spinner />
          </div>
        ) : projects.length === 0 ? (
          <div className={styles.emptyState}>
            <Text fontSize="16" color="secondary">{isSelfService ? 'No namespaces yet' : 'No projects yet'}</Text>
            {!isSelfService && (
              <Text fontSize="14" color="secondary">Create your first project above</Text>
            )}
          </div>
        ) : (
          <>
            {ownedProjects.length > 0 && (
              <div className={styles.projectGroup}>
                <div className={styles.groupTitle}>{isSelfService ? 'My Namespaces' : 'My Projects'} ({ownedProjects.length})</div>
                {ownedProjects.map((project) => renderProjectItem(project, false))}
              </div>
            )}
            {sharedProjects.length > 0 && (
              <div className={styles.projectGroup}>
                <div className={styles.groupTitle}>{isSelfService ? 'Shared Namespaces' : 'Shared Projects'} ({sharedProjects.length})</div>
                {sharedProjects.map((project) => renderProjectItem(project, true))}
              </div>
            )}
          </>
        )}
      </div>

      {/* Toast */}
      {toast && (
        <div className={`${styles.toast} ${styles[`toast_${toast.type}`]}`}>
          {toast.message}
        </div>
      )}

      {/* Bottom Nav */}
      <div className={styles.bottomNav}>
        <button
          className={`${styles.bottomNavItem} ${location.pathname === '/' ? styles.bottomNavItemActive : ''}`}
          onClick={() => history.push('/')}
        >
          <IoChatbubblesOutline className={styles.bottomNavIcon} />
          <span>Chat</span>
        </button>
        {isAuthenticated && (
          <button
            className={`${styles.bottomNavItem} ${location.pathname === '/admin' ? styles.bottomNavItemActive : ''}`}
            onClick={() => history.push('/admin')}
          >
            <IoShieldOutline className={styles.bottomNavIcon} />
            <span>Admin</span>
          </button>
        )}
        <button
          className={`${styles.bottomNavItem} ${location.pathname === '/settings' ? styles.bottomNavItemActive : ''}`}
          onClick={() => history.push('/settings')}
        >
          <IoSettingsOutline className={styles.bottomNavIcon} />
          <span>Settings</span>
        </button>
      </div>
    </div>
  );
};

export { ProjectSidebar };
