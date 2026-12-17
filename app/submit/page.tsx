'use client';
import { useEffect, useRef, useState } from 'react';
import { ArrowRight, CheckCircle2, Paperclip, Send } from 'lucide-react';
import Link from 'next/link';
import LegalLinks from '@/components/LegalLinks';
import { submitAction } from '@/app/actions/submit';
import FlowHeading from '@/components/FlowHeading';
import { EMPTY_SUBMISSION_FILE_ERROR, getSubmissionFileExtension, isEmptySubmissionAttachment, MAX_SUBMISSION_FILE_SIZE, submissionFileAccept } from '@/lib/submissionFile';

const noAttachment: { file: File | null; error: string } = { file: null, error: '' };
const field = 'w-full rounded-lg border border-border bg-background px-3 py-2.5';

export default function SubmitPage() {
    const [isSubmitting, setIsSubmitting] = useState(false);
    const [checkId, setCheckId] = useState<string | null>(null);
    const [attachment, setAttachment] = useState(noAttachment);
    const [error, setError] = useState('');
    const [copy, setCopy] = useState('');
    const fileInput = useRef<HTMLInputElement>(null);
    const heading = useRef<HTMLDivElement>(null);
    const titleInput = useRef<HTMLInputElement>(null);
    const focusNewDraft = useRef(false);
    function chooseFile(event: React.ChangeEvent<HTMLInputElement>) {
        const input = event.currentTarget;
        const chosen = input.files?.[0];
        if (!chosen) return;
        // Clear the native picker so the same file can be selected again.
        input.value = '';
        if (isEmptySubmissionAttachment(chosen)) setAttachment({ file: null, error: EMPTY_SUBMISSION_FILE_ERROR });
        else if (chosen.size > MAX_SUBMISSION_FILE_SIZE) setAttachment({ file: null, error: 'Файл слишком большой. Максимум 20 МБ.' });
        else if (!getSubmissionFileExtension(chosen.name)) setAttachment({ file: null, error: 'Неподдерживаемый формат. Выбери другой файл, например PDF, DOCX или PNG.' });
        else setAttachment({ file: chosen, error: '' });
    }
    useEffect(() => {
        if (checkId) heading.current?.focus();
        else if (focusNewDraft.current) {
            focusNewDraft.current = false;
            titleInput.current?.focus();
        }
    }, [checkId]);

    async function handleSubmit(e: React.FormEvent<HTMLFormElement>) {
        e.preventDefault();
        if (isSubmitting) return;
        setError('');
        if (attachment.error || (attachment.file && attachment.file.size > MAX_SUBMISSION_FILE_SIZE)) {
            fileInput.current?.focus();
            return;
        }
        const formData = new FormData(e.currentTarget);
        if (attachment.file) formData.set('file', attachment.file);
        if (!String(formData.get('title') ?? '').trim() || !String(formData.get('desc') ?? '').trim()) {
            setError('Заполни название и описание.');
            return;
        }
        setIsSubmitting(true);
        try {
            const result = await submitAction(formData);
            if (result.success && result.checkId) setCheckId(result.checkId);
            else if (result.errorCode === 'empty_attachment') setAttachment({ file: null, error: EMPTY_SUBMISSION_FILE_ERROR });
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
                <p className="text-sm text-muted-foreground">Сохрани код, чтобы проверить заявку без аккаунта. По коду видны её название и статус, поэтому не публикуй его, если не хочешь ими делиться.</p>
                <div className="flex flex-wrap gap-3">
                    <Link href={`/check-status?code=${encodeURIComponent(checkId)}`} className="inline-flex min-h-11 items-center gap-2 rounded-lg bg-primary px-4 font-medium text-primary-foreground">Проверить статус <ArrowRight size={16} /></Link>
                    <button className="min-h-11 rounded-lg border border-border px-4 hover:border-primary" onClick={async () => { try { await navigator.clipboard.writeText(checkId); setCopy('Код скопирован'); } catch { setCopy('Не удалось скопировать. Выдели код вручную.'); } }}>Скопировать код</button>
                    <button className="min-h-11 px-2 text-primary hover:underline" onClick={() => { setAttachment(noAttachment); setError(''); setCopy(''); focusNewDraft.current = true; setCheckId(null); }}>Предложить ещё конспект</button>
                </div>
                <p role="status" className="text-sm text-muted-foreground">{copy}</p>
            </div>
        </div>
    );

    return (
        <div className="space-y-6">
            <FlowHeading label="Заявки / Новая" title="Предложить конспект">Опиши, о чём конспект. При желании прикрепи файл.</FlowHeading>
            <div className="grid items-start gap-5 md:grid-cols-[minmax(0,2fr)_minmax(0,1fr)]">
                <form onSubmit={handleSubmit} className="space-y-6 rounded-xl border border-border bg-card p-5 sm:p-7">
                    <fieldset disabled={isSubmitting} className="min-w-0 space-y-6">
                        <input type="hidden" name="type" value="material" />
                        <label className="grid gap-2 text-sm font-semibold">Название конспекта<input ref={titleInput} className={field} name="title" placeholder="Лекция по ТОЭ №3" required /></label>
                        <label className="grid gap-2 text-sm font-semibold">Группа <span className="font-normal text-muted-foreground">Необязательно, например ТИП 11</span><input className={field} name="group" placeholder="ТИП 11" /></label>
                        <label className="grid gap-2 text-sm font-semibold">Описание<textarea className={field + ' min-h-28 resize-y'} name="desc" placeholder="Укажи предмет и тему" required /></label>
                        <div className="space-y-2">
                            <label className="flex items-center gap-2 text-sm font-semibold" htmlFor="file"><Paperclip size={16} className="text-primary" /> Файл (необязательно)</label>
                            <input ref={fileInput} id="file" name="file" type="file" aria-describedby={attachment.error ? 'file-help file-error' : 'file-help file-selection'} aria-invalid={Boolean(attachment.error)} className={field + ' file:mr-2 file:rounded-md file:border-0 file:bg-secondary file:px-2 file:py-1 file:text-foreground'} onChange={chooseFile} accept={submissionFileAccept} />
                            <p id="file-help" className="text-sm text-muted-foreground">До 20 МБ. Например, PDF, DOCX, PNG.</p>
                            <p id="file-selection" role="status" className={attachment.file ? 'break-all text-sm' : 'sr-only'}>{attachment.file ? `Выбран файл: ${attachment.file.name}` : 'Файл не прикреплён'}</p>
                            {attachment.error && <p id="file-error" role="alert" className="text-sm font-semibold text-destructive">{attachment.error}</p>}
                            {(attachment.file || attachment.error) && <button className="text-sm font-medium text-primary underline" type="button" onClick={() => { setAttachment({ file: null, error: '' }); fileInput.current?.focus(); }}>{attachment.file ? 'Убрать файл' : 'Продолжить без файла'}</button>}
                        </div>
                        <label className="grid gap-2 text-sm font-semibold">Твоё имя <span className="font-normal text-muted-foreground">Можно оставить пустым</span><input className={field} name="name" autoComplete="nickname" /></label>
                    </fieldset>
                    <div className="text-sm text-muted-foreground"><p>Не добавляй личные данные и закрытые документы. Прикреплённый файл может быть доступен по ссылке до проверки.</p><LegalLinks newTab /></div>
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
