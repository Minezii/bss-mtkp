'use client';

import { useEffect, useRef, type ReactNode } from 'react';
import { ArrowUpRight, Globe } from 'lucide-react';
import katex from 'katex';
import 'katex/dist/katex.min.css';

type RecordValue = Record<string, unknown>;
const object = (value: unknown): RecordValue =>
    value && typeof value === 'object' && !Array.isArray(value) ? value as RecordValue : {};
const text = (value: unknown) => typeof value === 'string' ? value : '';
const array = (value: unknown): unknown[] => Array.isArray(value) ? value : [];
const tags = new Map<string, 'strong' | 'em' | 'mark' | 'code' | 'u' | 's'>([
    ['b', 'strong'], ['strong', 'strong'], ['i', 'em'], ['em', 'em'], ['mark', 'mark'],
    ['code', 'code'], ['u', 'u'], ['s', 's'],
]);
const entities: Record<string, string> = { amp: '&', lt: '<', gt: '>', quot: '"', apos: "'", nbsp: '\u00a0' };

function decode(source: string) {
    return source.replace(/&(#x[\da-f]+|#\d+|amp|lt|gt|quot|apos|nbsp);/gi, (whole, entity: string) => {
        const name = entity.toLowerCase();
        if (!name.startsWith('#')) return entities[name] ?? whole;
        const code = name.startsWith('#x') ? parseInt(name.slice(2), 16) : parseInt(name.slice(1), 10);
        return code > 0 && code <= 0x10ffff && !(code >= 0xd800 && code <= 0xdfff) ? String.fromCodePoint(code) : '\ufffd';
    });
}

function Formula({ formula, delimiter }: { formula: string; delimiter: string }) {
    const target = useRef<HTMLSpanElement>(null);
    const literal = delimiter + formula + delimiter;
    useEffect(() => {
        const node = target.current;
        if (!node) return;
        try {
            katex.render(formula, node, { displayMode: delimiter === '$$', trust: false, throwOnError: true, maxExpand: 100, maxSize: 10, globalGroup: false });
        } catch { node.textContent = literal; }
        return () => { node.textContent = ''; };
    }, [formula, delimiter, literal]);
    return <span className={delimiter === '$$' ? 'block overflow-x-auto' : undefined}><span ref={target} /><noscript>{literal}</noscript></span>;
}

// A single budget also bounds nested content: 120k text characters, 1,500
// rendered records/cells/tokens and 120 formulas per document.
type Budget = { chars: number; nodes: number; formulas: number; truncated: boolean };
function bounded(value: unknown, budget: Budget, limit = 120_000) {
    const raw = text(value);
    const length = Math.min(raw.length, budget.chars, limit);
    if (length < raw.length) budget.truncated = true;
    budget.chars -= length;
    return raw.slice(0, length);
}
function takeNode(budget: Budget) {
    if (budget.nodes > 0) { budget.nodes--; return true; }
    budget.truncated = true;
    return false;
}

function mathText(source: string, budget: Budget): ReactNode[] {
    const result: ReactNode[] = [];
    // Only matched, bounded delimiters. Escaped dollars stay as text.
    const re = /(?<!\\)(\$\$|\$)((?:\\[\s\S]|[^$\\]){1,1000}?)(?<!\\)\1(?!\$)/g;
    let last = 0;
    for (const match of source.matchAll(re)) {
        const index = match.index ?? 0;
        if (index > last) result.push(source.slice(last, index));
        if (budget.formulas > 0 && takeNode(budget)) {
            budget.formulas--;
            result.push(<Formula key={index} delimiter={match[1]} formula={match[2]} />);
        } else {
            budget.truncated = true;
            result.push(match[0]);
        }
        last = index + match[0].length;
    }
    if (last < source.length) result.push(source.slice(last));
    return result;
}

function* scanTags(source: string) {
    for (let cursor = 0; cursor < source.length;) {
        const start = source.indexOf('<', cursor);
        if (start < 0) return;
        cursor = start + 1;
        if (source.startsWith('<!--', start)) {
            const close = source.indexOf('-->', start + 4);
            if (close < 0) return;
            cursor = close + 3;
            yield { start, end: cursor, name: '', closing: false, selfClosing: false };
            continue;
        }
        // Bounded name and attribute scan; never retry inside a consumed segment.
        const closing = source[cursor] === '/';
        const nameStart = cursor + Number(closing);
        if (!/[a-z]/i.test(source[nameStart] ?? '')) continue;
        let end = nameStart + 1;
        while (end - nameStart < 64 && /[\w:-]/.test(source[end] ?? '')) end++;
        const name = source.slice(nameStart, end).toLowerCase();
        if (!/[\s/>]/.test(source[end] ?? '')) continue;
        let quote = '';
        for (; end < source.length && end - start <= 2048; end++) {
            const ch = source[end];
            if (ch === '<') break;
            if (quote) { if (ch === quote) quote = ''; continue; }
            if (ch === '"' || ch === "'") { quote = ch; continue; }
            if (ch === '>') {
                yield { start, end: end + 1, name, closing, selfClosing: source[end - 1] === '/' };
                end++;
                break;
            }
        }
        cursor = end;
    }
}

