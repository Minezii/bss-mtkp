'use server';

import prisma from '@/lib/prisma';
import { put } from '@vercel/blob';
import { nanoid } from 'nanoid';

import { EMPTY_SUBMISSION_FILE_ERROR, getSubmissionFileExtension, isEmptySubmissionAttachment, MAX_SUBMISSION_FILE_SIZE } from '@/lib/submissionFile';

export async function submitAction(formData: FormData) {
    try {
        const type = formData.get('type') as string;
        const title = formData.get('title') as string;
        const author = formData.get('name') as string;
        const content = formData.get('desc') as string;
        const group = formData.get('group') as string;

        const file = formData.get('file') as File | null;
        const link = formData.get('link') as string;

        if (!type || !title || !content) {
            return { error: 'Missing required fields' };
        }

        let fileUrl: string | null = null;

        if (link && type === 'tool') {
            fileUrl = link;
        } else if (isEmptySubmissionAttachment(file)) {
            return { error: EMPTY_SUBMISSION_FILE_ERROR, errorCode: 'empty_attachment' as const };
        } else if (file && file.size > 0 && file.name && file.name !== 'undefined') {
            if (file.size > MAX_SUBMISSION_FILE_SIZE) {
                return { error: 'Файл слишком большой. Максимум 20 МБ.' };
            }

            const ext = getSubmissionFileExtension(file.name);
            if (!ext) {
                return { error: 'Неподдерживаемый формат файла.' };
            }

            const randomId = nanoid(8);
            const filename = `submission-${Date.now()}-${randomId}.${ext}`;

            const blob = await put(filename, file, {
                access: 'public',
                token: process.env.BLOB_READ_WRITE_TOKEN,
            });

            fileUrl = blob.url;
        }

        const { getCurrentUser } = await import('@/lib/auth');
        const user = await getCurrentUser();

        const submission = await prisma.submission.create({
            data: {
                type,
                title,
                author: author || 'Аноним',
                group: group || null,
                content: content,
                fileUrl: fileUrl,
                status: 'pending',
                checkId: crypto.randomUUID(),
                userId: user?.id || null,
            },
        });

        return { success: true, checkId: submission.checkId };
    } catch (error: any) {
        console.error('Submission action error:', error);
        return { error: error.message || 'Internal Server Error' };
    }
}
