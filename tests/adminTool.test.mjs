import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import ts from 'typescript';

const source = await readFile(new URL('../lib/adminTool.ts', import.meta.url), 'utf8');
const { outputText } = ts.transpileModule(source, {
    compilerOptions: { target: ts.ScriptTarget.ES2022, module: ts.ModuleKind.ESNext },
});
const { parseToolInput, toolInputLimits } = await import(
    `data:text/javascript;base64,${Buffer.from(outputText).toString('base64')}`
);
const example = { name: 'Тестовый инструмент', category: 'Математика', url: 'https://example.invalid/path', desc: 'Описание' };

test('tool input keeps supported links and trims all labels', () => {
    const input = { ...example, name: '  Тестовый инструмент  ', desc: '  Первая строка\nВторая строка  ' };
    assert.deepEqual(parseToolInput(input), { ok: true, tool: { ...example, desc: 'Первая строка\nВторая строка' } });
    const internal = { ...example, url: '/tools?from=catalog#tool-list' };
    assert.deepEqual(parseToolInput(internal), { ok: true, tool: internal });
});

test('missing, blank and oversized tool fields are rejected', () => {
    for (const [field, max] of Object.entries(toolInputLimits)) {
        for (const value of [undefined, 123, '  ', 'a'.repeat(max + 1)]) {
            assert.deepEqual(parseToolInput({ ...example, [field]: value }), { ok: false, field });
        }
    }
});

test('non-web and malformed links are rejected', () => {
    for (const url of ['example.invalid', 'https://', 'ftp://example.invalid', '//example.invalid']) {
        assert.deepEqual(parseToolInput({ ...example, url }), { ok: false, field: 'url' });
    }
});