function inline(value: unknown, budget: Budget): ReactNode[] {
    const source = bounded(value, budget);
    const frames: { tag: string; children: ReactNode[]; index: number }[] = [{ tag: '', children: [], index: -1 }];
    const current = () => frames[frames.length - 1];
    const append = (value: string) => {
        if (!value) return;
        const decoded = decode(value);
        current().children.push(...(frames.some(frame => frame.tag === 'code') ? [decoded] : mathText(decoded, budget)));
    };
    const close = () => {
        const frame = frames.pop()!;
        const Tag = tags.get(frame.tag)!;
        current().children.push(<Tag key={frame.index}>{frame.children}</Tag>);
    };
    // Tokenize simple tag-shaped strings, never create a DOM or HTML fragment.
    // Unknown tags and all attributes are ignored; their text remains inert React text.
    let last = 0;
    for (const token of scanTags(source)) {
        if (!takeNode(budget)) break;
        append(source.slice(last, token.start));
        last = token.end;
        const { name, closing, selfClosing, start } = token;
        if (name === 'br' && !closing) { current().children.push(<br key={start} />); continue; }
        if (!tags.has(name)) continue;
        if (closing) {
            if (current().tag === name) close();
        } else if (!selfClosing && frames.length < 24) {
            frames.push({ tag: name, children: [], index: start });
        }
    }
    append(source.slice(last));
    while (frames.length > 1) close();
    return frames[0].children;
}

function safeUrl(value: unknown): URL | null {
    if (typeof value !== 'string' || value.length > 4096) return null;
    try {
        const url = new URL(value.trim());
        return (url.protocol === 'https:' || url.protocol === 'http:') && url.hostname && !url.username && !url.password ? url : null;
    } catch { return null; }
}

function list(items: unknown, style: unknown, budget: Budget, depth = 0) {
    if (depth >= 8) return null;
    const Tag = style === 'ordered' ? 'ol' : 'ul';
    return <Tag className={`space-y-2 pl-6 ${style === 'ordered' ? 'list-decimal' : 'list-disc'}`}>
        {array(items).slice(0, 250).map((value, i) => {
            if (!takeNode(budget)) return null;
            const item = object(value);
            const content = typeof value === 'string' ? value : text(item.content);
            const nested = array(item.items);
            if (!content && !nested.length) return null;
            return <li key={i} className="break-words">{inline(content, budget)}{nested.length > 0 && list(nested, style, budget, depth + 1)}</li>;
        })}
    </Tag>;
}

export default function SummaryRenderer({ data }: { data: unknown }) {
    const blocks = array(object(data).blocks);
    const budget = { chars: 120_000, nodes: 1_500, formulas: 120, truncated: blocks.length > 500 };
    const rendered = blocks.slice(0, 500).flatMap((value, index) => {
        if (!takeNode(budget)) return [];
        const block = object(value);
        const info = object(block.data);
        switch (block.type) {
            case 'header': {
                const Tag = typeof info.level === 'number' && info.level >= 3 ? 'h3' : 'h2';
                return <Tag key={index} className="break-words text-2xl font-semibold tracking-tight">{inline(info.text, budget)}</Tag>;
            }
            case 'paragraph':
                return <p key={index} className="break-words text-lg leading-relaxed">{inline(info.text, budget)}</p>;
            case 'list':
                return <div key={index}>{list(info.items, info.style, budget)}</div>;
            case 'delimiter':
                return <hr key={index} className="my-8 border-border" />;
            case 'code':
                return <pre key={index} tabIndex={0} className="overflow-x-auto rounded-xl border border-border bg-secondary p-4 text-sm"><code>{bounded(info.code, budget)}</code></pre>;
            case 'quote':
                return <blockquote key={index} className="space-y-3 rounded-r-xl border-l-4 border-primary bg-secondary p-4">
                    <p className="break-words leading-relaxed">{inline(info.text, budget)}</p>
                    {text(info.caption) && <cite className="block break-words text-sm text-muted-foreground">{inline(info.caption, budget)}</cite>}
                </blockquote>;
            case 'table':
                return <div key={index} className="overflow-x-auto rounded-xl border border-border" tabIndex={0} aria-label="Таблица конспекта" role="region">
                    <table className="w-full border-collapse text-sm"><tbody>{array(info.content).slice(0, 150).map((row, i) =>
                        <tr key={i}>{array(row).slice(0, 50).map((cell, j) => {
                            if (!takeNode(budget)) return null;
                            const Tag = info.withHeadings === true && i === 0 ? 'th' : 'td';
                            return <Tag key={j} scope={Tag === 'th' ? 'col' : undefined} className="border border-border p-3 text-left">{inline(cell, budget)}</Tag>;
                        })}</tr>
                    )}</tbody></table>
                </div>;
            case 'anyButton':
            case 'linkTool': {
                const url = safeUrl(info.link);
                const meta = object(info.meta);
                const label = (block.type === 'anyButton' ? bounded(info.text, budget, 1000) : bounded(meta.title, budget, 1000)) || url?.hostname;
                if (!url) return label ? <p key={index} className="break-words text-sm text-muted-foreground">{label} · ссылка недоступна</p> : [];
                return <a key={index} href={url.href} target="_blank" rel="noopener noreferrer" className="block space-y-2 rounded-xl border border-border bg-secondary p-4 hover:border-primary">
                    <span className="flex items-start gap-2 font-semibold"><span className="min-w-0 break-words">{label}</span><ArrowUpRight aria-hidden size={16} className="shrink-0 text-primary" /></span>
                    {block.type === 'linkTool' && text(meta.description) && <span className="block break-words text-sm text-muted-foreground">{bounded(meta.description, budget, 3000)}</span>}
                    <span className="flex items-center gap-2 break-all text-xs text-muted-foreground"><Globe aria-hidden size={14} className="shrink-0" />{url.hostname}<span className="sr-only"> (откроется в новой вкладке)</span></span>
                </a>;
            }
            default:
                return [];
        }
    });
    return rendered.length ? <div className="min-w-0 space-y-6">{rendered}{budget.truncated && <p className="text-sm text-muted-foreground">Часть конспекта слишком большая и не показана.</p>}</div> :
        <p className="rounded-xl border border-dashed border-border p-6 text-muted-foreground">В конспекте пока нет доступного содержимого</p>;
}
