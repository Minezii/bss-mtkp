import { createHash, timingSafeEqual } from 'node:crypto';
import { NextResponse } from 'next/server';
import { parsePublicationBatch, PublicationInputError, publicationErrorMessage, readPublicationJson } from '@/lib/summaryPublication';
export const dynamic = 'force-dynamic';

const SERVICE_TOKEN = /^[A-Za-z0-9._~-]{32,256}$/;
const digest = (value: string) => createHash('sha256').update(value, 'utf8').digest();

export async function POST(request: Request) {
    const headers = { 'Cache-Control': 'no-store' };
    const respond = (error: string, status: number) => NextResponse.json({ error }, { status, headers });

    const configured = process.env.IRMIS_SYNC_TOKEN;
    if (!configured || !SERVICE_TOKEN.test(configured)) return respond('Summary synchronization unavailable', 503);
    const authorization = request.headers.get('authorization');
    const supplied = authorization?.match(/^Bearer ([A-Za-z0-9._~-]{32,256})$/i)?.[1];
    if (!supplied || !timingSafeEqual(digest(supplied), digest(configured))) {
        return respond('Service authentication required', 401);
    }

    try {
        const items = parsePublicationBatch(await readPublicationJson(request, 65_536));
        const prisma = (await import('@/lib/prisma')).default;
        await prisma.$transaction(async tx => {
            // Ordered writes provide stable lock order across overlapping batches.
            for (const { uuid, ...fields } of [...items].sort((a, b) => a.uuid.localeCompare(b.uuid))) {
                const exact = await tx.aISummary.findUnique({ where: { uuid }, select: { uuid: true } });
                const legacy = exact ?? await tx.aISummary.findFirst({
                    where: { uuid: { equals: uuid, mode: 'insensitive' } },
                    orderBy: { id: 'asc' },
                    select: { uuid: true },
                });
                await tx.aISummary.upsert({
                    where: { uuid: legacy?.uuid ?? uuid },
                    update: fields,
                    create: { uuid, ...fields },
                });
            }
        });
        return NextResponse.json({ message: `Successfully synced ${items.length} summaries.`, count: items.length }, { headers });
    } catch (error) {
        if (error instanceof PublicationInputError) return respond(publicationErrorMessage(error.status), error.status);
        return respond('Summary synchronization temporarily unavailable', 503);
    }
}

export async function GET() {
    const prisma = (await import('@/lib/prisma')).default;
    try {
        const summaries = await prisma.aISummary.findMany({
            orderBy: { createdAt: 'desc' }
        });
        return NextResponse.json(summaries);
    } catch (err: any) {
        return NextResponse.json({ error: err.message }, { status: 500 });
    }
}
