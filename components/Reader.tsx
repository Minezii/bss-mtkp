'use client';

import { useRef, useState, type ReactNode } from 'react';
import { useRouter } from 'next/navigation';
import { ArrowLeft, ArrowUp, LoaderCircle, Share2 } from 'lucide-react';
import SummaryRenderer from './SummaryRenderer';
import styles from './Reader.module.css';

export function ReaderFrame({ backLabel, canShare, children }: {
    backLabel: string;
    canShare: boolean;
    children: ReactNode;
}) {
    const router = useRouter();
    const [shareStatus, setShareStatus] = useState('');
    const [shareBusy, setShareBusy] = useState(false);
    const shareLock = useRef(false);

    async function handleShare() {
        if (shareLock.current) return;
        shareLock.current = true;
        setShareBusy(true);
        setShareStatus('');
        const url = new URL(window.location.pathname, window.location.origin).href;
        try {
            if (typeof navigator.share === 'function') {
                try {
                    await navigator.share({ title: 'БСС МТКП', url });
                } catch (error) {
                    if (error instanceof Error && error.name === 'AbortError') return;
                    setShareStatus('Не удалось открыть меню. Ссылку можно скопировать из адресной строки.');
                }
                return;
            }
            await navigator.clipboard.writeText(url);
            setShareStatus('Ссылка скопирована.');
        } catch {
            setShareStatus('Не удалось скопировать ссылку. Скопируй её из адресной строки.');
        } finally {
            shareLock.current = false;
            setShareBusy(false);
        }
    }

    return (
        <div className="mx-auto max-w-[66rem] scroll-mt-24">
            <div className="mb-5 flex flex-wrap items-center justify-between gap-x-1 text-sm font-semibold sm:mb-8">
                <button
                    type="button"
                    onClick={() => window.history.length > 1 ? router.back() : router.replace('/')}
                    className="inline-flex min-h-11 items-center gap-2 text-muted-foreground hover:text-primary"
                >
                    <ArrowLeft size={17} aria-hidden />{backLabel}
                </button>
                {canShare && (
                    <button
                        type="button"
                        onClick={handleShare}
                        disabled={shareBusy}
                        aria-label="Поделиться ссылкой"
                        className="inline-flex min-h-11 min-w-11 items-center justify-center gap-1.5 rounded-lg border border-border px-2 text-primary sm:gap-2 sm:px-3 hover:border-primary"
                    >
                        <Share2 size={16} aria-hidden /> Поделиться
                    </button>
                )}
                <p role="status" className={shareStatus ? 'mt-2 w-full text-right font-normal text-muted-foreground' : 'sr-only'}>{shareStatus}</p>
            </div>
            {children}
        </div>
    );
}

export function ReaderLoading({ children }: { children: ReactNode }) {
    return (
        <p role="status" className="flex items-center gap-3 border-t border-border py-12 text-muted-foreground">
            <LoaderCircle aria-hidden size={22} className="shrink-0 text-primary motion-safe:animate-spin" />{children}
        </p>
    );
}

export function ReaderArticle({ title, category, date, details, children }: {
    title: string;
    category: string;
    date?: string | number;
    details: ReactNode;
    children: ReactNode;
}) {
    const created = date == null ? null : new Date(date);

    return (
        <article className="grid min-w-0 gap-y-4 [overflow-wrap:anywhere] sm:gap-y-6 lg:grid-cols-[minmax(0,1fr)_17rem] lg:gap-x-[clamp(3rem,6vw,5rem)]">
            <header className="min-w-0">
                <div className="flex flex-wrap items-center gap-x-4 gap-y-1">
                    <p className="desk-eyebrow">{category}</p>
                    {created && !Number.isNaN(created.valueOf()) && (
                        <time dateTime={created.toISOString()} className="text-sm text-muted-foreground">
                            {created.toLocaleDateString('ru-RU', { day: 'numeric', month: 'long', year: 'numeric' })}
                        </time>
                    )}
                </div>
                <h1 className="mt-3 font-serif text-[clamp(1.875rem,4vw,2.75rem)] leading-[1.1] font-bold tracking-[-.03em]">
                    {title}
                </h1>
            </header>
            <aside className="min-w-0 self-start text-sm lg:col-start-2 lg:row-span-2 lg:row-start-1 lg:border-t-2 lg:border-foreground lg:pt-4">
                {details}
            </aside>
            <div className="min-w-0 border-t border-border pt-5 sm:pt-7">
                {children}
                <footer className="mt-10 border-t border-border pt-2">
                    <a href="#main-content" className="inline-flex min-h-11 items-center gap-2 text-sm font-semibold text-primary underline-offset-4 hover:underline">
                        <ArrowUp size={16} aria-hidden /> Вернуться к началу
                    </a>
                </footer>
            </div>
        </article>
    );
}

export function ReaderText({ data }: { data: unknown }) {
    return <div className={styles.document}><SummaryRenderer data={data} /></div>;
}
