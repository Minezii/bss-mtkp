import { test } from 'node:test';
import assert from 'node:assert/strict';
import { submissionFile } from './loadRegressionSource.mjs';

const { getSubmissionFileExtension, isEmptySubmissionAttachment, submissionFileAccept, MAX_SUBMISSION_FILE_SIZE } = await submissionFile();
const extensions = 'pdf doc docx png jpg jpeg gif webp txt rtf odt zip rar 7z ppt pptx xls xlsx csv'.split(' ');

test('picker and extension recognizer agree on the case-insensitive allowlist', () => {
    assert.deepEqual(submissionFileAccept.split(',').sort(), extensions.map(ext => `.${ext}`).sort());
    for (const ext of extensions) {
        assert.equal(getSubmissionFileExtension(`class.notes.${ext}`), ext);
        assert.equal(getSubmissionFileExtension(`Class Notes.${ext.toUpperCase()}`), ext);
    }
});

test('unsupported and ordinary extensionless names do not match', () => {
    for (const name of ['', 'notes', 'pdf', 'DOCX', '.pdf', 'notes.', 'notes.md', 'notes.pdf.bak']) {
        assert.equal(getSubmissionFileExtension(name), null, name);
    }
});

test('maximum submission file size stays at 20 MiB', () => {
    assert.equal(MAX_SUBMISSION_FILE_SIZE, 20 * 1024 * 1024);
});

test('a named zero-byte file is different from an unfilled optional input', () => {
    assert.equal(isEmptySubmissionAttachment({ name: 'notes.pdf', size: 0 }), true);
    assert.equal(isEmptySubmissionAttachment({ name: 'notes.pdf', size: 1 }), false);
    assert.equal(isEmptySubmissionAttachment({ name: '', size: 0 }), false);
    assert.equal(isEmptySubmissionAttachment({ name: 'undefined', size: 0 }), false);
    assert.equal(isEmptySubmissionAttachment(null), false);
});
