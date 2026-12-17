import { timingSafeEqual } from 'node:crypto';

export const runtime = 'nodejs';

const INVALID_TOKEN_CHAR = /[^A-Za-z0-9_-]/;
const MAX_BODY_BYTES = 16_384;
const NO_STORE = { 'Cache-Control': 'no-store' };

function empty(status: number) {
    return new Response(null, { status, headers: NO_STORE });
}

function webAppUrl(raw?: string): string | null {
    if (!raw) return null;
    try {
        const url = new URL(raw);
        if (url.protocol === 'https:' && url.hostname && !url.username && !url.password &&
            url.pathname === '/telegram' && !url.search && !url.hash) {
            return url.origin + '/telegram';
        }
    } catch {
        // Invalid deployment configuration.
    }
    return null;
}

function isRecord(value: unknown): value is Record<string, unknown> {
    return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function positiveInteger(value: unknown): value is number {
    return typeof value === 'number' && Number.isSafeInteger(value) && value > 0;
}

export async function POST(request: Request) {
    const secret = process.env.TELEGRAM_WEBHOOK_SECRET;
    const url = webAppUrl(process.env.TELEGRAM_MINI_APP_URL);
    if (!secret || secret.length < 32 || secret.length > 256 || INVALID_TOKEN_CHAR.test(secret) || !url) return empty(503);

    const supplied = request.headers.get('x-telegram-bot-api-secret-token');
    if (!supplied || INVALID_TOKEN_CHAR.test(supplied) || supplied.length !== secret.length ||
        !timingSafeEqual(Buffer.from(supplied), Buffer.from(secret))) return empty(403);

    if (request.headers.get('content-type')?.split(';')[0].trim().toLowerCase() !== 'application/json') {
        return empty(415);
    }
    const length = request.headers.get('content-length');
    if (length !== null && (!/^\d+$/.test(length) || Number(length) > MAX_BODY_BYTES)) return empty(413);
    if (!request.body) return empty(400);

    const reader = request.body.getReader();
    const bytes = new Uint8Array(MAX_BODY_BYTES);
    let used = 0;
    let update: unknown;
    try {
        while (true) {
            const { done, value } = await reader.read();
            if (done) break;
            if (used + value.length > MAX_BODY_BYTES) {
                void reader.cancel().catch(() => undefined);
                return empty(413);
            }
            bytes.set(value, used);
            used += value.length;
        }
        update = JSON.parse(new TextDecoder('utf-8', { fatal: true }).decode(bytes.subarray(0, used)));
    } catch {
        return empty(400);
    } finally {
        reader.releaseLock();
    }

    if (!isRecord(update) || !positiveInteger(update.update_id)) return empty(400);
    const message = update.message;
    if (!isRecord(message) || !isRecord(message.chat) || !isRecord(message.from) ||
        message.chat.type !== 'private' || !positiveInteger(message.chat.id) ||
        message.from.id !== message.chat.id || message.from.is_bot !== false || message.forward_origin ||
        message.text !== '/start') return empty(204);

    // Telegram executes this method from the webhook response; the app makes no Bot API request.
    return Response.json({
        method: 'sendMessage',
        chat_id: message.chat.id,
        text: 'БСС МТКП: материалы и конспекты для студентов.',
        reply_markup: {
            inline_keyboard: [[{ text: 'Открыть каталог', web_app: { url } }]],
        },
    }, { headers: NO_STORE });
}
