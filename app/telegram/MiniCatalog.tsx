'use client';

import Link from 'next/link';
import { ArrowRight, ChevronDown, RotateCw, Search } from 'lucide-react';
import { useEffect, useState } from 'react';
import { summaryUuidFromFileUrl } from '@/lib/materialLink';
import styles from './telegram.module.css';

type Item = { href: string; title: string; subject: string; category: string; course: number; kind: 'material' | 'summary'; time: number };
type Feed = { items: Item[]; error: boolean };
const empty: Feed = { items: [], error: false };
const clean = (text: string) => text.trim().toLocaleLowerCase('ru');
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
        category: typeof row.category === 'string' ? row.category.trim() : '',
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

function CatalogCover({ category, number }: { category: string; number: number }) {
    const pattern = category === 'irmis' ? 'orbit'
        : /лаборат|практик/.test(category) ? 'grid'
        : /лекци/.test(category) ? 'waves'
        : /конспект/.test(category) ? 'hatch' : 'dots';
    return (
        <span className={styles.cover} data-pattern={pattern} aria-hidden>
            {String(number).padStart(2, '0')}
            <svg viewBox="0 0 40 15" fill="none" stroke="currentColor" preserveAspectRatio="none">
                {pattern === 'grid' && <path d="M0 2h40M0 7h40M0 12h40M4 0v15M9 0v15M14 0v15M19 0v15M24 0v15M29 0v15M34 0v15M39 0v15" />}
                {pattern === 'waves' && <path d="M-2 2q6-4 12 0t12 0t12 0t12 0M-2 7q6-4 12 0t12 0t12 0t12 0M-2 12q6-4 12 0t12 0t12 0t12 0" />}
                {pattern === 'hatch' && <path d="M-12 15 3 0M-6 15 9 0M0 15 15 0M6 15 21 0M12 15 27 0M18 15 33 0M24 15 39 0M30 15 45 0M36 15 51 0" />}
                {pattern === 'dots' && <path d="M1 3h39M3 8h37M1 13h39" strokeDasharray="2 3" strokeWidth="2" />}
                {pattern === 'orbit' && <path d="M0 15a20 14 0 0 1 40 0M5 15a15 11 0 0 1 30 0M10 15a10 8 0 0 1 20 0M15 15a5 5 0 0 1 10 0" />}
            </svg>
        </span>
    );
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
        <section aria-label="Каталог">
            <div className={styles.atlas}>
                <svg aria-hidden className={styles.diagram} viewBox="0 0 190 100" fill="none" stroke="currentColor">
                    <path d="M6 48H188M82 0l44 100M12 89 184 12" strokeDasharray="2 4" opacity=".8" />
                    <path d="M23 20h8m-4-4v8m126 57h8m-4-4v8M40 43v10m124-10v10" />
                    <circle cx="103" cy="47" r="49" strokeDasharray="1 3" strokeWidth="2.5" opacity=".8" />
                    <circle cx="103" cy="47" r="57" opacity=".4" />
                    <path d="M28 0v100M174 0v100M0 20h190M0 81h190" opacity=".15" />
                    <g transform="translate(103 47) rotate(-24)">
                        <ellipse rx="87" ry="20" stroke="#d7e5ff" />
                        <circle r="36" fill="#173664" stroke="#d7e5ff" />
                        <ellipse cy="-19" rx="30" ry="8" />
                        <ellipse cy="19" rx="30" ry="8" />
                        <ellipse rx="14" ry="36" />
                        <ellipse rx="29" ry="36" />
                        <ellipse rx="36" ry="11" />
                        <path d="M-36 0h72M0-36v72" />
                        <path d="M-87 0a87 20 0 0 0 174 0" stroke="#d7e5ff" />
                        <circle cx="-57" cy="15" r="6" fill="#ffc55d" stroke="#102345" strokeWidth="2" />
                        <circle cx="48" cy="-17" r="2" fill="#fff" stroke="none" />
                    </g>
                </svg>
                <h1>Учебные материалы</h1>
                <label className={styles.search}>
                    <span className="sr-only">Поиск</span>
                    <Search size={20} aria-hidden />
                    <input type="search" value={query} onChange={event => setQuery(event.target.value)} placeholder="Название или предмет" />
                </label>
            </div>
            <div className={styles.filters}>
                <label>Курс
                    <select aria-label="Курс" value={course} onChange={event => setCourse(event.target.value)}>
                        <option value="">Все</option>
                        {[1, 2, 3, 4].map(number => <option key={number} value={number}>{number}-й курс</option>)}
                    </select>
                    <ChevronDown size={16} aria-hidden />
                </label>
                <label>Предмет
                    <select aria-label="Предмет" value={subject} onChange={event => setSubject(event.target.value)}>
                        <option value="">Все</option>
                        {subject && !subjects.some(([value]) => value === subject) && <option value={subject}>{subject}</option>}
                        {subjects.map(([value, name]) => <option key={value} value={value}>{name}</option>)}
                    </select>
                    <ChevronDown size={16} aria-hidden />
                </label>
            </div>
            <div className={styles.status}>
                <p aria-live="polite">
                    {loading ? 'Загрузка каталога…' : totalFailure ? 'Каталог не загрузился.' : `Результаты: ${matches.length}`}
                </p>
                {filtered && <button type="button" onClick={() => { setQuery(''); setCourse(''); setSubject(''); }}>Сбросить фильтры</button>}
            </div>
            {!loading && errors && (
                <div className={styles.notice}>
                    {!totalFailure && <p role="status">Часть каталога не загрузилась.</p>}
                    <button type="button" onClick={() => setAttempt(n => n + 1)}>
                        <RotateCw size={16} aria-hidden /> Повторить
                    </button>
                </div>
            )}
            {!loading && !totalFailure && !matches.length && (
                <p className={styles.empty} role="status">
                    {filtered ? (errors ? 'В загруженной части ничего не найдено.' : 'Ничего не найдено.') : (errors ? 'В загруженной части нет материалов.' : 'Материалов пока нет.')}
                </p>
            )}
            {matches.length > 0 && <ul>
                {matches.map((item, index) => {
                    const label = item.kind === 'summary' ? 'Ирмис' : item.category || 'Материал';
                    return <li key={item.kind + item.href + index}>
                        <Link prefetch={false} href={item.href} className={styles.record}>
                            <CatalogCover category={item.kind === 'summary' ? 'irmis' : clean(item.category)} number={index + 1} />
                            <span>
                                <strong>{item.title}</strong>
                                <span>{[label, item.subject, item.course && item.course + '-й курс'].filter(Boolean).join(' · ')}</span>
                            </span>
                            <ArrowRight size={17} aria-hidden />
                        </Link>
                    </li>;
                })}
            </ul>}
        </section>
    );
}
