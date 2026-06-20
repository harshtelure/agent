import React from 'react';
import { PickerInput } from '@epam/uui';
import { useProject } from '../../contexts';
import { useArrayDataSource } from '@epam/uui-core';
import styles from './ProjectSelector.module.scss';

interface ProjectItem {
  id: string;
  name: string;
}

const ProjectSelector: React.FC = () => {
  const { currentProject, projects, selectProject, isLoading, error } = useProject();

  const dataSource = useArrayDataSource<ProjectItem, string, unknown>(
    {
      items: projects.map((p, idx) => ({ id: (p as any).id ?? idx + 1, name: (p as any).project_name ?? (p as any).name ?? `Project ${idx + 1}` })),
    },
    [projects]
  );

  const handleValueChange = (value: string | undefined) => {
    if (value !== undefined) {
      selectProject(value);
    }
  };

  if (error) {
    return (
      <div className={styles.projectSelector}>
        <span className={styles.errorText}>Failed to load projects</span>
      </div>
    );
  }

  return (
    <div className={styles.projectSelector}>
      <PickerInput
        dataSource={dataSource}
        value={currentProject?.id}
        onValueChange={handleValueChange}
        getName={(item) => item?.name || ''}
        entityName="Project"
        selectionMode="single"
        valueType="id"
        placeholder={isLoading ? 'Loading projects...' : 'Select a project'}
        isDisabled={isLoading || projects.length === 0}
        minBodyWidth={200}
        searchPosition="body"
      />
    </div>
  );
};

export { ProjectSelector };
