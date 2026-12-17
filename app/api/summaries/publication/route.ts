import { Prisma } from '@prisma/client';
import { NextResponse } from 'next/server';
import { getCurrentUser } from '@/lib/auth';
import { SUMMARY_UUID_RE } from '@/lib/irmis';
import prisma from '@/lib/prisma';
import { parsePublication, PublicationInputError, publicationErrorMessage, readPublicationJson } from '@/lib/summaryPublication';

export const dynamic = 'force-dynamic';

const headers = { 'Cache-Control': 'no-store' };

export async function GET(request: Request) {
    const uuid = new URL(request.url).searchParams.get('uuid');
    if (!uuid || !SUMMARY_UUID_RE.test(uuid)) {
        return NextResponse.json({ error: 'Invalid UUID' }, { status: 400, headers });
    }
    try {
        const prisma = (await import('@/lib/prisma')).default;
        const summary = await prisma.aISummary.findUnique({ where: { uuid }, select: { uuid: true } });
        return NextResponse.json({ published: summary !== null }, { headers });
    } catch (error) {
        console.error('Publication status lookup failed:', error);
        return NextResponse.json({ error: 'Publication status unavailable' }, { status: 503, headers });
    }
}

export async function POST(request: Request) {
    const respond = (error: string, status: number) => NextResponse.json({ error }, { status, headers });

    try {
        const session = await getCurrentUser();
        if (!session) return respond('Student session required', 401);
        const data = parsePublication(await readPublicationJson(request, 4_096));
        // Existing records may predate canonical lowercase IDs. Do not overwrite any of them.
        const existing = await prisma.aISummary.findFirst({
            where: { uuid: { equals: data.uuid, mode: 'insensitive' } },
            select: { id: true },
        });
        if (existing) return respond('Summary already published', 409);
        await prisma.aISummary.create({ data });
        return NextResponse.json({ published: true }, { status: 201, headers });
    } catch (error) {
        if (error instanceof PublicationInputError) return respond(publicationErrorMessage(error.status), error.status);
        if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === 'P2002') {
            return respond('Summary already published', 409);
        }
        return respond('Publication temporarily unavailable', 503);
    }
}
