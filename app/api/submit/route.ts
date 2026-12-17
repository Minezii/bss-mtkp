import { NextResponse } from 'next/server';
import { put } from '@vercel/blob';
import { nanoid } from 'nanoid';

import { EMPTY_SUBMISSION_FILE_ERROR, getSubmissionFileExtension, isEmptySubmissionAttachment, MAX_SUBMISSION_FILE_SIZE } from '@/lib/submissionFile';

export const dynamic = 'force-dynamic';

export async function POST(request: Request) {
    const prisma = (await import('@/lib/prisma')).default;
    const { getCurrentUser } = await import('@/lib/auth');
    try {
        const user = await getCurrentUser();
        const formData = await request.formData();
        const type = formData.get('type');
        const title = formData.get('title') as string;
        const author = formData.get('name') as string;
        const content = formData.get('desc') as string;
        const group = formData.get('group') as string;

        const file = formData.get('file') as File | null;

        if (type !== 'material') {
            return NextResponse.json({ error: 'Через эту форму можно предложить только конспект.' }, { status: 400 });
        }

        if (!title || !content) {
            return NextResponse.json({ error: 'Missing required fields' }, { status: 400 });
        }

        if (isEmptySubmissionAttachment(file)) {
            return NextResponse.json({ error: EMPTY_SUBMISSION_FILE_ERROR }, { status: 400 });
        }

        let fileUrl: string | null = null;

        if (file && file.size > 0 && file.name && file.name !== 'undefined') {
            if (file.size > MAX_SUBMISSION_FILE_SIZE) {
                return NextResponse.json({ error: 'File too large. Max 20 MB.' }, { status: 400 });
            }

            const ext = getSubmissionFileExtension(file.name);
            if (!ext) {
                return NextResponse.json({ error: 'Unsupported file type' }, { status: 400 });
            }

            const filename = `submission-${Date.now()}-${nanoid(8)}.${ext}`;

            const blob = await put(filename, file, {
                access: 'public',
                token: process.env.BLOB_READ_WRITE_TOKEN,
            });

            fileUrl = blob.url;
        }

        const submission = await prisma.submission.create({
            data: {
                type,
                title,
                author: author || 'Аноним',
                group: group || null,
                content: content,
                fileUrl: fileUrl,
                status: 'pending',
                userId: user?.id || null,
            },
        });

        return NextResponse.json({ success: true, checkId: submission.checkId });
    } catch (error: any) {
        console.error('Submission error:', error);
        return NextResponse.json({
            error: 'Internal Server Error',
            details: error.message,
            stack: process.env.NODE_ENV === 'development' ? error.stack : undefined
        }, { status: 500 });
    }
}
