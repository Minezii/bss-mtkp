'use client';

import Link from 'next/link';
import { useState, useEffect, useLayoutEffect, useRef, useSyncExternalStore, type CSSProperties } from 'react';
import { Search, ArrowUpRight, ArrowRight, BookOpen, Pause, Play, Plus, Send, ChevronDown, RotateCw, SlidersHorizontal } from 'lucide-react';
import styles from './home.module.css';
import { resolveStoredLink } from '@/lib/materialLink';

type Entry = { id: number; uuid?: string; title: string; subject?: string | null; category?: string; fileUrl?: string | null; course: number | null; createdAt: string };
type Feed = { entries: Entry[]; error: boolean };
const normalize = (text?: string | null) => text?.trim().toLocaleLowerCase('ru') ?? '';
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

function AtlasDiagram({ subjectCount }: { subjectCount: number | null }) {
  const diagram = useRef<SVGSVGElement>(null);
  const [playing, setPlaying] = useState(true);

  useEffect(() => {
    const node = diagram.current;
    if (!node || !playing) return;
    let inView = typeof IntersectionObserver === 'undefined';
    const sync = () => node.toggleAttribute('data-orbit-running', inView && !document.hidden);
    const observer = typeof IntersectionObserver === 'undefined' ? null : new IntersectionObserver(([entry]) => {
      inView = entry.isIntersecting && entry.intersectionRatio >= .12;
      sync();
    }, { threshold: .12 });
    observer?.observe(node);
    document.addEventListener('visibilitychange', sync);
    sync();
    return () => {
      observer?.disconnect();
      document.removeEventListener('visibilitychange', sync);
      node.removeAttribute('data-orbit-running');
    };
  }, [playing]);

  return (
    <>
    <svg ref={diagram} aria-hidden className={styles.diagram} viewBox="0 0 500 248" fill="none" stroke="currentColor">
      <path d="M22 124H495M245 0V248M43 213 447 35M196 0 294 248" strokeDasharray="3 5" opacity=".55" />
      <path d="M59 37h12m-6-6v12M29 118v12m433-12v12" />
      <circle cx="245" cy="124" r="141" opacity=".32" />
      <g transform="translate(245 124) rotate(-23)">
        <g className={styles.orbitMarks}>
          <circle r="111" strokeDasharray=".75 3.125" strokeWidth="5" opacity=".7" />
          {Array.from({ length: 24 }, (_, i) => <path key={i} d="M0-108V-118" transform={`rotate(${i * 15})`} />)}
        </g>
      </g>
      <ellipse cx="245" cy="124" rx="217" ry="55" transform="rotate(-23 245 124)" stroke="#d7e5ff" />
      <g transform="translate(245 124) rotate(-23)">
        <circle r="91" fill="#102345" stroke="#d7e5ff" />
        <g opacity=".8">
          <ellipse rx="39" ry="91" />
          <ellipse rx="73" ry="91" />
          <ellipse rx="91" ry="24" />
          <ellipse cy="-44" rx="78" ry="19" />
          <ellipse cy="44" rx="78" ry="19" />
          <path d="M0-91V91M-91 0H91" />
        </g>
        <path d="M-217 0a217 55 0 0 0 434 0" stroke="#d7e5ff" strokeWidth="1.5" />
        <g className={styles.orbitPoint} data-orbit-point>
          <circle r="12" fill="none" stroke="#ffc55d" opacity=".45" />
          <circle r="7" stroke="#102345" strokeWidth="2" fill="#ffc55d" />
        </g>
      </g>
      <path d="M172 2a73 174 32 0 0 92 244" strokeDasharray="3 5" opacity=".7" />
      {subjectCount !== null && (
        <g className={styles.annotation}>
          <path d="M395 105v36l28 28h55" stroke="#ffc55d" />
          <text x="478" y="188" textAnchor="end" fill="#ffda91" stroke="none">Предметов: {subjectCount}</text>
        </g>
      )}
    </svg>
    <button className={styles.orbitControl} type="button" onClick={() => setPlaying(value => !value)}
      aria-label={playing ? 'Пауза анимации орбиты' : 'Запустить анимацию орбиты'}
      title={playing ? 'Пауза' : 'Запустить'}>
      {playing ? <Pause size={16} aria-hidden /> : <Play size={16} aria-hidden />}
    </button>
    </>
  );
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

function Shortcuts() {
  return (
    <nav aria-label="Ссылки библиотеки" className={styles.links}>
      <Link href="/summaries">
        <BookOpen size={16} aria-hidden /> Открыть ссылку Ирмис <ArrowRight size={15} aria-hidden />
      </Link>
      <a href="https://t.me/BssMtkp" target="_blank" rel="noopener noreferrer">
        <Send size={16} aria-hidden /> Telegram проекта <ArrowUpRight size={15} aria-hidden />
      </a>
    </nav>
  );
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
  const resultPanel = useRef<HTMLDivElement>(null);
  const committedFilters = JSON.stringify([course, subject, type]);
  const previousFilters = useRef(committedFilters);

  useLayoutEffect(() => {
    if (previousFilters.current === committedFilters) return;
    previousFilters.current = committedFilters;
    const panel = resultPanel.current;
    const reduced = window.matchMedia('(prefers-reduced-motion: reduce)');
    if (!panel?.animate || reduced.matches) return;
    const motion = panel.animate([{ opacity: .76 }, { opacity: 1 }],
      { duration: 280, easing: 'cubic-bezier(.2,.72,.28,1)' });
    const stop = () => { if (reduced.matches) motion.cancel(); };
    reduced.addEventListener?.('change', stop);
    return () => {
      reduced.removeEventListener?.('change', stop);
      motion.cancel();
    };
  }, [committedFilters]);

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
  const matching = items
    .filter(({ entry, typeKey }) =>
      (course === 'all' || Number(entry.course) === course)
      && (!type || typeKey === type)
      && [entry.title, entry.subject].some(text => normalize(text).includes(needle)),
    );
  const subjectCounts = new Map<string, number>();
  for (const { entry } of matching) {
    const key = normalize(entry.subject);
    if (key) subjectCounts.set(key, (subjectCounts.get(key) ?? 0) + 1);
  }
  const shortcuts = subjectOptions
    .map(([key, label]) => ({ key, label, count: subjectCounts.get(key) ?? 0 }))
    .filter(({ count }) => count > 0)
    .sort((a, b) => b.count - a.count)
    .slice(0, 3);
  const results = matching
    .filter(({ entry }) => !subject || normalize(entry.subject) === subject)
    .sort((a,b) => Date.parse(b.entry.createdAt) - Date.parse(a.entry.createdAt));
  const hasFilters = Boolean(query || course !== 'all' || (courseParam && courseParam !== 'all') || subject || type);

  const unavailable = materials.error && summaries.error;
  const partial = !unavailable && (materials.error || summaries.error);
  const subjectCount = waiting || unavailable || partial ? null : subjectOptions.length;

  return (
    <>
      <header className={styles.atlas}>
        <AtlasDiagram subjectCount={subjectCount} />
        {subjectCount !== null && <span className="sr-only">Предметов в каталоге: {subjectCount}</span>}
        <h1 className="font-serif">Учебные материалы</h1>
        <p>Конспекты, лекции и файлы для студентов МТКП</p>
        <label className={styles.search}>
          <Search size={22} aria-hidden />
          <span className="sr-only">Поиск по названию или предмету</span>
          <input
            id="catalog-search"
            type="search"
            placeholder="Название или предмет"
            value={query}
            onChange={event => updateCatalogUrl({ q: event.target.value }, 'replace')}
          />
        </label>
        <div className={styles.subjects} role="group" aria-label="Быстрый выбор предмета">
          {!waiting && shortcuts.map(({ key, label, count }) => (
            <button type="button" key={key} title={label} aria-pressed={subject === key}
              onClick={() => updateCatalogUrl({ subject: subject === key ? '' : key })}>
              <span>{label}</span>
              <sup>{count}</sup>
            </button>
          ))}
        </div>
      </header>

      <div className={styles.index}>
        <aside className={styles.sidebar}>
          <fieldset>
            <legend className="sr-only">Фильтры каталога</legend>
            <div className={styles.filterHeading} aria-hidden>
              <SlidersHorizontal size={16} /> Фильтры
            </div>
            <div className={styles.filters}>
              <fieldset className={styles.courses}>
                <legend>Курс</legend>
                <div style={{ '--course-step': courses.indexOf(course) } as CSSProperties}>
                  {courses.map(value => (
                    <label key={value}>
                      <input type="radio" name="catalog-course" value={value} checked={value === course}
                        aria-label={value === 'all' ? 'Все курсы' : `${value}-й курс`}
                        onChange={() => updateCatalogUrl({ course: value === 'all' ? '' : String(value) })} />
                      <span>{value === 'all' ? 'Все' : value}</span>
                    </label>
                  ))}
                </div>
              </fieldset>
              <label className={styles.courseSelect}>Курс
                <select aria-label="Курс" value={course} onChange={event => updateCatalogUrl({ course: event.target.value === 'all' ? '' : event.target.value })}>
                  {courses.map(value => <option key={value} value={value}>{value === 'all' ? 'Все' : `${value}-й`}</option>)}
                </select>
                <ChevronDown size={16} aria-hidden />
              </label>
              <label>Предмет
                <select aria-label="Предмет" value={subject} onChange={event => updateCatalogUrl({ subject: event.target.value })}>
                  <option value="">Все</option>
                  {subject && !subjectOptions.some(([key]) => key === subject) && <option value={subject}>{subject}</option>}
                  {subjectOptions.map(([key, label]) => <option key={key} value={key}>{label}</option>)}
                </select>
                <ChevronDown size={16} aria-hidden />
              </label>
              <label>Тип
                <select aria-label="Тип или источник" value={type} onChange={event => updateCatalogUrl({ type: event.target.value })}>
                  <option value="">Все</option>
                  {type && !typeOptions.some(([key]) => key === type) && <option value={type}>{type === 'irmis' ? 'Конспект из Ирмис' : 'Выбранный тип'}</option>}
                  {typeOptions.map(([key, label]) => <option key={key} value={key}>{label}</option>)}
                </select>
                <ChevronDown size={16} aria-hidden />
              </label>
            </div>
            <button className={`${styles.action} ${styles.reset}`} type="button" aria-disabled={!hasFilters}
              onClick={() => { if (hasFilters) updateCatalogUrl({ q: '', course: '', subject: '', type: '' }); }}>
              Сбросить фильтры
            </button>
          </fieldset>
          <div className="hidden md:block"><Shortcuts /></div>
        </aside>

        <section aria-labelledby="catalog-heading" className="min-w-0">
          <div className={styles.resultHeading}>
            <h2 id="catalog-heading" className="font-serif">Каталог</h2>
            <span aria-live="polite" aria-atomic="true" className="font-mono text-sm text-muted-foreground">
              {waiting ? <span className="sr-only">Загрузка каталога…</span> : !unavailable && (
                <><span className="sr-only">Результаты · </span>{results.length}</>
              )}
            </span>
            <Link href="/submit" className={styles.contribute}>
              <Plus size={18} aria-hidden /> <span>Предложить конспект</span>
            </Link>
          </div>
          {!waiting && (partial || unavailable) && (
            <div className={styles.notice} role="status">
              <p>{unavailable ? 'Каталог не загрузился.' : materials.error ? 'Загрузились только конспекты Ирмис.' : 'Конспекты Ирмис не загрузились.'}</p>
              <button type="button" className={styles.action} onClick={() => {setWaiting(2); setAttempt(n => n + 1);}}>
                <RotateCw size={15} aria-hidden /> Повторить
              </button>
            </div>
          )}
          {waiting > 0 && !results.length && (
            <p aria-hidden className="py-6 text-muted-foreground">Загрузка каталога…</p>
          )}
          <div ref={resultPanel} data-catalog-results>
          {results.length > 0 && (
            <ul>
              {results.map(({entry, kind, typeLabel, typeKey}, index) => {
                const link = resolveStoredLink(entry.fileUrl);
                const external = kind === 'material' && link.kind === 'external';
                const href = kind === 'summary' ? `/summary/${entry.uuid}` : link.kind === 'attachment' || link.kind === 'none' ? `/material/${entry.id}` : link.href;
                const date = new Date(entry.createdAt);
                return (
                  <li key={`${kind}-${entry.id}`}>
                    <Link
                      href={href}
                      target={external ? '_blank' : undefined}
                      rel={external ? 'noopener noreferrer' : undefined}
                      aria-label={external ? entry.title + ' (откроется в новой вкладке)' : undefined}
                      className={styles.record}
                    >
                      <CatalogCover category={typeKey} number={index + 1} />
                      <span className={styles.description}>
                        <strong>{entry.title}</strong>
                        <span className={styles.meta}>{[typeLabel, entry.subject?.trim(), entry.course && `${entry.course}-й курс`].filter(Boolean).join(' · ')}</span>
                      </span>
                      {!Number.isNaN(date.valueOf()) && <time dateTime={date.toISOString()}>{formatDate.format(date)}</time>}
                      {external ? <ArrowUpRight size={19} aria-hidden /> : <ArrowRight size={19} aria-hidden />}
                    </Link>
                  </li>
                );
              })}
            </ul>
          )}
          {!waiting && !results.length && !unavailable && (
            <div className="border-b border-border py-6">
              <p className="font-semibold">{hasFilters ? (partial ? 'В загруженной части ничего не найдено' : 'Ничего не найдено') : (partial ? 'В загруженной части нет материалов' : 'В каталоге пока нет материалов')}</p>
              {hasFilters && <p className="mt-1 text-sm text-muted-foreground">Измени запрос или сбрось фильтры.</p>}
            </div>
          )}
          </div>
        </section>

        <div className="md:hidden"><Shortcuts /></div>
      </div>
    </>
  );
}
