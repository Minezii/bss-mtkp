import { test } from 'node:test';
import assert from 'node:assert/strict';
import { summaryPublication } from './loadRegressionSource.mjs';

const { PublicationInputError, readPublicationJson, parsePublication, parsePublicationBatch } =
    await summaryPublication();
const record = {
    uuid: '7EAEF145-CC4A-41B6-A476-21CF039A1750',
    title: '  Linear equations  ',
    subject: ' Algebra ',
    course: 1,
};
const expected = {
    uuid: record.uuid.toLowerCase(), title: 'Linear equations', subject: 'Algebra', course: 1,
};
const withStatus = status => error => error instanceof PublicationInputError && error.status === status;

test('publication records normalize labels and UUIDs and accept both course endpoints', () => {
    assert.deepEqual(parsePublication(record), expected);
    assert.deepEqual(parsePublication({ ...record, course: 4 }), { ...expected, course: 4 });
    assert.deepEqual(parsePublicationBatch({ summaries: [record] }), [expected]);
});

test('publication rejects ordinary malformed records and invalid batch sizes', () => {
    for (const value of [null, [], { uuid: record.uuid }, { ...record, course: '1' },
        { ...record, course: 5 }, { ...record, subject: ' ' }, { ...record, title: 'a'.repeat(201) }]) {
        assert.throws(() => parsePublication(value), withStatus(400));
    }
    for (const summaries of [[], Array(51).fill(record), [record, { ...record, uuid: expected.uuid }]]) {
        assert.throws(() => parsePublicationBatch({ summaries }), withStatus(400));
    }
});

test('JSON body limit counts UTF-8 bytes and allows a body exactly at the limit', async () => {
    const input = { ...record, subject: 'Алгебра' };
    const body = JSON.stringify(input);
    const bytes = Buffer.byteLength(body);
    const request = () => new Request('https://example.test/publication', {
        method: 'POST', headers: { 'content-type': 'application/json; charset=utf-8' }, body,
    });
    assert.deepEqual(await readPublicationJson(request(), bytes), input);
    await assert.rejects(readPublicationJson(request(), bytes - 1), withStatus(413));
});
