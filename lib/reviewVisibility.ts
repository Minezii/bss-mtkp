import { Prisma } from '@prisma/client';
import prisma from '@/lib/prisma';

export const publicReview = { hiddenAt: null } as const;

export async function inReviewTransaction<T>(work: (tx: Prisma.TransactionClient) => Promise<T>): Promise<T> {
    for (let attempt = 0; ; attempt++) {
        try {
            return await prisma.$transaction(work, { isolationLevel: Prisma.TransactionIsolationLevel.Serializable });
        } catch (error) {
            if (!(error instanceof Prisma.PrismaClientKnownRequestError) || error.code !== 'P2034' || attempt >= 3) throw error;
        }
    }
}

export async function refreshTeacherReviewStats(tx: Prisma.TransactionClient, teacherId: number) {
    const stats = await tx.review.aggregate({
        where: { teacherId, ...publicReview },
        _avg: { rating: true, lecturesRating: true, examsRating: true, clarityRating: true, fairnessRating: true },
        _count: { _all: true },
    });
    await tx.teacher.update({
        where: { id: teacherId },
        data: {
            overallRating: stats._avg.rating ?? 0,
            lecturesRating: stats._avg.lecturesRating ?? 0,
            examsRating: stats._avg.examsRating ?? 0,
            clarityRating: stats._avg.clarityRating ?? 0,
            fairnessRating: stats._avg.fairnessRating ?? 0,
            reviewsCount: stats._count._all,
        },
    });
}
