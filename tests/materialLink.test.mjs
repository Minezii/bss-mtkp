import { test } from 'node:test';
import assert from 'node:assert/strict';
import { materialLink } from './loadRegressionSource.mjs';

const { resolveStoredLink, openableHref } = await materialLink();

test('ordinary web and internal links preserve their intended destination', () => {
    for (const [kind, href] of [
        ['external', 'https://example.test/notes?term=1'],
        ['external', 'http://example.test/notes'],
        ['internal', '/tools/spell-check?term=1'],
    ]) {
        assert.deepEqual(resolveStoredLink(`  ${href}  `), { kind, href });
        assert.equal(openableHref(href), href);
    }
});

test('legacy attachment placeholders are labels, not destinations', () => {
    const value = ' [Attached: notes for class.pdf] ';
    assert.deepEqual(resolveStoredLink(value), { kind: 'attachment', filename: 'notes for class.pdf' });
    assert.equal(openableHref(value), null);
});

test('missing values, broken placeholders and unsupported link types stay non-openable', () => {
    for (const value of [
        undefined, null, '', '  ', '[attached: undefined]', '[attached: NULL]', '[attached: ]',
        'notes.pdf', 'loading...', 'mailto:student@example.test', 'ftp://example.test/notes',
        '//example.test/notes',
    ]) {
        assert.deepEqual(resolveStoredLink(value), { kind: 'none' }, String(value));
        assert.equal(openableHref(value), null, String(value));
    }
});

test('stored Irmis summary links resolve to the local reader', () => {
    const uuid = '7eaef145-cc4a-41b6-a476-21cf039a1750';
    const href = `/summary/${uuid}`;
    for (const value of [href, `https://irmis.example.test${href}?from=catalog`]) {
        assert.deepEqual(resolveStoredLink(value), { kind: 'summary', uuid, href });
        assert.equal(openableHref(value), href);
    }
    assert.deepEqual(resolveStoredLink('/summary/not-a-uuid'), {
        kind: 'internal', href: '/summary/not-a-uuid',
    });
});
