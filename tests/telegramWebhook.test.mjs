import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import ts from 'typescript';

const source = await readFile(new URL('../app/api/telegram/webhook/route.ts', import.meta.url), 'utf8');
const { outputText } = ts.transpileModule(source, {
    compilerOptions: { target: ts.ScriptTarget.ES2022, module: ts.ModuleKind.ESNext },
});
const { POST } = await import(`data:text/javascript;base64,${Buffer.from(outputText).toString('base64')}`);
const secret = 'fixture-webhook-secret-only-not-real';
const url = 'https://bss.example.test/telegram';
const message = { text: '/start', chat: { id: 7000000000001, type: 'private' }, from: { id: 7000000000001, is_bot: false } };
const update = { update_id: 1, message };
const request = (body = JSON.stringify(update), token = secret, type = 'application/json') => new Request(
    'https://wrong.example.test/api/telegram/webhook', {
        method: 'POST', headers: { 'Content-Type': type, ...(token ? { 'X-Telegram-Bot-Api-Secret-Token': token } : {}) },
        body, duplex: 'half',
    },
);

test('Telegram webhook fails closed and only generates an inline response to private /start', async () => {
    const old = { TELEGRAM_WEBHOOK_SECRET: process.env.TELEGRAM_WEBHOOK_SECRET, TELEGRAM_MINI_APP_URL: process.env.TELEGRAM_MINI_APP_URL };
    try {
        delete process.env.TELEGRAM_WEBHOOK_SECRET;
        delete process.env.TELEGRAM_MINI_APP_URL;
        assert.equal((await POST(request())).status, 503);
        process.env.TELEGRAM_WEBHOOK_SECRET = secret;
        for (const bad of ['', 'http://bss.example.test/telegram', 'https://bss.example.test/', 'https://u@bss.example.test/telegram', url + '?forward=1', url + '#x']) {
            process.env.TELEGRAM_MINI_APP_URL = bad;
            assert.equal((await POST(request())).status, 503);
        }
        process.env.TELEGRAM_MINI_APP_URL = url;
        process.env.TELEGRAM_WEBHOOK_SECRET = 'short';
        assert.equal((await POST(request())).status, 503);
        process.env.TELEGRAM_WEBHOOK_SECRET = secret;
        for (const token of ['', secret.slice(1) + 'x', secret + ',' + secret]) {
            assert.equal((await POST(request(undefined, token))).status, 403);
        }
        assert.equal((await POST(request(undefined, secret, 'text/plain'))).status, 415);
        assert.equal((await POST(request('{'))).status, 400);
        assert.equal((await POST(request('null'))).status, 400);
        assert.equal((await POST(request(' '.repeat(16_385)))).status, 413);
        const large = new ReadableStream({ start(c) { c.enqueue(new Uint8Array(9000)); c.enqueue(new Uint8Array(9000)); c.close(); } });
        assert.equal((await POST(request(large))).status, 413);
        for (const body of [
            { update_id: 2, edited_message: message },
            { update_id: 2, message: { ...message, text: '/start payload' } },
            { update_id: 2, message: { ...message, forward_origin: { type: 'user' } } },
            { update_id: 2, message: { ...message, from: { ...message.from, is_bot: true } } },
            { update_id: 2, message: { ...message, from: { ...message.from, id: 2 } } },
            { update_id: 2, message: { ...message, chat: { id: -200, type: 'group' } } },
            { update_id: 2, message: { ...message, chat: { id: Number.MAX_SAFE_INTEGER + 1, type: 'private' } } },
        ]) {
            const response = await POST(request(JSON.stringify(body)));
            assert.equal(response.status, 204);
            assert.equal(await response.text(), '');
        }
        const response = await POST(request());
        assert.equal(response.status, 200);
        assert.equal(response.headers.get('cache-control'), 'no-store');
        assert.deepEqual(await response.json(), {
            method: 'sendMessage', chat_id: message.chat.id,
            text: 'БСС МТКП: материалы и конспекты для студентов.',
            reply_markup: { inline_keyboard: [[{ text: 'Открыть каталог', web_app: { url } }]] },
        });
    } finally {
        for (const [key, value] of Object.entries(old)) {
            if (value === undefined) delete process.env[key];
            else process.env[key] = value;
        }
    }
});
