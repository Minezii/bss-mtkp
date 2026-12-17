import { SUMMARY_UUID_RE } from '@/lib/irmis';

export class PublicationInputError extends Error {
    constructor(readonly status: 400 | 413 | 415) {
        super('Invalid publication input');
    }
}

export async function readPublicationJson(request: Request, limit: number): Promise<unknown> {
    if (request.headers.get('content-type')?.split(';', 1)[0].trim().toLowerCase() !== 'application/json') {
        throw new PublicationInputError(415);
    }
    const length = request.headers.get('content-length');
    if (length !== null && Number(length) > limit) throw new PublicationInputError(413);
    if (!request.body) throw new PublicationInputError(400);

    const reader = request.body.getReader();
    const decoder = new TextDecoder('utf-8', { fatal: true });
    let text = '';
    let bytes = 0;
    try {
        for (;;) {
            const { done, value } = await reader.read();
            if (done) break;
            bytes += value.byteLength;
            if (bytes > limit) {
                void reader.cancel().catch(() => undefined);
                throw new PublicationInputError(413);
            }
            text += decoder.decode(value, { stream: true });
        }
        return JSON.parse(text + decoder.decode()) as unknown;
    } catch (error) {
        if (error instanceof PublicationInputError) throw error;
        void reader.cancel().catch(() => undefined);
        throw new PublicationInputError(400);
    } finally {
        reader.releaseLock();
    }
}

export function asPublicationObject(value: unknown): Record<string, unknown> {
    if (!value || typeof value !== 'object' || Array.isArray(value)) throw new PublicationInputError(400);
    return value as Record<string, unknown>;
}

function fieldText(value: unknown, maximum: number) {
    if (typeof value !== 'string') throw new PublicationInputError(400);
    const text = value.trim();
    if (!text || text.length > maximum || /[\u0000-\u001f\u007f]/.test(text)) throw new PublicationInputError(400);
    return text;
}

export function parsePublication(value: unknown) {
    const input = asPublicationObject(value);
    const { uuid, title, subject, course } = input;
    if (Object.keys(input).length !== 4 || typeof uuid !== 'string' || !SUMMARY_UUID_RE.test(uuid) ||
        typeof course !== 'number' || !Number.isInteger(course) || course < 1 || course > 4) {
        throw new PublicationInputError(400);
    }
    return { uuid: uuid.toLowerCase(), title: fieldText(title, 200), subject: fieldText(subject, 100), course };
}

export function parsePublicationBatch(value: unknown) {
    const input = asPublicationObject(value);
    if (Object.keys(input).length !== 1 || !Array.isArray(input.summaries) ||
        input.summaries.length < 1 || input.summaries.length > 50) throw new PublicationInputError(400);
    const items = input.summaries.map(parsePublication);
    if (new Set(items.map(item => item.uuid)).size !== items.length) throw new PublicationInputError(400);
    return items;
}

export function publicationErrorMessage(status: PublicationInputError['status']) {
    return status === 413 ? 'Publication body too large' : status === 415 ? 'Expected application/json' : 'Invalid publication data';
}
