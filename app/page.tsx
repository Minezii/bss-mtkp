'use client';

import Link from 'next/link';
import { useState, useEffect, useSyncExternalStore } from 'react';
import { Search, FileText, ArrowUpRight, ArrowRight, BookOpen, Plus, Send } from 'lucide-react';
import { resolveStoredLink } from '@/lib/materialLink';

type Entry = { id: string; uuid?: string; title: string; subject?: string; category?: string; fileUrl?: string; course: number; createdAt: string };
type Feed = { entries: Entry[]; error: boolean };
const filterControl = 'min-h-11 w-full rounded-lg border border-[#7f8e83] bg-card px-2 text-sm sm:px-3 dark:border-[#7d9989] focus-visible:outline-2 focus-visible:outline-primary';
const normalize = (text?: string) => text?.trim().toLocaleLowerCase('ru') ?? '';
const courses = ['all', 1, 2, 3, 4] as const;
const formatDate = new Intl.DateTimeFormat('ru', {day:'numeric', month:'short', year:'numeric'});

const urlEvent = 'bss:catalog-url-change';
const filterKeys = ['q', 'course', 'subject', 'type'] as const;
type FilterKey = (typeof filterKeys)[number];

function subscribeToCatalogUrl(notify: () => void) {
  window.addEventListener(urlEvent, notify);
  window.addEventListener('popstate', notify);
  window.addEventListener('pageshow', notify);
  return () => {
    window.removeEventListener(urlEvent, notify);
    window.removeEventListener('popstate', notify);
    window.removeEventListener('pageshow', notify);
  };
}

const getCatalogUrl = () => window.location.search;
const getServerCatalogUrl = () => '';

function updateCatalogUrl(updates: Partial<Record<FilterKey, string>>, mode: 'push' | 'replace' = 'push') {
  const url = new URL(window.location.href);
  for (const key of filterKeys) {
    const value = updates[key];
    if (value === undefined) continue;
    if (value) url.searchParams.set(key, value);
    else url.searchParams.delete(key);
  }
  if (url.href === window.location.href) return;
  const path = url.pathname + url.search + url.hash;
  if (mode === 'replace') window.history.replaceState(null, '', path);
  else window.history.pushState(null, '', path);
  window.dispatchEvent(new Event(urlEvent));
}

async function fetchFeed(url: string, signal: AbortSignal): Promise<Feed> {
  try {
    const response = await fetch(url, { signal });
    if (!response.ok) throw new Error('Feed unavailable');
    const entries = await response.json();
    if (!Array.isArray(entries)) throw new Error('Invalid feed');
    return { entries, error: false };
  } catch {
    return { entries: [], error: true };
  }
}

