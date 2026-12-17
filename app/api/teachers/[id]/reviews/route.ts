import { NextResponse } from 'next/server';
import prisma from '@/lib/prisma';
import { getCurrentUser } from '@/lib/auth';
import { inReviewTransaction, publicReview, refreshTeacherReviewStats } from '@/lib/reviewVisibility';

export async function GET(
    request: Request,
    { params }: { params: Promise<{ id: string }> }
) {
    try {
        const teacherId = parseInt((await params).id);
        const reviews = await prisma.review.findMany({
            where: { teacherId, ...publicReview },
            include: {
                user: {
                    select: { username: true, displayName: true, group: true, avatarUrl: true }
                }
            },
            orderBy: { createdAt: 'desc' }
        });

        return NextResponse.json(reviews);
    } catch (error) {
        return NextResponse.json({ error: 'Failed to fetch reviews' }, { status: 500 });
    }
}

export async function POST(
    request: Request,
    { params }: { params: Promise<{ id: string }> }
) {
    try {
        const teacherId = parseInt((await params).id);
        const user = await getCurrentUser();

        if (!user) {
            return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
        }

        const {
            content,
            lecturesRating,
            examsRating,
            clarityRating,
            fairnessRating,
            isRecommended
        } = await request.json();

        // Validate individual ratings (0-5 range now allowed for inverted metrics)
        const ratings = [lecturesRating, examsRating, clarityRating, fairnessRating];
        if (ratings.some(r => r < 0 || r > 5)) {
            return NextResponse.json({ error: 'All ratings must be between 0 and 5' }, { status: 400 });
        }

        // Calculate overall rating for this review (average of 4) 
        // We invert strictness metrics (1 becomes 5, 5 becomes 1) so that "least strict" is weighted positively.
        const avgRating = Math.round(((6 - lecturesRating) + (6 - examsRating) + clarityRating + fairnessRating) / 4);

        const userId = user.id;

        await inReviewTransaction(async (tx) => {
            const data = { content, rating: avgRating, lecturesRating, examsRating, clarityRating, fairnessRating, isRecommended };
            // Never overwrite hiddenAt here: editing a hidden review does not republish it.
            await tx.review.upsert({
                where: { userId_teacherId: { userId, teacherId } },
                update: data,
                create: { userId, teacherId, ...data },
            });
            await refreshTeacherReviewStats(tx, teacherId);
        });

        return NextResponse.json({ success: true });
    } catch (error) {
        console.error('Review error:', error);
        return NextResponse.json({ error: 'Failed to submit review' }, { status: 500 });
    }
}
