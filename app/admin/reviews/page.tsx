'use client';

import Link from 'next/link';
import { ArrowLeft, ChevronLeft, ChevronRight, Eye, EyeOff, RotateCw, Star } from 'lucide-react';
import { useEffect, useState } from 'react';

type Filter = 'visible' | 'hidden' | 'all';
type Review = {
    id: number;
    content: string | null;
    createdAt: string;
    hiddenAt: string | null;
    rating: number;
    teacher: { name: string };
    user: { username: string; displayName: string | null };
};
type ReviewPage = { items: Review[]; nextBefore: number | null };
const filters: { id: Filter; label: string }[] = [
    { id: 'visible', label: 'Видимые' },
    { id: 'hidden', label: 'Скрытые' },
    { id: 'all', label: 'Все' },
];
const dateFormat = new Intl.DateTimeFormat('ru', { dateStyle: 'medium' });
const button = 'inline-flex min-h-11 items-center justify-center gap-2 rounded-lg border border-border bg-card px-3 text-sm font-semibold hover:bg-secondary disabled:opacity-50';

export default function ReviewModeration() {
    const [filter, setFilter] = useState<Filter>('visible');
    const [cursors, setCursors] = useState<(number | null)[]>([null]);
    const [page, setPage] = useState<ReviewPage | null>(null);
    const [version, setVersion] = useState(0);
    const [pending, setPending] = useState<number | null>(null);
    const [error, setError] = useState('');
    const [notice, setNotice] = useState('');
    const before = cursors.at(-1);

    useEffect(() => {
        const controller = new AbortController();
        const params = new URLSearchParams({ status: filter });
        if (before) params.set('before', String(before));
        fetch(`/api/admin/reviews?${params}`, { signal: controller.signal, cache: 'no-store' })
            .then(async (response) => {
                if (!response.ok) throw new Error(response.status === 401 || response.status === 403
                    ? 'Сессия истекла. Войди в админку снова.'
                    : 'Не удалось загрузить отзывы.');
                setPage(await response.json());
            })
            .catch((cause: Error) => { if (!controller.signal.aborted) setError(cause.message); });
        return () => controller.abort();
    }, [before, filter, version]);

    function resetPage() {
        setPage(null);
        setError('');
        setVersion((previous) => previous + 1);
    }

    async function changeVisibility(review: Review) {
        setPending(review.id);
        setError('');
        setNotice('');
        const action = review.hiddenAt ? 'restore' : 'hide';
        try {
            const response = await fetch('/api/admin/reviews', {
                method: 'PATCH',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ id: review.id, action }),
            });
            if (!response.ok) throw new Error(response.status === 401 || response.status === 403
                ? 'Сессия истекла. Войди в админку снова.'
                : 'Не удалось изменить видимость. Попробуй ещё раз.');
            setNotice(action === 'hide' ? 'Отзыв скрыт и больше не влияет на оценки.' : 'Отзыв снова виден и учитывается в оценках.');
            // Keep the moderator on the same results page unless its last item just left the filter.
            if (filter !== 'all' && page?.items.length === 1 && cursors.length > 1) setCursors(cursors.slice(0, -1));
            resetPage();
        } catch (cause) {
            setError(cause instanceof Error ? cause.message : 'Не удалось изменить видимость.');
        } finally {
            setPending(null);
        }
    }

    return (
        <div className="mx-auto max-w-5xl space-y-6">
            <header className="flex flex-wrap items-end justify-between gap-4 border-b border-border pb-6">
                <div>
                    <Link href="/admin" className="mb-4 inline-flex items-center gap-2 text-sm text-muted-foreground hover:text-primary">
                        <ArrowLeft size={16} aria-hidden /> Панель управления
                    </Link>
                    <p className="font-mono text-xs font-semibold tracking-widest text-primary">БСС МТКП / МОДЕРАЦИЯ</p>
                    <h1 className="mt-1 text-3xl font-semibold tracking-tight sm:text-5xl">Отзывы о преподавателях</h1>
                    <p className="mt-3 max-w-xl text-sm text-muted-foreground">Скрытие убирает отзыв из публичного списка и рейтинга. Отзыв можно вернуть в любой момент.</p>
                </div>
                <button type="button" className={button} disabled={pending !== null} onClick={resetPage}>
                    <RotateCw size={16} aria-hidden /> Обновить
                </button>
            </header>

            <div aria-label="Видимость отзывов" role="group" className="flex flex-wrap gap-2">
                {filters.map(({ id, label }) => (
                    <button key={id} type="button" aria-pressed={id === filter} disabled={pending !== null}
                        className={`${button} ${id === filter ? 'border-primary text-primary' : ''}`}
                        onClick={() => { setCursors([null]); setFilter(id); setNotice(''); resetPage(); }}>
                        {label}
                    </button>
                ))}
            </div>

            {notice && <p role="status" className="rounded-lg border border-primary/30 bg-secondary p-3 text-sm text-primary">{notice}</p>}
            {error && <p role="alert" className="rounded-lg border border-destructive/30 bg-card p-3 text-sm text-destructive">{error}</p>}
            {!page && !error && <p role="status" className="text-sm text-muted-foreground">Загружаем отзывы…</p>}
            {page?.items.length === 0 && <p className="rounded-xl border border-border bg-card p-6 text-muted-foreground">В этом списке пока нет отзывов.</p>}

            {page && page.items.length > 0 && (
                <ul className="space-y-3">
                    {page.items.map((review) => (
                        <li key={review.id} className="grid gap-3 rounded-xl border border-border bg-card p-4 sm:grid-cols-[minmax(0,1fr)_auto] sm:p-5">
                            <div className="min-w-0">
                                <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
                                    <h2 className="break-words font-semibold">{review.teacher.name}</h2>
                                    <span className="inline-flex items-center gap-1 text-xs text-muted-foreground"><Star size={14} aria-hidden /> {review.rating}/5</span>
                                    <span className={`rounded-md px-2 py-1 text-xs ${review.hiddenAt ? 'bg-secondary font-semibold text-foreground' : 'text-muted-foreground'}`}>
                                        {review.hiddenAt ? 'Скрыт' : 'Виден'}
                                    </span>
                                </div>
                                <div className="mt-1 flex flex-wrap gap-x-2 text-xs text-muted-foreground">
                                    <Link className="break-all hover:underline" href={`/profile/${encodeURIComponent(review.user.username)}`} >{review.user.displayName || review.user.username}</Link>
                                    <time dateTime={review.createdAt}>{dateFormat.format(new Date(review.createdAt))}</time>
                                </div>
                                <p className="mt-3 whitespace-pre-wrap break-words text-sm leading-relaxed">{review.content?.trim() || 'Оценка без текста'}</p>
                            </div>
                            <button type="button" className={`${button} self-start justify-self-start`}
                                disabled={pending !== null} onClick={() => changeVisibility(review)}>
                                {review.hiddenAt ? <Eye size={16} aria-hidden /> : <EyeOff size={16} aria-hidden />}
                                {pending === review.id ? 'Сохраняем…' : review.hiddenAt ? 'Восстановить' : 'Скрыть'}
                            </button>
                        </li>
                    ))}
                </ul>
            )}

            {page && (cursors.length > 1 || page.nextBefore !== null) && (
                <nav aria-label="Страницы отзывов" className="flex flex-wrap items-center gap-2">
                    <button type="button" className={button} disabled={cursors.length === 1 || pending !== null}
                        onClick={() => { setCursors(cursors.slice(0, -1)); setNotice(''); resetPage(); }}>
                        <ChevronLeft size={16} aria-hidden /> Назад
                    </button>
                    <span className="px-2 text-sm text-muted-foreground">Страница {cursors.length}</span>
                    <button type="button" className={button} disabled={page.nextBefore === null || pending !== null}
                        onClick={() => { setCursors([...cursors, page.nextBefore]); setNotice(''); resetPage(); }}>
                        Дальше <ChevronRight size={16} aria-hidden />
                    </button>
                </nav>
            )}
        </div>
    );
}
