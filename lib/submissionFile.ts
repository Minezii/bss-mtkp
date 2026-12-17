export const MAX_SUBMISSION_FILE_SIZE = 20 * 1024 * 1024;
export const EMPTY_SUBMISSION_FILE_ERROR = 'Файл пустой. Выбери другой файл или продолжи без него.';

export function isEmptySubmissionAttachment(file: Pick<File, 'name' | 'size'> | null): boolean {
    // An unfilled file input may reach the server as an empty placeholder.
    return Boolean(file && file.size === 0 && file.name && file.name !== 'undefined');
}

const extensions = [
    'pdf', 'doc', 'docx', 'png', 'jpg', 'jpeg', 'gif', 'webp',
    'txt', 'rtf', 'odt', 'zip', 'rar', '7z', 'ppt', 'pptx',
    'xls', 'xlsx', 'csv',
];

export const submissionFileAccept = extensions.map(ext => `.${ext}`).join(',');

export function getSubmissionFileExtension(filename: string): string | null {
    const dot = filename.lastIndexOf('.');
    if (dot < 1) return null;
    const ext = filename.slice(dot + 1).toLowerCase();
    return extensions.includes(ext) ? ext : null;
}
