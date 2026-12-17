export const toolInputLimits = { name: 140, category: 100, url: 2048, desc: 1500 } as const;

export type ToolInput = { name: string; category: string; url: string; desc: string };
export type ToolRecord = Omit<ToolInput, 'url'> & { url: string | null; id: number; createdAt: string };
export type ToolField = keyof ToolInput;
type ParsedTool = { ok: true; tool: ToolInput } | { ok: false; field: ToolField | null };

const internalOrigin = 'https://bss.invalid';

export function parseToolInput(raw: unknown): ParsedTool {
    if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return { ok: false, field: null };
    const tool = {} as ToolInput;
    for (const field of Object.keys(toolInputLimits) as ToolField[]) {
        const input = (raw as Record<string, unknown>)[field];
        if (typeof input !== 'string') return { ok: false, field };
        const value = input.trim();
        // Descriptions may be multiline. Other fields must fit on one line.
        const badText = field === 'desc' ? /[\x00-\x08\x0b\x0c\x0e-\x1f\x7f]/ : /[\x00-\x1f\x7f]/;
        if (!value || value.length > toolInputLimits[field] || badText.test(value)) {
            return { ok: false, field };
        }
        tool[field] = value;
    }

    const { url } = tool;
    const internal = url.startsWith('/') && !url.startsWith('//');
    if (/[\s\\]/u.test(url) || (!internal && !/^https?:\/\//i.test(url))) return { ok: false, field: 'url' };
    try {
        const parsed = new URL(url, internalOrigin);
        if (parsed.username || parsed.password || (internal && parsed.origin !== internalOrigin)) {
            return { ok: false, field: 'url' };
        }
        // Keep the relative path relative and preserve the entered URL (including any query and hash).
        return { ok: true, tool };
    } catch {
        return { ok: false, field: 'url' };
    }
}
