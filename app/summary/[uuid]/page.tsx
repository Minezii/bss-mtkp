'use client';

import { useState, useEffect, useRef } from 'react';
import { useParams, useRouter } from 'next/navigation';
import {
    Share2,
    Globe,
    BookOpen,
    RefreshCcw,
    ArrowRight,
    ListChecks,
    ChevronLeft,
    Clock,
    Zap
} from 'lucide-react';
import SummaryRenderer from '@/components/SummaryRenderer';
import PublishSummaryModal from '@/components/PublishSummaryModal';

export default function SummaryPage() {
    const { uuid } = useParams() as { uuid: string };
    const router = useRouter();

    const [summary, setSummary] = useState<any>(null);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState<string | null>(null);
    const [modalUuid, setModalUuid] = useState('');
    const [publishedHere, setPublishedHere] = useState('');
    const [publication, setPublication] = useState<{ uuid: string; state: 'pending' | 'published' | 'not' | 'error' }>({ uuid: '', state: 'pending' });
    const [statusAttempt, setStatusAttempt] = useState(0);
    const [summaryAttempt, setSummaryAttempt] = useState(0);
    const [loadedUuid, setLoadedUuid] = useState('');
    const [shareStatus, setShareStatus] = useState('');
    const [shareBusy, setShareBusy] = useState(false);
    const shareLock = useRef(false);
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

    const handleShare = async () => {
        if (shareLock.current) return;
        shareLock.current = true;
        setShareBusy(true);
        setShareStatus('');
        const url = new URL(window.location.pathname, window.location.origin).href;
        try {
            if (typeof navigator.share === 'function') {
                try {
                    await navigator.share({ title: 'Конспект МТКП', url });
                    return;
                } catch (error) {
                    if (error instanceof Error && error.name === 'AbortError') return;
                    setShareStatus('Не удалось открыть меню. Ссылку можно скопировать из адресной строки.');
                    return;
                }
            }
            await navigator.clipboard.writeText(url);
            setShareStatus('Ссылка скопирована.');
        } catch {
            setShareStatus('Не удалось скопировать ссылку. Скопируй её из адресной строки.');
        } finally {
            shareLock.current = false;
            setShareBusy(false);
        }
    };

    return (
        <div className="min-h-screen bg-background pb-20">
            {/* Header / Navigation */}
            <header className=" bg-card border-b border-border">
                <div className="max-w-4xl mx-auto px-4 h-16 flex items-center justify-between">
                    <button
                        onClick={() => router.back()}
                        className="p-2 -ml-2 hover:bg-secondary rounded-full transition-colors flex items-center gap-2 font-bold text-sm"
                    >
                        <ChevronLeft size={20} />
                        Назад
                    </button>

                    <div className="flex items-center gap-2">
                        {publicationState === 'not' && !loading && loadedUuid === uuid && summary && (
                            <button
                                onClick={() => setModalUuid(uuid)}
                                disabled={loading || !summary}
                                aria-label="Опубликовать конспект на сайте"
                                className="min-h-11 p-3 rounded-xl border-2 border-primary bg-primary text-primary-foreground transition-all flex items-center gap-2 font-bold text-sm    "
                            >
                                <Globe size={20} aria-hidden="true" />
                                <span className="hidden md:inline">На сайт для всех</span>
                            </button>
                        )}

                        <button
                            onClick={handleShare}
                            disabled={shareBusy}
                            aria-label="Поделиться ссылкой"
                            className="min-h-11 p-3 bg-secondary rounded-xl border-2 border-transparent hover:border-primary/20 transition-all text-secondary-foreground"
                        >
                            <Share2 size={20} aria-hidden="true" />
                        </button>
                    </div>
                </div>
                <p role="status" className={shareStatus ? "mx-auto max-w-4xl px-4 pb-3 text-sm text-muted-foreground" : "sr-only"}>{shareStatus}</p>
                <div className="mx-auto max-w-4xl px-4 pb-3 text-sm text-muted-foreground">
                    <p role="status">{publicationState === 'pending' ? 'Проверяем статус публикации…' : publicationState === 'published' ? 'Опубликован в каталоге' : publicationState === 'not' ? 'Не опубликован в каталоге' : 'Не удалось проверить статус публикации.'}</p>
                    {publicationState === 'error' && <button type="button" className="min-h-11 font-semibold text-primary underline" onClick={() => setStatusAttempt(value => value + 1)}>Проверить ещё раз</button>}
                </div>
                {publishedHere === uuid && (
                    <div className="max-w-4xl mx-auto px-4 mb-8 p-4 bg-green-500/10 border border-green-500/20 rounded-xl text-green-500 animate-in slide-in-from-top-4 duration-500 flex items-center justify-center gap-3 font-bold">
                        <Check size={20} />
                        Конспект теперь доступен всем на главной странице!
                    </div>
                )}
            </header>

            <article className="max-w-3xl mx-auto px-1 pt-6 sm:pt-10">
                {loading || loadedUuid !== uuid ? (
                    <div className="flex flex-col items-center justify-center py-20 animate-pulse text-muted-foreground">
                        <RefreshCcw size={48} className="animate-spin mb-4 text-primary" />
                        <p className="font-bold text-lg">Загружаем конспект…</p>
                        <p className="text-sm">Это может занять пару секунд</p>
                    </div>
                ) : error ? (
                    <div className="flex flex-col items-center justify-center py-20 text-center max-w-md mx-auto">
                        <div className="w-16 h-16 bg-destructive/10 text-destructive rounded-full flex items-center justify-center mb-6">
                            <ArrowRight size={32} className="rotate-180" />
                        </div>
                        <h1 className="text-2xl font-bold mb-2">Не удалось открыть конспект</h1>
                        <p className="text-muted-foreground mb-8">
                            {error}
                        </p>
                        <div className="flex flex-wrap justify-center gap-2">
                            <button onClick={() => setSummaryAttempt(value => value + 1)} className="min-h-11 rounded-lg bg-primary px-4 font-bold text-primary-foreground">Повторить загрузку</button>
                            <button onClick={() => router.push('/summaries')} className="min-h-11 rounded-lg border border-input px-4 font-bold">Другая ссылка</button>
                        </div>
                    </div>
                ) : (
                    <div className="">
                        <h1
                            className="text-3xl md:text-5xl font-semibold break-words mb-4 leading-tight ce-header"
                            style={{ fontFamily: 'Inter, var(--font-inter), sans-serif' }}
                        >
                            {summary?.name}
                        </h1>

                        <div className="flex flex-wrap items-center gap-3 mb-8 text-sm font-bold text-muted-foreground uppercase tracking-wider">
                            <span className="flex items-center gap-1.5 py-1.5 px-3 bg-secondary rounded-full">
                                <BookOpen size={14} />
                                Автоматический конспект
                            </span>
                            {summary.message?.time && !Number.isNaN(new Date(summary.message.time).valueOf()) && (
                                <span className="flex items-center gap-1.5 rounded-full bg-secondary px-3 py-1.5">
                                    <Clock size={14} aria-hidden="true" />
                                    {new Date(summary.message.time).toLocaleDateString('ru-RU')}
                                </span>
                            )}
                        </div>

                        {/* Tasks Section */}
                        {summary.tasks && summary.tasks.length > 0 && (
                            <div className="mb-12 p-8 bg-primary/5 border border-primary/10 rounded-xl space-y-6">
                                <h2 className="text-xl font-bold flex items-center gap-2">
                                    <ListChecks size={24} className="text-primary" />
                                    Задачи конспекта
                                </h2>
                                <div className="space-y-4">
                                    {summary.tasks.map((task: any) => (
                                        <div key={task.id} className="flex items-start gap-3 bg-background/50 p-4 rounded-xl border border-border/50">
                                            <div className="mt-1 flex-shrink-0 w-5 h-5 rounded-full border-2 border-primary/30 flex items-center justify-center">
                                                <div className="w-2 h-2 bg-primary rounded-full" />
                                            </div>
                                            <p className="text-sm md:text-base font-medium leading-relaxed">
                                                {task.description}
                                            </p>
                                        </div>
                                    ))}
                                </div>
                            </div>
                        )}

                        {summary && <SummaryRenderer data={summary.message} />}

                        {/* Footer / Outro */}
                        <div className="mt-20 pt-10 border-t border-border flex flex-col items-center gap-6">
                            <p className="text-muted-foreground text-sm font-bold uppercase tracking-widest">Конец конспекта</p>

                            <div className="flex flex-col items-center gap-2">
                                <div className="px-6 py-2.5 bg-primary/10 rounded-full border border-primary/20 flex items-center gap-3  group  transition-transform cursor-default">
                                    <Zap size={18} className="text-primary fill-primary/20" />
                                    <span className="font-black text-primary tracking-[0.15em] text-sm uppercase">Конспект из Ирмис</span>
                                </div>
                            </div>

                            <button
                                onClick={() => window.scrollTo({ top: 0, behavior: 'smooth' })}
                                className="inline-flex items-center gap-2 text-primary font-bold hover:underline mt-4"
                            >
                                Вернуться к началу
                            </button>
                        </div>
                    </div>
                )}
            </article>

            <PublishSummaryModal
                key={uuid}
                isOpen={modalUuid === uuid && loadedUuid === uuid}
                onClose={() => setModalUuid('')}
                onSuccess={() => setPublishedHere(uuid)}
                summaryData={{
                    uuid: uuid as string,
                    title: summary?.name || 'AI Конспект'
                }}
            />
        </div >
    );
}

function Check({ size }: { size: number }) {
    return (
        <svg xmlns="http://www.w3.org/2000/svg" width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round"><polyline points="20 6 9 17 4 12" /></svg>
    );
}
