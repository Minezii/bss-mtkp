import { test } from 'node:test';
import assert from 'node:assert/strict';
import { randomBytes } from 'node:crypto';
import { readFile } from 'node:fs/promises';
import ts from 'typescript';

// Load only the checked-in TypeScript source on Node 20; no session input is executed.
const source = await readFile(new URL('../lib/sessionToken.ts', import.meta.url), 'utf8');
const { outputText } = ts.transpileModule(source, {
    compilerOptions: { target: ts.ScriptTarget.ES2022, module: ts.ModuleKind.ESNext },
});
const moduleSource = outputText.replace(/from ['"]jose['"]/, `from ${JSON.stringify(import.meta.resolve('jose'))}`);
const { sessionKeyConfigured, signSession, verifySession } = await import(
    `data:text/javascript;base64,${Buffer.from(moduleSource).toString('base64')}`
);

test('configured student/admin sessions and fail-closed verification', async () => {
    const original = process.env.JWT_SECRET;
    const student = { role: 'student', id: 1, username: 'fixture', displayName: 'Fixture' };
    const admin = { role: 'admin' };
    try {
        delete process.env.JWT_SECRET;
        assert.equal(sessionKeyConfigured(), false);
        await assert.rejects(signSession(student));
        assert.equal(await verifySession(undefined), null);

        process.env.JWT_SECRET = randomBytes(32).toString('hex');
        assert.equal(sessionKeyConfigured(), true);
        const studentToken = await signSession(student);
        const adminToken = await signSession(admin);
        assert.deepEqual(await verifySession(studentToken), student);
        assert.deepEqual(await verifySession(adminToken), admin);
        assert.equal(await verifySession('malformed'), null);

        process.env.JWT_SECRET = randomBytes(32).toString('hex');
        assert.equal(await verifySession(adminToken), null);
        process.env.JWT_SECRET = 'short';
        await assert.rejects(signSession(admin));
        assert.equal(await verifySession(studentToken), null);
        delete process.env.JWT_SECRET;
        assert.equal(await verifySession(studentToken), null);
    } finally {
        if (original === undefined) delete process.env.JWT_SECRET;
        else process.env.JWT_SECRET = original;
    }
});
