import { ScanIssue } from '@ai-scanner/shared';
import { detectSecrets } from './detectors/secrets';
import { detectVulnerabilities } from './detectors/vulnerabilities';
import { detectDockerIssues, detectKubernetesIssues } from './detectors/docker-k8s';

export class SecurityAnalysisEngine {
  public scanFile(content: string, filePath: string): ScanIssue[] {
    const baseName = filePath.split(/[/\\]/).pop() || '';


    // concat, because push(...list) overflows the call stack on very long lists
    let issues: ScanIssue[] = detectSecrets(content, filePath).concat(detectVulnerabilities(content, filePath));

    if (baseName.toLowerCase() === 'dockerfile' || baseName.toLowerCase().startsWith('dockerfile.')) {
      issues = issues.concat(detectDockerIssues(content, filePath));
    }

    if (baseName.endsWith('.yaml') || baseName.endsWith('.yml')) {
      if (content.includes('apiVersion:') && content.includes('kind:')) {
        issues = issues.concat(detectKubernetesIssues(content, filePath));
      }
    }

    return issues;
  }
}
