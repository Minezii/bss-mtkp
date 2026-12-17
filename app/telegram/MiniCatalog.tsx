'use client';

import Link from 'next/link';
import { ArrowRight, BookOpen, FileText } from 'lucide-react';
import { useEffect, useState } from 'react';
import { summaryUuidFromFileUrl } from '@/lib/materialLink';

type Item = { href: string; title: string; subject: string; course: number; kind: 'material' | 'summary'; time: number };
type Feed = { items: Item[]; error: boolean };
const empty: Feed = { items: [], error: false };
const clean = (text: string) => text.trim().toLocaleLowerCase('ru');
const fields = 'min-h-11 min-w-0 w-full rounded-lg border border-border bg-card px-3 text-base focus-visible:outline-2 focus-visible:outline-primary';
const uuid = /^[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i;

function readItem(raw: unknown, kind: Item['kind']): Item | null {
    if (typeof raw !== 'object' || raw === null) return null;
    const row = raw as Record<string, unknown>;
    if (typeof row.title !== 'string' || !row.title.trim()) return null;
    let href: string;
    if (kind === 'summary') {
        if (typeof row.uuid !== 'string' || !uuid.test(row.uuid)) return null;
        href = '/summary/' + row.uuid;
    } else {
        const linkedSummary = typeof row.fileUrl === 'string' && summaryUuidFromFileUrl(row.fileUrl);
        const id = typeof row.id === 'number' ? String(row.id) : row.id;
        if (typeof id !== 'string' || !/^[A-Za-z0-9_-]{1,128}$/.test(id)) return null;
        href = linkedSummary ? '/summary/' + linkedSummary : '/material/' + id;
    }
    return {
        href, kind, title: row.title.trim(), subject: typeof row.subject === 'string' ? row.subject.trim() : '',
        course: typeof row.course === 'number' && [1, 2, 3, 4].includes(row.course) ? row.course : 0,
        time: typeof row.createdAt === 'string' ? Date.parse(row.createdAt) || 0 : 0,
    };
}

async function load(kind: Item['kind'], signal: AbortSignal): Promise<Feed> {
    try {
        const response = await fetch(kind === 'material' ? '/api/materials?course=all&view=catalog' : '/api/summaries/sync', {
            signal, method: 'GET', credentials: 'omit',
        });
        if (!response.ok) return { items: [], error: true };
        const data: unknown = await response.json();
        if (!Array.isArray(data)) return { items: [], error: true };
        const items = data.map(row => readItem(row, kind)).filter((row): row is Item => row !== null);
        return { items, error: items.length !== data.length };
    } catch {
        return { items: [], error: true };
    }
}

export default function MiniCatalog() {
    const [query, setQuery] = useState('');
    const [course, setCourse] = useState('');
    const [subject, setSubject] = useState('');
    const [attempt, setAttempt] = useState(0);
    const [result, setResult] = useState<{ attempt: number; material: Feed; summary: Feed } | null>(null);
    const loading = result?.attempt !== attempt;
    useEffect(() => {
        const active = new AbortController();
        const request = new AbortController();
        const timeout = window.setTimeout(() => request.abort(), 8000);
        Promise.all([load('material', request.signal), load('summary', request.signal)]).then(([material, summary]) => {
            window.clearTimeout(timeout);
            if (!active.signal.aborted) setResult({ attempt, material, summary });
        });
        return () => { active.abort(); request.abort(); window.clearTimeout(timeout); };
    }, [attempt]);

    const material = result?.material ?? empty;
    const summary = result?.summary ?? empty;
    const items = [...material.items, ...summary.items].sort((a, b) => b.time - a.time);
    const subjects = [...new Map(items.filter(item => item.subject).map(item => [clean(item.subject), item.subject])).entries()]
        .sort((a, b) => a[1].localeCompare(b[1], 'ru'));
    const matches = items.filter(item => (!course || item.course === Number(course)) &&
        (!subject || clean(item.subject) === subject) &&
        (!clean(query) || [item.title, item.subject].some(text => clean(text).includes(clean(query)))));
    const errors = material.error || summary.error;
    const totalFailure = material.error && summary.error && items.length === 0;
    const filtered = query.trim() || course || subject;

    return (
        <section aria-label="Каталог" className="space-y-3">
            <label className="grid gap-1 text-sm font-medium">Поиск
                <input type="search" value={query} onChange={event => setQuery(event.target.value)} placeholder="Название или предмет" className={fields} />
            </label>
            <div className="grid grid-cols-[minmax(0,2fr)_minmax(0,3fr)] gap-2">
                <label className="grid min-w-0 gap-1 text-sm font-medium">Курс
                    <select aria-label="Курс" className={fields} value={course} onChange={event => setCourse(event.target.value)}>
                        <option value="">Все курсы</option>
                        {[1, 2, 3, 4].map(number => <option key={number} value={number}>{number}-й курс</option>)}
                    </select>
                </label>
                <label className="grid min-w-0 gap-1 text-sm font-medium">Предмет
                    <select aria-label="Предмет" className={fields} value={subject} onChange={event => setSubject(event.target.value)}>
                        <option value="">Все предметы</option>
                        {subject && !subjects.some(([value]) => value === subject) && <option value={subject}>{subject}</option>}
                        {subjects.map(([value, name]) => <option key={value} value={value}>{name}</option>)}
                    </select>
                </label>
            </div>
            {filtered && <button type="button" className="min-h-11 text-sm font-semibold text-primary underline" onClick={() => { setQuery(''); setCourse(''); setSubject(''); }}>Сбросить фильтры</button>}
            <p aria-live="polite" className="text-sm text-muted-foreground">
                {loading ? 'Загрузка каталога…' : totalFailure ? 'Каталог не загрузился.' : `Результаты: ${matches.length}`}
            </p>
            {!loading && errors && <div className="flex flex-wrap items-center justify-between gap-x-3 rounded-lg border border-border bg-card px-3 py-1 text-sm">
                {!totalFailure && <p role="status">Часть каталога не загрузилась.</p>}
                <button type="button" className="min-h-11 font-semibold text-primary underline" onClick={() => setAttempt(n => n + 1)}>Повторить</button>
            </div>}
            {!loading && !totalFailure && !matches.length && <p className="rounded-lg border border-dashed border-border px-3 py-5 text-sm">{filtered ? (errors ? 'В загруженной части ничего не найдено.' : 'Ничего не найдено.') : (errors ? 'В загруженной части нет материалов.' : 'Материалов пока нет.')}</p>}
            {matches.length > 0 && <ul className="divide-y divide-border rounded-lg border border-border bg-card">
                {matches.map((item, index) => {
                    const Icon = item.kind === 'summary' ? BookOpen : FileText;
                    return <li key={item.kind + item.href + index}>
                        <Link prefetch={false} href={item.href} className="grid grid-cols-[auto_minmax(0,1fr)_auto] items-center gap-2 px-3 py-3 hover:bg-secondary focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-primary">
                            <Icon size={17} className="text-primary" aria-hidden />
                            <span className="min-w-0 [overflow-wrap:anywhere]">
                                <span className="block text-xs text-muted-foreground">{[item.kind === 'summary' ? 'Ирмис' : 'Материал', item.subject, item.course && item.course + '-й курс'].filter(Boolean).join(' · ')}</span>
                                <span className="block font-semibold">{item.title}</span>
                            </span>
                            <ArrowRight size={16} aria-hidden />
                        </Link>
                    </li>;
                })}
            </ul>}
        </section>
    );
}
