export const MAX_SUBMISSION_FILE_SIZE = 20 * 1024 * 1024;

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
