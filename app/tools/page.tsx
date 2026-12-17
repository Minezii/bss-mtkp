'use client';

import { useState, useEffect, useCallback } from 'react';
import { ArrowRight, ArrowUpRight, Calculator, ChevronRight, Clock3, Plus, X } from 'lucide-react';
import Link from 'next/link';
import { resolveStoredLink } from '@/lib/materialLink';
import FlowHeading from '@/components/FlowHeading';

type Tool = { id: number; name: string; url: string; desc: string; category?: string };
const builtin = [
    { href: '/tools/graph-calc', label: 'Графики функций', desc: 'Построй несколько функций на одной системе координат' },
    { href: '/tools/spell-check', label: 'Проверка орфографии', desc: 'Найди опечатки в тексте перед сдачей' },
];

export default function ToolsPage() {
    const [tools, setTools] = useState<Tool[]>([]);
    const [load, setLoad] = useState<'pending' | 'done' | 'error'>('pending');
    const [grades, setGrades] = useState<number[]>([]);
    const [newGrade, setNewGrade] = useState('5');
    const fetchTools = useCallback(async () => {
        setLoad('pending');
        try {
            const res = await fetch('/api/tools');
            if (!res.ok) throw new Error();
            const data = await res.json();
            if (!Array.isArray(data)) throw new Error();
            setTools(data);
            setLoad('done');
        } catch {
            setLoad('error');
        }
    }, []);
    useEffect(() => { void fetchTools(); }, [fetchTools]);

    const byCategory = new Map<string, Tool[]>();
    for (const tool of tools) {
        const link = resolveStoredLink(tool.url);
        if (link.kind === 'internal' && builtin.some(t => t.href === link.href)) continue;
        const key = tool.category?.trim() || 'Другое';
        byCategory.set(key, [...(byCategory.get(key) ?? []), tool]);
    }
    const average = grades.length ? (grades.reduce((a, b) => a + b, 0) / grades.length).toLocaleString('ru-RU', { minimumFractionDigits: 2, maximumFractionDigits: 2 }) : '—';

    return (
        <div className="space-y-10">
            <FlowHeading label="Практикум" title="Инструменты">Графики, правописание, расчёты и сервисы для учёбы.</FlowHeading>
            <section aria-labelledby="builtin-tools" className="space-y-4">
                <h2 id="builtin-tools" className="font-mono text-xs font-semibold uppercase tracking-widest text-muted-foreground">01 / Встроенные инструменты</h2>
                <div className="grid gap-3 sm:grid-cols-2">
                    {builtin.map(item => (
                        <Link className="flex items-start justify-between gap-4 rounded-xl border border-border bg-card p-5 hover:border-primary" key={item.href} href={item.href}>
                            <span><span className="block text-lg font-semibold">{item.label}</span><span className="mt-1 block text-sm text-muted-foreground">{item.desc}</span></span>
                            <ArrowRight className="shrink-0 text-primary" size={22} />
                        </Link>
                    ))}
                </div>
            </section>
            <section aria-labelledby="desk-tools" className="space-y-4">
                <h2 id="desk-tools" className="font-mono text-xs font-semibold uppercase tracking-widest text-muted-foreground">02 / Рабочий стол</h2>
                <div className="grid gap-3 md:grid-cols-[2fr_1fr]">
                    <div className="rounded-xl border border-border bg-card p-5 sm:p-6">
                        <h3 className="flex items-center gap-2 text-xl font-semibold"><Calculator size={20} className="text-primary" /> Средний балл</h3>
                        <form className="mt-5 flex flex-wrap items-end gap-2" onSubmit={(e) => { e.preventDefault(); setGrades(prev => [...prev, Number(newGrade)]); }}>
                            <label className="grid gap-1 text-sm font-medium">Оценка<select className="h-11 w-24 rounded-lg border border-border bg-background px-3" value={newGrade} onChange={e => setNewGrade(e.target.value)}>{[5, 4, 3, 2].map(g => <option key={g}>{g}</option>)}</select></label>
                            <button className="inline-flex h-11 items-center gap-2 rounded-lg bg-primary px-4 font-medium text-primary-foreground"><Plus size={16} /> Добавить</button>
                        </form>
                        {!!grades.length && <div className="mt-4 flex flex-wrap gap-2">{grades.map((grade, index) => <button type="button" aria-label={`Удалить оценку ${grade} (номер ${index + 1})`} key={index} onClick={() => setGrades(prev => prev.filter((_, i) => i !== index))} className="inline-flex min-h-11 items-center gap-3 rounded-lg border border-border px-3 hover:border-primary">{grade}<X size={14} /></button>)}</div>}
                        <div className="mt-5 flex items-center justify-between gap-4 border-t border-border pt-4"><span className="text-sm text-muted-foreground">{grades.length ? 'Средний балл' : 'Добавь первую оценку'}</span><output aria-label="Средний балл" className="text-3xl font-semibold tabular-nums text-primary">{average}</output></div>
                    </div>
                    <div className="rounded-xl border border-border bg-secondary p-5 sm:p-6">
                        <h3 className="flex items-center gap-2 text-xl font-semibold"><Clock3 size={20} className="text-primary" /> Сессия</h3>
                        <p className="mt-4 text-sm leading-relaxed text-muted-foreground">В БСС пока нет подтверждённой даты начала сессии. Проверь расписание своей группы.</p>
                    </div>
                </div>
            </section>
            <section aria-labelledby="tool-list" className="space-y-4">
                <div className="flex flex-wrap items-center justify-between gap-4">
                    <h2 id="tool-list" className="font-mono text-xs font-semibold uppercase tracking-widest text-muted-foreground">03 / Каталог сервисов</h2>
                    <Link href="/submit?type=tool" className="inline-flex min-h-11 items-center gap-2 text-sm font-semibold text-primary hover:underline"><Plus size={16} /> Предложить сервис</Link>
                </div>
                {load === 'pending' && <p role="status" className="rounded-xl border border-border p-5 text-muted-foreground">Загружаем каталог…</p>}
                {load === 'error' && <div role="alert" className="rounded-xl border border-border p-5">Не удалось загрузить каталог. <button onClick={fetchTools} className="font-semibold text-primary underline">Повторить</button></div>}
                {load === 'done' && !byCategory.size && <p className="rounded-xl border border-border p-5 text-muted-foreground">Других инструментов пока нет.</p>}
                {[...byCategory].map(([category, items]) => (
                    <div key={category} className="rounded-xl border border-border bg-card">
                        <h3 className="border-b border-border px-5 py-3 text-sm font-semibold">{category}</h3>
                        <ul className="divide-y divide-border">{items.map(tool => {
                            const link = resolveStoredLink(tool.url);
                            const contents = <><span className="min-w-0 break-words"><span className="block font-semibold">{tool.name}</span><span className="mt-1 block text-sm text-muted-foreground">{tool.desc}</span></span>{(link.kind === 'internal' || link.kind === 'summary') ? <ChevronRight className="shrink-0 text-primary" size={18} /> : link.kind === 'external' ? <ArrowUpRight className="shrink-0 text-primary" size={18} /> : <small className="shrink-0 text-muted-foreground">Нет ссылки</small>}</>;
                            const style = 'flex items-center justify-between gap-4 px-5 py-4';
                            return <li key={tool.id ?? tool.name}>{(link.kind === 'internal' || link.kind === 'summary') ? <Link className={style + ' hover:bg-secondary'} href={link.href}>{contents}</Link> : link.kind === 'external' ? <a className={style + ' hover:bg-secondary'} href={link.href} target="_blank" rel="noopener noreferrer">{contents}<span className="sr-only"> (откроется в новой вкладке)</span></a> : <div className={style}>{contents}</div>}</li>;
                        })}</ul>
                    </div>
                ))}
            </section>
        </div>
    );
}
