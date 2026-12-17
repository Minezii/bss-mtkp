'use client';

import { useState, useEffect, useRef } from 'react';
import { Check, X } from 'lucide-react';
import DeskDialog from './DeskDialog';
import AuthModal from './AuthModal';

interface PublishSummaryModalProps {
    isOpen: boolean;
    onClose: () => void;
    onSuccess: () => void;
    summaryData: { uuid: string; title: string };
}

export default function PublishSummaryModal({ isOpen, onClose, onSuccess, summaryData }: PublishSummaryModalProps) {
    const [subject, setSubject] = useState('');
    const [course, setCourse] = useState('1');
    const [loading, setLoading] = useState(false);
    const lock = useRef(false);
    const [error, setError] = useState('');
    const [needsSignIn, setNeedsSignIn] = useState(false);
    const [authOpen, setAuthOpen] = useState(false);
    const [notice, setNotice] = useState('');
    const [subjects, setSubjects] = useState<string[]>([]);
    const [subjectState, setSubjectState] = useState<'pending' | 'ready' | 'error'>('pending');

    useEffect(() => {
        if (!isOpen) return;
        const controller = new AbortController();
        const { signal } = controller;
        setError('');
        setNotice('');
        setNeedsSignIn(false);
        setAuthOpen(false);
        setSubjects([]);
        setSubjectState('pending');
        async function fetchSubjects() {
            try {
                const response = await fetch('/api/materials?view=subjects', { signal });
                if (!response.ok) throw new Error();
                const data: unknown = await response.json();
                if (!Array.isArray(data) || !data.every((item: unknown) => typeof item === 'string')) throw new Error();
                if (!signal.aborted) {
                    setSubjects(Array.from(new Set(data.map((item: string) => item.trim()).filter(Boolean))));
                    setSubjectState('ready');
                }
            } catch {
                if (!signal.aborted) setSubjectState('error');
            }
        }
        // Schedule after mount so a replayed effect doesn't make a second request.
        const timer = setTimeout(() => { void fetchSubjects(); }, 0);
        return () => { clearTimeout(timer); controller.abort(); };
    }, [isOpen]);

    async function handlePublish(event: React.FormEvent<HTMLFormElement>) {
        event.preventDefault();
        if (lock.current) return;
        if (!subject.trim()) { setError('Укажи предмет.'); return; }
        lock.current = true;
        setLoading(true);
        setError('');
        setNotice('');
        setNeedsSignIn(false);
        try {
            const response = await fetch('/api/summaries/publication', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ uuid: summaryData.uuid, title: summaryData.title, subject: subject.trim(), course: Number(course) }),
            });
            if (response.status === 401) {
                setNeedsSignIn(true);
                setError('Войди в аккаунт, чтобы опубликовать. Введённые данные останутся в форме.');
                return;
            }
            if (response.status === 409) {
                setError('Этот конспект уже есть в каталоге. Введённые данные не были опубликованы.');
                return;
            }
            if (response.status === 400 || response.status === 413 || response.status === 415) {
                setError('Сайт не принял данные. Проверь название, предмет и курс.');
                return;
            }
            if (!response.ok) {
                setError('Публикация сейчас недоступна. Попробуй позже.');
                return;
            }
            const payload = await response.json();
            if (payload?.published !== true) throw new Error();
            onSuccess();
            onClose();
        } catch {
            setError('Не удалось подтвердить публикацию. Попробуй ещё раз.');
        } finally {
            lock.current = false;
            setLoading(false);
        }
    }

    if (!isOpen) return null;
    const hint = subjectState === 'pending' ? 'Загружаем подсказки. Предмет уже можно ввести вручную.' :
        subjectState === 'error' ? 'Подсказки не загрузились. Введи название предмета вручную.' :
        subjects.length ? 'Выбери подсказку или введи свой предмет.' : 'Список пуст. Введи название предмета вручную.';
    const close = () => { if (!lock.current) onClose(); };

    return (
        <>
        <DeskDialog labelledBy="publish-summary-title" className="max-w-lg" onClose={close}>
            <div className="relative min-w-0 p-5 pt-8 [overflow-wrap:anywhere] sm:p-8">
                <button onClick={close} disabled={loading} aria-label="Закрыть" type="button" className="absolute right-4 top-4 inline-flex min-h-11 min-w-11 items-center justify-center rounded-lg border border-border hover:bg-secondary"><X size={20} /></button>
                <form onSubmit={handlePublish} className="space-y-5">
                    <div className="space-y-2 pr-12">
                        <p className="desk-eyebrow">Ирмис</p>
                        <h2 id="publish-summary-title" className="font-serif text-2xl leading-tight font-bold tracking-tight sm:text-3xl">Опубликовать на сайте</h2>
                        <p className="text-sm leading-relaxed text-muted-foreground">Конспект станет доступен всем в каталоге.</p>
                    </div>
                    <p className="border-y border-border py-3 font-semibold">{summaryData.title}</p>
                    <label className="grid min-w-0 gap-2 text-sm font-semibold">Предмет
                        <input list="publish-summary-subjects" aria-describedby="publish-summary-subject-help" required value={subject} onChange={(event) => { setSubject(event.target.value); setError(''); }} disabled={loading} placeholder="Например: Физика" className="min-h-11 w-full min-w-0 rounded-lg border border-input bg-background px-3 font-normal" />
                    </label>
                    <p role="status" id="publish-summary-subject-help" className="-mt-2 text-sm text-muted-foreground">{hint}</p>
                    <datalist id="publish-summary-subjects">{subjects.map(value => <option key={value} value={value} />)}</datalist>
                    <label className="grid min-w-0 gap-2 text-sm font-semibold">Курс
                        <select value={course} onChange={event => setCourse(event.target.value)} disabled={loading} className="min-h-11 min-w-0 rounded-lg border border-input bg-background px-3 font-normal">
                            {[1, 2, 3, 4].map(num => <option key={num} value={num}>{num}-й курс</option>)}
                        </select>
                    </label>
                    {error && <p role="alert" className="rounded-lg border border-destructive/40 p-3 text-sm">{error}</p>}
                    {notice && <p role="status" className="text-sm text-muted-foreground">{notice}</p>}
                    {needsSignIn && <button type="button" className="inline-flex min-h-11 items-center rounded-lg border border-input px-4 font-semibold text-primary hover:border-primary" onClick={() => setAuthOpen(true)}>Войти в аккаунт</button>}
                    <button type="submit" disabled={loading || needsSignIn} className="inline-flex min-h-11 w-full items-center justify-center gap-2 rounded-lg bg-primary px-4 font-semibold text-primary-foreground hover:brightness-95 disabled:opacity-50">
                        <Check aria-hidden size={18} /> {loading ? 'Публикуем…' : 'Опубликовать'}
                    </button>
                </form>
            </div>
        </DeskDialog>
        <AuthModal isOpen={authOpen} onClose={() => setAuthOpen(false)} onSuccess={() => {
            setNeedsSignIn(false);
            setError('');
            setNotice('Ты вошёл в аккаунт. Проверь данные и нажми «Опубликовать».');
        }} />
        </>
    );
}
