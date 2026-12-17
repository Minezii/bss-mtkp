import { NextResponse } from 'next/server';

export const dynamic = 'force-dynamic';

const catalogSelect = {
    id: true,
    title: true,
    subject: true,
    course: true,
    category: true,
    fileUrl: true,
    createdAt: true,
} as const;

export async function GET(request: Request) {
    const { searchParams } = new URL(request.url);
    const rawCourse = searchParams.get('course');
    const view = searchParams.get('view');
    if (view !== null && view !== '' && view !== 'catalog' && view !== 'subjects') {
        return NextResponse.json({ error: 'Invalid view' }, { status: 400 });
    }

    let course: number | undefined;
    if (rawCourse && rawCourse !== 'all') {
        if (!/^[+-]?\d+$/.test(rawCourse.trim())) {
            return NextResponse.json({ error: 'Invalid course' }, { status: 400 });
        }
        course = Number(rawCourse);
        if (!Number.isInteger(course) || course < -2147483648 || course > 2147483647) {
            return NextResponse.json({ error: 'Invalid course' }, { status: 400 });
        }
    }

    const where = course === undefined ? {} : { course };
    try {
        const prisma = (await import('@/lib/prisma')).default;
        if (view === 'subjects') {
            // Group in PostgreSQL so repeated subjects don't cross into Prisma.
            const rows = await prisma.material.groupBy({
                by: ['subject'],
                where,
                orderBy: { subject: 'asc' },
            });
            const subjects = new Map<string, string>();
            for (const { subject } of rows) {
                const label = subject.normalize('NFC').trim().replace(/\s+/gu, ' ');
                if (!label) continue;
                const key = label.toLocaleLowerCase('ru');
                if (!subjects.has(key)) subjects.set(key, label);
            }
            return NextResponse.json([...subjects.values()].sort((a, b) => a.localeCompare(b, 'ru')));
        }

        const orderBy = { createdAt: 'desc' } as const;
        const materials = view === 'catalog'
            ? await prisma.material.findMany({ where, orderBy, select: catalogSelect })
            : await prisma.material.findMany({ where, orderBy });
        return NextResponse.json(materials);
    } catch (error) {
        console.error('Fetch materials error:', error);
        return NextResponse.json({ error: 'Internal Server Error' }, { status: 500 });
    }
}
