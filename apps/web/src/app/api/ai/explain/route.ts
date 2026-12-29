import { NextRequest, NextResponse } from 'next/server';
import { AIEngine } from '@ai-scanner/ai';
import { ScanIssue } from '@ai-scanner/shared';
import { getCurrentUser } from '@/lib/auth';
import { enforceRateLimit } from '@/lib/rate-limit';
import { httpErrorResponse, LIMITS, readJsonLimited } from '@/lib/request-limits';

export async function POST(req: NextRequest) {
  try {
    const user = await getCurrentUser();
    if (!user) {
      return NextResponse.json({ success: false, error: 'Unauthorized' }, { status: 401 });
    }

    await enforceRateLimit('aiUser', user.id);

    const body = await readJsonLimited(req, LIMITS.aiBodyBytes);
    const issue = body.issue as ScanIssue;
    const fullFileSnippet = body.fullFileSnippet as string | undefined;

    const ai = new AIEngine({
      apiKey: process.env.OPENAI_API_KEY,
      provider: (process.env.AI_PROVIDER as any) || 'local',
    });

    const remediation = await ai.explainAndRemediate(issue, fullFileSnippet);
    return NextResponse.json({ success: true, data: remediation });
  } catch (err: any) {
    const limited = httpErrorResponse(err);
    if (limited) return limited;
    return NextResponse.json({ success: false, error: err.message }, { status: 500 });
  }
}
