'use client';
import { Suspense, useState, useEffect, useCallback, useRef } from 'react';
import { ArrowRight, Clock3, FileText, LogIn, Search } from 'lucide-react';
import Link from 'next/link';
import { useSearchParams } from 'next/navigation';
import AuthModal from '@/components/AuthModal';
import FlowHeading from '@/components/FlowHeading';

type Entry = { id: number; title: string; type: string; status: string; resultId?: number; createdAt: string };
const statuses: Record<string, string> = { pending: 'На проверке', approved: 'Принято', rejected: 'Отклонено', draft: 'Черновик' };
const typeNames: Record<string, string> = { material: 'Конспект', teacher: 'Преподаватель', tool: 'Инструмент' };
function EntryRow({ item }: {item: Entry}) {
    const href = item.status !== 'approved' ? null : item.type === 'teacher' ? '/teachers' : item.type === 'tool' ? '/tools' : item.type === 'material' && item.resultId ? `/material/${item.resultId}` : null;
    return (
        <div className="flex flex-wrap items-center justify-between gap-4 p-4 sm:px-5">
            <div className="min-w-0">
                <p className="break-words font-semibold">{item.title}</p>
                <p className="mt-1 text-xs text-muted-foreground">{typeNames[item.type] ?? 'Заявка'}{item.createdAt ? ' · ' + new Date(item.createdAt).toLocaleDateString('ru-RU') : ''}</p>
            </div>
            <div className="flex flex-wrap items-center gap-3">
                <span className={`rounded-md border border-border px-2 py-1 text-xs font-medium ${item.status === 'approved' ? 'bg-primary/10 text-primary' : 'bg-secondary'}`}>{statuses[item.status] ?? 'Статус неизвестен'}</span>
                {href && <Link className="inline-flex min-h-11 items-center gap-1 text-sm font-medium text-primary hover:underline" href={href}>Открыть <ArrowRight size={16} /></Link>}
            </div>
        </div>
    );
}

function validCode(value: string) {
    return /^[a-zA-Z0-9-]{1,100}$/.test(value) && value.toLowerCase() !== 'user';
}

function QueryCode({ onChange }: { onChange: (value: string | null, ambiguous: boolean) => void }) {
    const params = useSearchParams();
    const values = params.getAll('code');
    const value = values[0] ?? null;
    const ambiguous = values.length > 1;
    useEffect(() => {
        let cancelled = false;
        // Don't start the same automatic request during the development effect probe.
        queueMicrotask(() => { if (!cancelled) onChange(value, ambiguous); });
        return () => { cancelled = true; };
    }, [value, ambiguous, onChange]);
    return null;
}

