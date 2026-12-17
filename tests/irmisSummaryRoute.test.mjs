import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createServer } from 'node:http';
import { irmisSummaryRoute } from './loadRegressionSource.mjs';

const { GET } = await irmisSummaryRoute();
const uuid = '7eaef145-cc4a-41b6-a476-21cf039a1750';
const upstreamPath = `/summaries/${uuid}`;
const payload = '{"name": "Производная", "message": {"blocks": []}}';
const summary = () => GET(
    new Request(`http://127.0.0.1/api/summaries/${uuid}`),
    { params: Promise.resolve({ uuid }) },
);

async function withUpstream(handler, timeout, run) {
    const paths = [];
    const server = createServer((request, response) => {
        paths.push(request.url);
        handler(response);
    });
    const base = process.env.IRMIS_API_BASE_URL;
    const deadline = process.env.IRMIS_API_TIMEOUT_MS;
    try {
        await new Promise((resolve, reject) => {
            server.once('error', reject);
            server.listen(0, '127.0.0.1', resolve);
        });
        process.env.IRMIS_API_BASE_URL = `http://127.0.0.1:${server.address().port}`;
        process.env.IRMIS_API_TIMEOUT_MS = String(timeout);
        await run();
        assert.deepEqual(paths, [upstreamPath]);
    } finally {
        if (base === undefined) delete process.env.IRMIS_API_BASE_URL;
        else process.env.IRMIS_API_BASE_URL = base;
        if (deadline === undefined) delete process.env.IRMIS_API_TIMEOUT_MS;
        else process.env.IRMIS_API_TIMEOUT_MS = deadline;
        await new Promise(resolve => {
            server.close(resolve);
            server.closeAllConnections();
        });
    }
}

test('Irmis deadline includes a slow summary body after a quick response header', async t => {
    t.mock.method(console, 'error', () => {});
    await withUpstream(response => {
        response.writeHead(200, { 'Content-Type': 'application/json' });
        response.write(payload.slice(0, 5));
        const timer = setTimeout(() => response.end(payload.slice(5)), 1_200);
        response.once('close', () => clearTimeout(timer));
    }, 350, async () => {
        const response = await summary();
        assert.equal(response.status, 504);
        assert.equal(response.headers.get('cache-control'), 'no-store, max-age=0');
        assert.deepEqual(await response.json(), { error: 'Irmis API timed out' });
    });
});

test('Irmis reports a failed upstream connection while receiving the summary', async t => {
    t.mock.method(console, 'error', () => {});
    await withUpstream(response => {
        response.writeHead(200, { 'Content-Type': 'application/json' });
        response.write(payload.slice(0, 5));
        const timer = setTimeout(() => response.destroy(), 100);
        response.once('close', () => clearTimeout(timer));
    }, 1_000, async () => {
        const response = await summary();
        assert.equal(response.status, 502);
        assert.equal(response.headers.get('cache-control'), 'no-store, max-age=0');
        assert.deepEqual(await response.json(), { error: 'Failed to reach Irmis API' });
    });
});

test('Irmis forwards a successful payload verbatim without upstream cookies or cache controls', async () => {
    await withUpstream(response => {
        response.writeHead(200, {
            'Content-Type': 'application/json; charset=utf-8',
            'Cache-Control': 'public, max-age=300',
            'Set-Cookie': 'example=fixture',
        });
        response.end(payload);
    }, 1_000, async () => {
        const response = await summary();
        assert.equal(response.status, 200);
        assert.equal(await response.text(), payload);
        assert.equal(response.headers.get('content-type'), 'application/json; charset=utf-8');
        assert.equal(response.headers.get('cache-control'), 'no-store, max-age=0');
        assert.equal(response.headers.get('set-cookie'), null);
    });
});

test('Irmis still reports missing summaries as 404 without waiting for an upstream error page', async () => {
    await withUpstream(response => {
        response.writeHead(404, { 'Content-Type': 'text/html' });
        response.flushHeaders();
    }, 350, async () => {
        const response = await summary();
        assert.equal(response.status, 404);
        assert.deepEqual(await response.json(), { error: 'Summary not found', upstreamStatus: 404 });
    });
});
