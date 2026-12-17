import { cookies } from 'next/headers';
import { NextResponse } from 'next/server';
import { verifyToken } from '@/lib/auth';
import prisma from '@/lib/prisma';
import { inReviewTransaction, publicReview, refreshTeacherReviewStats } from '@/lib/reviewVisibility';

export const dynamic = 'force-dynamic';

const PAGE_SIZE = 25;
const noStore = { headers: { 'Cache-Control': 'private, no-store' } };

async function checkAdmin() {
    const token = (await cookies()).get('admin_token')?.value;
    const session = token && await verifyToken(token);
    if (!session) return NextResponse.json({ error: 'Требуется вход в админку' }, { ...noStore, status: 401 });
    if (session.role !== 'admin') return NextResponse.json({ error: 'Недостаточно прав' }, { ...noStore, status: 403 });
    return null;
}

function validId(id: unknown): id is number {
    return typeof id === 'number' && Number.isInteger(id) && id > 0 && id <= 2_147_483_647;
}

export async function GET(request: Request) {
    const denied = await checkAdmin();
    if (denied) return denied;

    const query = new URL(request.url).searchParams;
    const status = query.get('status') ?? 'visible';
    const rawBefore = query.get('before');
    const before = rawBefore === null ? null : Number(rawBefore);
    if (!['visible', 'hidden', 'all'].includes(status) || (before !== null && !validId(before))) {
        return NextResponse.json({ error: 'Неизвестный фильтр или страница' }, { ...noStore, status: 400 });
    }

    try {
        const rows = await prisma.review.findMany({
            where: {
                ...(status === 'visible' ? publicReview : status === 'hidden' ? { hiddenAt: { not: null } } : {}),
                ...(before === null ? {} : { id: { lt: before } }),
            },
            orderBy: { id: 'desc' },
            take: PAGE_SIZE + 1,
            select: {
                id: true, content: true, createdAt: true, hiddenAt: true, rating: true,
                teacher: { select: { name: true } },
                user: { select: { username: true, displayName: true } },
            },
        });
        const items = rows.slice(0, PAGE_SIZE);
        return NextResponse.json({ items, nextBefore: rows.length > PAGE_SIZE ? items.at(-1)?.id : null }, noStore);
    } catch (error) {
        console.error('List moderated reviews:', error);
        return NextResponse.json({ error: 'Не удалось загрузить отзывы' }, { ...noStore, status: 500 });
    }
}

export async function PATCH(request: Request) {
    const denied = await checkAdmin();
    if (denied) return denied;

    const body = await request.json().catch(() => null);
    const id = body?.id;
    const action = body?.action;
    if (!validId(id) || (action !== 'hide' && action !== 'restore')) {
        return NextResponse.json({ error: 'Укажи отзыв и действие' }, { ...noStore, status: 400 });
    }

    try {
        const review = await inReviewTransaction(async (tx) => {
            const row = await tx.review.findUnique({ where: { id }, select: { id: true, teacherId: true, hiddenAt: true } });
            if (!row) return null;
            if ((row.hiddenAt !== null) === (action === 'hide')) return row;

            const updated = await tx.review.update({
                where: { id },
                data: { hiddenAt: action === 'hide' ? new Date() : null },
                select: { id: true, hiddenAt: true },
            });
            await refreshTeacherReviewStats(tx, row.teacherId);
            return updated;
        });
        if (!review) return NextResponse.json({ error: 'Отзыв не найден' }, { ...noStore, status: 404 });
        return NextResponse.json({ id: review.id, hiddenAt: review.hiddenAt }, noStore);
    } catch (error) {
        console.error('Moderate review:', error);
        return NextResponse.json({ error: 'Не удалось изменить видимость' }, { ...noStore, status: 500 });
    }
}
