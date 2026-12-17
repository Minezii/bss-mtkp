'use client';
import { useEffect, useRef, useState } from 'react';
import { ArrowRight, BookOpen, CheckCircle2, Paperclip, Send, User, Wrench } from 'lucide-react';
import Link from 'next/link';
import { submitAction } from '@/app/actions/submit';
import FlowHeading from '@/components/FlowHeading';

const types = {
    material: { label: 'Конспект', title: 'Название конспекта', example: 'Лекция по ТОЭ №3', detail: 'Укажи предмет и тему. При желании прикрепи файл.', icon: BookOpen },
    teacher: { label: 'Преподаватель', title: 'Имя преподавателя', example: 'Петров И. С.', detail: 'Укажи дисциплину и то, что стоит знать другим студентам.', icon: User },
    tool: { label: 'Инструмент', title: 'Название сервиса', example: 'Графический калькулятор', detail: 'Расскажи, какую учебную задачу помогает решить этот инструмент.', icon: Wrench },
} as const;
type SubmissionType = keyof typeof types;
const field = 'w-full rounded-lg border border-border bg-background px-3 py-2.5';

export default function SubmitPage() {
    const [type, setType] = useState<SubmissionType>('material');
    const [isSubmitting, setIsSubmitting] = useState(false);
    const [checkId, setCheckId] = useState<string | null>(null);
    const [file, setFile] = useState<File | null>(null);
    const [error, setError] = useState('');
    const [copy, setCopy] = useState('');
    const fileInput = useRef<HTMLInputElement>(null);
    const heading = useRef<HTMLDivElement>(null);
    useEffect(() => {
        const requested = new URLSearchParams(location.search).get('type');
        if (requested === 'material' || requested === 'teacher' || requested === 'tool') setType(requested);
    }, []);
    useEffect(() => { if (checkId) heading.current?.focus(); }, [checkId]);

    async function handleSubmit(e: React.FormEvent<HTMLFormElement>) {
        e.preventDefault();
        if (isSubmitting) return;
        setError('');
        if (file && file.size > 20 * 1024 * 1024) {
            setError('Файл слишком большой. Максимум 20 МБ.');
            return;
        }
        const formData = new FormData(e.currentTarget);
        if (!String(formData.get('title') ?? '').trim() || !String(formData.get('desc') ?? '').trim()) {
            setError('Заполни название и описание.');
            return;
        }
        setIsSubmitting(true);
        try {
            const result = await submitAction(formData);
            if (result.success && result.checkId) setCheckId(result.checkId);
            else setError('Не удалось отправить заявку. Проверь данные и попробуй ещё раз.');
        } catch {
            setError('Не удалось отправить заявку. Проверь подключение и попробуй ещё раз.');
        } finally { setIsSubmitting(false); }
    }

    if (checkId) return (
        <div ref={heading} tabIndex={-1} className="space-y-6">
            <FlowHeading label="Заявки / Подтверждение" title="Заявка отправлена">Модератор проверит предложение перед публикацией.</FlowHeading>
            <div className="max-w-2xl space-y-4 rounded-xl border border-border bg-card p-5 sm:p-7">
                <h2 className="flex items-center gap-2 text-xl font-semibold"><CheckCircle2 size={20} className="text-primary" /> Код отслеживания</h2>
                <p className="select-all break-all rounded-lg bg-secondary px-3 py-2 font-mono text-sm">{checkId}</p>
                <p className="text-sm text-muted-foreground">Сохрани код, чтобы проверить статус заявки без аккаунта.</p>
                <div className="flex flex-wrap gap-3">
                    <Link href={`/check-status?code=${encodeURIComponent(checkId)}`} className="inline-flex min-h-11 items-center gap-2 rounded-lg bg-primary px-4 font-medium text-primary-foreground">Проверить статус <ArrowRight size={16} /></Link>
                    <button className="min-h-11 rounded-lg border border-border px-4 hover:border-primary" onClick={async () => { try { await navigator.clipboard.writeText(checkId); setCopy('Код скопирован'); } catch { setCopy('Не удалось скопировать. Выдели код вручную.'); } }}>Скопировать код</button>
                    <button className="min-h-11 px-2 text-primary hover:underline" onClick={() => { setCheckId(null); setCopy(''); setFile(null); }}>Новая заявка</button>
                </div>
                <p role="status" className="text-sm text-muted-foreground">{copy}</p>
            </div>
        </div>
    );

    return (
        <div className="space-y-6">
            <FlowHeading label="Заявки / Новая" title="Предложить материал">Добавь конспект, преподавателя или полезный инструмент в БСС.</FlowHeading>
            <div className="grid items-start gap-5 md:grid-cols-[minmax(0,2fr)_minmax(0,1fr)]">
                <form onSubmit={handleSubmit} className="space-y-6 rounded-xl border border-border bg-card p-5 sm:p-7">
                    <fieldset disabled={isSubmitting} className="min-w-0 space-y-6">
                        <fieldset className="min-w-0">
                            <legend className="mb-3 text-sm font-semibold">Что ты хочешь добавить?</legend>
                            <div className="grid gap-2 sm:grid-cols-3">
                                {(Object.keys(types) as SubmissionType[]).map(t => {
                                    const entry = types[t];
                                    return <label key={t} className={`flex min-h-11 cursor-pointer items-center gap-2 rounded-lg border px-3 py-2 text-sm font-medium focus-within:outline-2 focus-within:outline-primary ${type === t ? 'border-primary bg-primary/10 text-primary' : 'border-border hover:border-primary'}`}><input type="radio" name="type" className="sr-only" value={t} checked={type === t} onChange={() => { setType(t); setFile(null); if (fileInput.current) fileInput.current.value = ''; }} /><entry.icon className="shrink-0" size={16} />{entry.label}</label>;
                                })}
                            </div>
                        </fieldset>
                        <label className="grid gap-2 text-sm font-semibold">{types[type].title}<input key={type} className={field} name="title" placeholder={types[type].example} required /></label>
                        {type === 'material' && <label className="grid gap-2 text-sm font-semibold">Группа <span className="font-normal text-muted-foreground">Необязательно, например ТИП 11</span><input className={field} name="group" placeholder="ТИП 11" /></label>}
                        {type === 'tool' && <label className="grid gap-2 text-sm font-semibold">Ссылка на инструмент<input className={field} name="link" type="url" required placeholder="https://example.com" /></label>}
                        <label className="grid gap-2 text-sm font-semibold">Описание<textarea key={type} className={field + ' min-h-28 resize-y'} name="desc" placeholder={types[type].detail} required /></label>
                        {type !== 'tool' && <div className="space-y-2"><label className="flex items-center gap-2 text-sm font-semibold" htmlFor="file"><Paperclip size={16} className="text-primary" /> Файл (необязательно)</label><input ref={fileInput} id="file" name="file" type="file" className={field + ' file:mr-2 file:rounded-md file:border-0 file:bg-secondary file:px-2 file:py-1 file:text-foreground'} onChange={e => setFile(e.target.files?.[0] ?? null)} accept=".pdf,.doc,.docx,.png,.jpg,.jpeg,.gif,.webp,.txt,.rtf,.odt,.zip,.rar,.7z,.ppt,.pptx,.xls,.xlsx,.csv" /><p className="text-sm text-muted-foreground">До 20 МБ. Например, PDF, DOCX, PNG.</p>{file && <button className="text-sm font-medium text-primary underline" type="button" onClick={() => { if (fileInput.current) fileInput.current.value = ''; setFile(null); }}>Убрать файл</button>}</div>}
                        <label className="grid gap-2 text-sm font-semibold">Твоё имя <span className="font-normal text-muted-foreground">Можно оставить пустым</span><input className={field} name="name" autoComplete="nickname" /></label>
                    </fieldset>
                    {error && <p role="alert" className="rounded-lg border border-destructive/40 bg-destructive/5 p-3">{error}</p>}
                    <button className="inline-flex min-h-11 items-center gap-2 rounded-lg bg-primary px-4 py-2 font-semibold text-primary-foreground disabled:opacity-60" type="submit" disabled={isSubmitting}><Send size={17} /> {isSubmitting ? 'Отправляем…' : 'Отправить на проверку'}</button>
                </form>
                <aside className="space-y-4 rounded-xl border border-border bg-secondary p-5">
                    <h2 className="text-lg font-semibold">Что дальше</h2>
                    <ol className="list-decimal space-y-3 pl-5 text-sm text-muted-foreground"><li>Ты получишь код заявки.</li><li>Модератор проверит предложение.</li><li>Результат появится в разделе «Статус заявок».</li></ol>
                    <Link className="inline-flex min-h-11 items-center gap-2 text-sm font-semibold text-primary hover:underline" href="/check-status">Статус заявок <ArrowRight size={16} /></Link>
                </aside>
            </div>
        </div>
    );
}
