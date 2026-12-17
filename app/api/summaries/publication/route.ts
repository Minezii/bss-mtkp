import { NextResponse } from 'next/server';
import { SUMMARY_UUID_RE } from '@/lib/irmis';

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
