export interface ProjectDto {
  id: string;
  name: string;
  description?: string | null;
  repositoryUrl?: string | null;
  branch?: string;
  sourceType: 'ZIP_UPLOAD' | 'GITHUB' | 'GITLAB' | 'BITBUCKET' | 'LOCAL';
  createdAt: string;
  updatedAt: string;
  lastScanDate?: string | null;
  latestScore?: number | null;
  latestGrade?: string | null;
  scansCount: number;
  criticalIssuesCount: number;
  highIssuesCount: number;
}

export interface UserDto {
  id: string;
  name: string | null;
  email: string;
  role: 'ADMIN' | 'DEVELOPER' | 'AUDITOR';
  avatarUrl?: string | null;
}