export default function CheckStatusPage() {
    const [signedIn, setSignedIn] = useState(false);
    const [submissions, setSubmissions] = useState<Entry[]>([]);
    const [history, setHistory] = useState<'pending' | 'done' | 'error'>('pending');
    const [isAuthOpen, setAuthOpen] = useState(false);
    const [code, setCode] = useState('');
    const [found, setFound] = useState<Entry | null>(null);
    const [checking, setChecking] = useState(false);
    const [error, setError] = useState('');
    const [invalid, setInvalid] = useState(false);
    const request = useRef<AbortController | null>(null);

    const loadHistory = useCallback(async () => {
        setHistory('pending');
        try {
            const response = await fetch('/api/submissions/user');
            if (response.status === 401) {
                setSignedIn(false);
                setHistory('done');
                return;
            }
            if (!response.ok) throw new Error();
            const payload = await response.json();
            if (!Array.isArray(payload)) throw new Error();
            setSubmissions(payload);
            setHistory('done');
        } catch { setHistory('error'); }
    }, []);

    useEffect(() => {
        try {
            if (JSON.parse(localStorage.getItem('bss_user') ?? 'null')) {
                setSignedIn(true);
                void loadHistory();
            }
        } catch { /* Corrupted or unavailable local session. */ }
    }, [loadHistory]);

    const resetLookup = useCallback(() => {
        request.current?.abort();
        request.current = null;
        setChecking(false);
        setError('');
        setInvalid(false);
        setFound(null);
    }, []);

    useEffect(() => () => request.current?.abort(), []);

    const lookup = useCallback(async (value: string) => {
        resetLookup();
        if (!validCode(value)) {
            setInvalid(true);
            setError('Введи код из подтверждения заявки.');
            return;
        }

        const controller = new AbortController();
        request.current = controller;
        setChecking(true);
        try {
            const response = await fetch(`/api/submissions/${encodeURIComponent(value)}`, { signal: controller.signal });
            if (request.current !== controller || controller.signal.aborted) return;
            if (response.ok) {
                const entry: Entry = await response.json();
                if (request.current === controller && !controller.signal.aborted) setFound(entry);
            } else {
                setError(response.status === 404 ? 'Заявка не найдена. Проверь код и попробуй снова.' : 'Не удалось проверить статус. Попробуй ещё раз.');
            }
        } catch {
            if (request.current === controller && !controller.signal.aborted) setError('Нет связи с сервером. Попробуй ещё раз.');
        } finally {
            if (request.current === controller) {
                request.current = null;
                setChecking(false);
            }
        }
    }, [resetLookup]);

    const onQueryCode = useCallback((value: string | null, ambiguous: boolean) => {
        setCode(value !== null && value.length <= 100 ? value : '');
        if (value === null) {
            resetLookup();
        } else if (ambiguous) {
            resetLookup();
            setInvalid(true);
            setError('В ссылке несколько кодов. Оставь один и проверь его вручную.');
        } else {
            void lookup(value);
        }
    }, [lookup, resetLookup]);

    function check(event: React.FormEvent<HTMLFormElement>) {
        event.preventDefault();
        if (!request.current) void lookup(code.trim());
    }

    return (
        <div className="space-y-6">
            <Suspense fallback={null}><QueryCode onChange={onQueryCode} /></Suspense>
            <FlowHeading label="Заявки / Журнал" title="Статус заявок">Проверь, приняли ли твоё предложение. Для проверки по коду аккаунт не нужен.</FlowHeading>
            <div className="grid items-start gap-5 md:grid-cols-[minmax(0,1fr)_minmax(0,1fr)]">
                <section aria-labelledby="by-code" className="space-y-4 rounded-xl border border-border bg-card p-5 sm:p-6">
                    <h2 id="by-code" className="flex items-center gap-2 text-xl font-semibold"><Search className="text-primary" size={20} /> Проверить по коду</h2>
                    <form noValidate onSubmit={check} className="space-y-3">
                        <label className="grid gap-2 text-sm font-medium" htmlFor="request-code">Код заявки<input id="request-code" className="min-h-11 w-full rounded-lg border border-border bg-background px-3 font-mono" autoCapitalize="none" spellCheck={false} value={code} onChange={event => { setCode(event.target.value); resetLookup(); }} maxLength={100} aria-invalid={invalid} aria-describedby={error ? 'request-code-error' : undefined} required /></label>
                        <button disabled={checking} className="min-h-11 rounded-lg bg-primary px-4 font-medium text-primary-foreground disabled:opacity-60">{checking ? 'Проверяем…' : 'Проверить статус'}</button>
                    </form>
                    {checking && <p role="status" className="sr-only">Проверяем статус заявки…</p>}
                    {error && <p id="request-code-error" role="alert" className="rounded-lg border border-destructive/40 p-3 text-sm">{error}</p>}
                    {found && <div aria-live="polite" className="rounded-lg border border-border"><EntryRow item={found} /></div>}
                </section>
                <section aria-labelledby="history" className="space-y-4 rounded-xl border border-border bg-secondary p-5 sm:p-6">
                    <h2 id="history" className="flex items-center gap-2 text-xl font-semibold"><Clock3 className="text-primary" size={20} /> История заявок</h2>
                    {!signedIn ? <><p className="text-sm leading-relaxed text-muted-foreground">Заявки, отправленные после входа, видны здесь без кода.</p><button className="inline-flex min-h-11 items-center gap-2 rounded-lg border border-border bg-card px-4 font-medium hover:border-primary" onClick={() => setAuthOpen(true)}><LogIn size={17} /> Войти или создать аккаунт</button></> : <>
                        {history === 'pending' && <p role="status">Загружаем заявки…</p>}
                        {history === 'error' && <p role="alert">Не удалось загрузить заявки. <button onClick={loadHistory} className="font-semibold text-primary underline">Повторить</button></p>}
                        {history === 'done' && (submissions.length ? <ul className="divide-y divide-border rounded-lg border border-border bg-card">{submissions.map(item => <li key={item.id}><EntryRow item={item} /></li>)}</ul> : <p className="flex items-center gap-2 text-sm text-muted-foreground"><FileText size={17} /> В аккаунте пока нет заявок.</p>)}
                        <Link className="inline-flex min-h-11 items-center gap-2 font-semibold text-primary hover:underline" href="/submit">Новая заявка <ArrowRight size={16} /></Link>
                    </>}
                </section>
            </div>
            <AuthModal isOpen={isAuthOpen} onClose={() => setAuthOpen(false)} onSuccess={(data) => { localStorage.setItem('bss_user', JSON.stringify(data)); setSignedIn(true); setAuthOpen(false); void loadHistory(); }} />
        </div>
    );
}
