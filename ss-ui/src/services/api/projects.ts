/**
 * Project API models and client
 */

const BASE_URL = process.env.REACT_APP_API_URL || '/api/';

function getProjectsCollectionUrl(): string {
  return `${BASE_URL}project/`;
}

export interface Project {
  id: string;
  name: string;
  project_key: string;
  description?: string | null;
  created_at?: string;
  updated_at?: string;
  owner?: string;
  owner_email?: string;
  is_active?: boolean;
}

/** Backend API response format */
interface ProjectApiResponse {
  project_key: string;
  project_name: string;
  project_owner?: string;
  owner_email?: string;
  created_at?: string;
  embedding_titles?: string[];
  is_active?: boolean;
}

/** Transform backend response to frontend format */
function transformProject(apiProject: ProjectApiResponse): Project {
  return {
    id: apiProject.project_key,
    name: apiProject.project_name,
    project_key: apiProject.project_key,
    description: null,
    created_at: apiProject.created_at,
    owner: apiProject.project_owner,
    owner_email: apiProject.owner_email,
    is_active: apiProject.is_active,
  };
}

export interface CreateProjectInput {
  name: string;
  domain_context?: string;
}

/**
 * ProjectClient - API client for project operations
 */
export class ProjectClient {
  /**
   * Get all projects accessible to the current user
   */
  public static async getProjects(authHeaders?: Record<string, string>): Promise<Project[]> {
    const response = await fetch(getProjectsCollectionUrl(), {
      method: 'GET',
      headers: {
        'Content-Type': 'application/json',
        ...(authHeaders || {}),
      },
    });

    if (!response.ok) {
      throw new Error(`Failed to fetch projects: ${response.status}`);
    }

    const data: ProjectApiResponse[] = await response.json();
    return data.map(transformProject);
  }

  /**
   * Create a new project
   */
  public static async createProject(
    input: CreateProjectInput,
    authHeaders?: Record<string, string>,
  ): Promise<Project> {
    const response = await fetch(getProjectsCollectionUrl(), {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        ...(authHeaders || {}),
      },
      body: JSON.stringify({
        project_name: input.name,
        domain_context: input.domain_context,
      }),
    });

    if (!response.ok) {
      throw new Error(`Failed to create project: ${response.status}`);
    }

    const data: ProjectApiResponse = await response.json();
    return transformProject(data);
  }
}
