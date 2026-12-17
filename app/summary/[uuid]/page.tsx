'use client';

import Link from 'next/link';
import { useState, useEffect } from 'react';
import { useParams } from 'next/navigation';
import { Globe } from 'lucide-react';
import { ReaderArticle, ReaderFrame, ReaderLoading, ReaderText } from '@/components/Reader';
import PublishSummaryModal from '@/components/PublishSummaryModal';

type Summary = {
    name?: string;
    message?: { time?: string | number; blocks?: unknown[] };
    tasks?: { id: string | number; description: string }[];
};

export default function SummaryPage() {
    const { uuid } = useParams<{ uuid: string }>();
    const [summary, setSummary] = useState<Summary | null>(null);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState<string | null>(null);
    const [modalUuid, setModalUuid] = useState('');
    const [publishedHere, setPublishedHere] = useState('');
    const [publication, setPublication] = useState<{ uuid: string; state: 'pending' | 'published' | 'not' | 'error' }>({ uuid: '', state: 'pending' });
    const [statusAttempt, setStatusAttempt] = useState(0);
    const [summaryAttempt, setSummaryAttempt] = useState(0);
    const [loadedUuid, setLoadedUuid] = useState('');
    const publicationState = publishedHere === uuid ? 'published' : publication.uuid === uuid ? publication.state : 'pending';

    useEffect(() => {
        if (!uuid || publishedHere === uuid) return;
        const controller = new AbortController();
        const { signal } = controller;
        setPublication({ uuid, state: 'pending' });
        async function checkPublication() {
            try {
                const response = await fetch(`/api/summaries/publication?uuid=${encodeURIComponent(uuid)}`, { signal, cache: 'no-store' });
                if (!response.ok) throw new Error();
                const data = await response.json();
                if (typeof data?.published !== 'boolean') throw new Error();
                if (!signal.aborted) setPublication({ uuid, state: data.published ? 'published' : 'not' });
            } catch {
                if (!signal.aborted) setPublication({ uuid, state: 'error' });
            }
        }
        void checkPublication();
        return () => controller.abort();
    }, [uuid, publishedHere, statusAttempt]);

    useEffect(() => {
        if (!uuid) return;
        const controller = new AbortController();
        const { signal } = controller;
        setLoading(true);
        setError(null);
        async function fetchSummary() {
            try {
                const res = await fetch(`/api/summaries/${encodeURIComponent(uuid)}`, { signal });
                if (!res.ok) {
                    if (!signal.aborted) setError('Не удалось загрузить конспект. Возможно, ссылка неверна или срок её действия истек.');
                    return;
                }
                const data = await res.json();
                if (!signal.aborted) setSummary(data);
            } catch {
                if (!signal.aborted) setError('Ошибка при подключении к серверу. Проверьте интернет-соединение.');
            } finally {
                if (!signal.aborted) { setLoadedUuid(uuid); setLoading(false); }
            }
        }
        void fetchSummary();
        return () => controller.abort();
    }, [uuid, summaryAttempt]);

    const busy = loading || loadedUuid !== uuid;
    const title = summary?.name || 'Конспект из Ирмис';

    const publicationDetails = (
        <div className="flex flex-wrap items-center gap-x-4 gap-y-2 lg:block">
            <p role="status" className="text-muted-foreground">
                {publicationState === 'pending' ? 'Проверяем статус публикации…'
                    : publicationState === 'published' ? 'Опубликован в каталоге'
                    : publicationState === 'not' ? 'Не опубликован в каталоге'
                    : 'Не удалось проверить статус публикации.'}
            </p>
            {publicationState === 'error' && (
                <button
                    type="button"
                    className="min-h-11 font-semibold text-primary underline underline-offset-4"
                    onClick={() => setStatusAttempt(value => value + 1)}
                >
                    Проверить ещё раз
                </button>
            )}
            {publicationState === 'not' && !busy && summary && !error && (
                <button
                    type="button"
                    onClick={() => setModalUuid(uuid)}
                    aria-label="Опубликовать конспект на сайте"
                    className="inline-flex min-h-11 items-center gap-2 rounded-lg bg-primary px-4 font-semibold text-primary-foreground hover:brightness-95 lg:mt-4"
                >
                    <Globe size={17} aria-hidden /> Опубликовать
                </button>
            )}
            {publishedHere === uuid && (
                <p role="status" className="font-semibold text-primary lg:mt-3">Конспект теперь доступен всем на главной странице!</p>
            )}
        </div>
    );

    return (
        <ReaderFrame key={uuid} backLabel="Назад" canShare>
            {busy ? (
                <ReaderLoading>Загружаем конспект…</ReaderLoading>
            ) : error || !summary ? (
                <section className="max-w-xl border-t border-border pt-7">
                    <h1 className="font-serif text-3xl font-bold tracking-tight sm:text-4xl">Не удалось открыть конспект</h1>
                    <p role="alert" className="mt-3 leading-relaxed text-muted-foreground">{error || 'Проверь ссылку и попробуй ещё раз.'}</p>
                    <div className="mt-6 flex flex-wrap gap-2 text-sm font-semibold">
                        <button type="button" onClick={() => setSummaryAttempt(value => value + 1)} className="min-h-11 rounded-lg bg-primary px-4 text-primary-foreground hover:brightness-95">
                            Повторить загрузку
                        </button>
                        <Link href="/summaries" className="inline-flex min-h-11 items-center rounded-lg border border-input px-4 hover:border-primary hover:text-primary">
                            Другая ссылка
                        </Link>
                    </div>
                    <div className="mt-7 border-t border-border pt-4 text-sm">{publicationDetails}</div>
                </section>
            ) : (
                <ReaderArticle
                    title={title}
                    category="Ирмис / Автоматический конспект"
                    date={summary.message?.time}
                    details={publicationDetails}
                >
                    {Array.isArray(summary.tasks) && summary.tasks.length > 0 && (
                        <section className="mb-7 border-b border-border pb-6">
                            <h2 className="mb-3 text-lg font-semibold">Задачи конспекта</h2>
                            <ol className="list-decimal space-y-2 pl-6 leading-relaxed marker:font-mono marker:text-sm marker:text-primary">
                                {summary.tasks.map(task => <li className="pl-1" key={task.id}>{task.description}</li>)}
                            </ol>
                        </section>
                    )}
                    <ReaderText data={summary.message} />
                </ReaderArticle>
            )}

            <PublishSummaryModal
                key={uuid}
                isOpen={modalUuid === uuid && loadedUuid === uuid}
                onClose={() => setModalUuid('')}
                onSuccess={() => setPublishedHere(uuid)}
                summaryData={{ uuid, title: summary?.name || 'AI Конспект' }}
            />
        </ReaderFrame>
    );
}