export default function Home() {
  const [materials, setMaterials] = useState<Feed>({entries: [], error: false});
  const [summaries, setSummaries] = useState<Feed>({entries: [], error: false});
  const search = useSyncExternalStore(subscribeToCatalogUrl, getCatalogUrl, getServerCatalogUrl);
  const filters = new URLSearchParams(search);
  const courseParam = filters.get('course');
  const course = courses.find(value => String(value) === courseParam) ?? 'all';
  const query = filters.get('q') ?? '';
  const subject = filters.get('subject') ?? '';
  const type = filters.get('type') ?? '';
  const [attempt, setAttempt] = useState(0);
  const [waiting, setWaiting] = useState(2);

  useEffect(() => {
    const abort = new AbortController();
    fetchFeed('/api/materials?view=catalog&course=all', abort.signal).then(feed => {
      if (!abort.signal.aborted) { setMaterials(feed); setWaiting(n => n - 1); }
    });
    fetchFeed('/api/summaries/sync', abort.signal).then(feed => {
      if (!abort.signal.aborted) { setSummaries(feed); setWaiting(n => n - 1); }
    });
    return () => abort.abort();
  }, [attempt]);

  const needle = normalize(query);
  const items = [
    ...materials.entries.map(entry => ({ entry, kind: 'material' as const, typeKey: entry.category?.trim() ? `material:${normalize(entry.category)}` : 'material', typeLabel: entry.category?.trim() || 'Материал из библиотеки' })),
    ...summaries.entries.map(entry => ({ entry, kind: 'summary' as const, typeKey: 'irmis', typeLabel: 'Конспект из Ирмис' })),
  ];
  const subjectOptions = [...new Map(items.flatMap(({ entry }) => normalize(entry.subject) ? [[normalize(entry.subject), entry.subject!.trim()] as const] : [])).entries()]
    .sort((a, b) => a[1].localeCompare(b[1], 'ru'));
  const typeOptions = [...new Map(items.map(item => [item.typeKey, item.typeLabel])).entries()]
    .sort((a, b) => a[1].localeCompare(b[1], 'ru'));
  const results = items
    .filter(({ entry, typeKey }) =>
      (course === 'all' || Number(entry.course) === course)
      && (!subject || normalize(entry.subject) === subject)
      && (!type || typeKey === type)
      && [entry.title, entry.subject].some(text => normalize(text).includes(needle)),
    )
    .sort((a,b) => Date.parse(b.entry.createdAt) - Date.parse(a.entry.createdAt));
  const hasFilters = Boolean(query || course !== 'all' || (courseParam && courseParam !== 'all') || subject || type);

  return (
    <div className="space-y-5 md:space-y-6">
      <header className="border-b border-border pt-1 pb-3 sm:pb-4">
        <div>
          <p className="mb-2 text-xs font-bold tracking-widest text-primary uppercase">БСС МТКП / Библиотека</p>
          <h1 className="text-4xl font-semibold leading-[.99] tracking-tight sm:text-5xl">Учебные материалы</h1>
          <p className="mt-2 max-w-2xl text-base leading-relaxed text-muted-foreground">Конспекты, лекции и файлы для студентов МТКП.</p>
        </div>
      </header>

      <section aria-labelledby="catalog-heading" className="grid gap-5 md:grid-cols-[12.5rem_1fr] lg:gap-x-8">
          <div className="relative md:col-start-2">
            <Search size={20} aria-hidden className="pointer-events-none absolute top-3.5 left-4 text-muted-foreground" />
            <label htmlFor="catalog-search" className="sr-only">Поиск по названию или предмету</label>
            <input id="catalog-search" type="search" placeholder="Название или предмет" value={query} onChange={event => updateCatalogUrl({ q: event.target.value }, 'replace')} className="min-h-12 w-full rounded-xl border border-[#7f8e83] bg-card pl-12 dark:border-[#7d9989] pr-4 focus-visible:outline-2 focus-visible:outline-primary" />
          </div>

        <div className="md:col-start-1 md:row-start-1 md:row-span-2 md:sticky md:top-24 md:self-start">
          <h2 id="catalog-heading" className="mb-2 text-xs font-bold uppercase tracking-widest text-muted-foreground">Фильтры каталога</h2>
          <div className="catalog-filters grid grid-cols-3 gap-1.5 sm:gap-3 md:grid-cols-1">
            <label className="grid min-w-0 gap-1 text-xs font-semibold sm:text-sm">Курс
              <select aria-label="Курс" className={filterControl} value={course} onChange={event => updateCatalogUrl({ course: event.target.value === 'all' ? '' : event.target.value })}>
                {courses.map(value => <option key={value} value={value}>{value === 'all' ? 'Все' : `${value}-й курс`}</option>)}
              </select>
            </label>
            <label className="grid min-w-0 gap-1 text-xs font-semibold sm:text-sm">Предмет
              <select aria-label="Предмет" className={filterControl} value={subject} onChange={event => updateCatalogUrl({ subject: event.target.value })}>
                <option value="">Все</option>
                {subject && !subjectOptions.some(([key]) => key === subject) && <option value={subject}>{subject}</option>}
                {subjectOptions.map(([key, label]) => <option key={key} value={key}>{label}</option>)}
              </select>
            </label>
            <label className="grid min-w-0 gap-1 text-xs font-semibold sm:text-sm">Тип <span className="sr-only">или источник</span>
              <select aria-label="Тип или источник" className={filterControl} value={type} onChange={event => updateCatalogUrl({ type: event.target.value })}>
                <option value="">Все</option>
                {type && !typeOptions.some(([key]) => key === type) && <option value={type}>Выбранный тип</option>}
                {typeOptions.map(([key, label]) => <option key={key} value={key}>{label}</option>)}
              </select>
            </label>
          </div>
          <a href="https://t.me/BssMtkp" target="_blank" rel="noopener noreferrer" className="mt-3 hidden min-h-11 md:inline-flex items-center gap-2 text-sm text-muted-foreground hover:text-primary">
            <Send size={14} aria-hidden /> Telegram проекта <ArrowUpRight size={13} aria-hidden />
          </a>
          {hasFilters && <button className="mt-2 min-h-10 text-left text-sm font-bold text-primary underline" type="button" onClick={() => updateCatalogUrl({ q: '', course: '', subject: '', type: '' })}>Сбросить фильтры</button>}
        </div>
        <div className="min-w-0 space-y-4 md:col-start-2">
          <p aria-live="polite" className="text-xs font-bold uppercase tracking-widest text-muted-foreground">{waiting ? 'Загрузка каталога…' : `Результаты · ${results.length}`}</p>
          {!waiting && (materials.error || summaries.error) && (
            <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-border bg-card px-4 py-3 text-sm" role="status">
              <p>{materials.error && summaries.error ? 'Каталог не загрузился.' : 'Часть каталога не загрузилась.'}</p>
              <button type="button" className="min-h-10 font-bold text-primary underline" onClick={() => {setWaiting(2); setAttempt(n => n + 1);}}>Повторить</button>
            </div>
          )}
          {waiting > 0 && !results.length && <div aria-hidden className="divide-y divide-border rounded-xl border border-border bg-card">{[0, 1, 2].map(n => <div key={n} className="px-5 py-5"><div className="h-3 w-24 rounded bg-muted" /><div className="mt-2 h-4 w-2/3 rounded bg-muted" /></div>)}</div>}
          {results.length > 0 && (
            <ul className="divide-y divide-border overflow-hidden rounded-xl border border-border bg-card">
              {results.map(({entry, kind, typeLabel}) => {
                const link = resolveStoredLink(entry.fileUrl);
                const external = kind === 'material' && link.kind === 'external';
                const href = kind === 'summary' ? `/summary/${entry.uuid}` : link.kind === 'attachment' || link.kind === 'none' ? `/material/${entry.id}` : link.href;
                const date = new Date(entry.createdAt);
                const label = external ? ' (откроется в новой вкладке)' : '';
                const Icon = kind === 'summary' ? BookOpen : FileText;
                return (
                  <li key={`${kind}-${entry.id}`}>
                    <Link href={href} target={external ? '_blank' : undefined} rel={external ? 'noopener noreferrer' : undefined} aria-label={external ? entry.title + label : undefined} className="group grid grid-cols-[1fr_auto] min-[376px]:grid-cols-[2.4rem_1fr_auto] items-center gap-3 px-3 py-4 hover:bg-secondary/60 focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-primary sm:gap-4 sm:px-5">
                      <span className="hidden size-9 place-items-center min-[376px]:grid rounded-lg border border-border bg-background text-primary"><Icon size={17} aria-hidden /></span>
                      <span className="min-w-0">
                        <span className="block break-words text-xs text-muted-foreground">{typeLabel}{entry.subject?.trim() ? ` · ${entry.subject.trim()}` : ''}{entry.course ? ` · ${entry.course}-й курс` : ''}</span>
                        <span className="mt-1 block break-words font-bold group-hover:text-primary">{entry.title}</span>
                      </span>
                      <span className="flex items-center gap-3 text-muted-foreground">
                        {!Number.isNaN(date.valueOf()) && <time dateTime={date.toISOString()} className="hidden text-xs lg:inline">{formatDate.format(date)}</time>}
                        {external ? <ArrowUpRight size={17} aria-hidden /> : <ArrowRight size={17} aria-hidden />}
                      </span>
                    </Link>
                  </li>
                );
              })}
            </ul>
          )}
          {!waiting && !results.length && !(materials.error && summaries.error) && (
            <div className="rounded-xl border border-dashed border-border px-5 py-10">
              <p className="font-bold">{hasFilters ? (materials.error || summaries.error ? 'В загруженной части ничего не найдено' : 'Ничего не найдено') : (materials.error || summaries.error ? 'В загруженной части нет материалов' : 'В каталоге пока нет материалов')}</p>
            </div>
          )}
        </div>
      </section>
        <div className="grid gap-2 border-t border-border pt-5 sm:grid-cols-2">
          <Link href="/submit?type=material" className="flex min-h-11 items-center gap-2 rounded-xl border border-border bg-card px-4 py-2.5 text-sm font-bold hover:text-primary"><Plus size={18} aria-hidden /> Предложить материал</Link>
          <Link href="/summaries" className="flex min-h-11 items-center gap-2 rounded-xl border border-border bg-card px-4 py-2.5 text-sm font-bold hover:text-primary"><BookOpen size={18} aria-hidden /> Открыть ссылку Ирмис <ArrowRight size={16} className="ml-auto" aria-hidden /></Link>
        </div>
      <a href="https://t.me/BssMtkp" target="_blank" rel="noopener noreferrer" className="inline-flex min-h-11 items-center gap-2 text-sm text-muted-foreground hover:text-primary md:hidden"><Send size={14} aria-hidden /> Telegram проекта <ArrowUpRight size={13} aria-hidden /></a>
    </div>
  );
}
