import { NextRequest } from 'next/server';
import { fail, ok, readJson, requireAdmin } from '@/lib/api';
import { getPortfolio } from '@/lib/data';
import { getSingleton, setSingleton } from '@/lib/store';
import { buildCuratedResume, type ResumeData } from '@/lib/resume';

export const dynamic = 'force-dynamic';

export async function GET(req: NextRequest) {
  try {
    const { searchParams } = new URL(req.url);
    const forceFresh = searchParams.get('fresh') === 'true';

    const portfolio = await getPortfolio();
    const curated = buildCuratedResume(portfolio);

    if (forceFresh) {
      return ok({ resume: curated, isCustom: false, curatedBackup: curated });
    }

    const saved = await getSingleton<ResumeData>('resume');
    if (saved && saved.contact && saved.experience) {
      return ok({ resume: saved, isCustom: true, curatedBackup: curated });
    }

    return ok({ resume: curated, isCustom: false, curatedBackup: curated });
  } catch (error) {
    console.error('[resume GET error]', error);
    return fail('Failed to load resume data', 500);
  }
}

export async function PUT(req: NextRequest) {
  const denied = await requireAdmin(req);
  if (denied) return denied;

  const body = (await readJson(req)) as unknown as ResumeData;
  if (!body || typeof body !== 'object' || !body.contact) {
    return fail('Invalid resume payload');
  }

  try {
    const updated: ResumeData = {
      ...body,
      lastUpdated: new Date().toISOString(),
    };

    await setSingleton('resume', updated);
    return ok({ resume: updated, isCustom: true });
  } catch (error) {
    console.error('[resume PUT error]', error);
    return fail('Failed to save resume data', 500);
  }
}

export async function POST(req: NextRequest) {
  const denied = await requireAdmin(req);
  if (denied) return denied;

  try {
    const { searchParams } = new URL(req.url);
    const action = searchParams.get('action');

    if (action === 'reset') {
      const portfolio = await getPortfolio();
      const curated = buildCuratedResume(portfolio);
      await setSingleton('resume', curated);
      return ok({ resume: curated, isCustom: false });
    }

    return fail('Unknown action');
  } catch (error) {
    console.error('[resume POST error]', error);
    return fail('Failed to process resume action', 500);
  }
}

