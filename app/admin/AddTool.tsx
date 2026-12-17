'use client';

import { useRef, useState, type FormEvent } from 'react';
import { Wrench } from 'lucide-react';
import DeskDialog from '@/components/DeskDialog';
import { parseToolInput, toolInputLimits, type ToolField, type ToolRecord } from '@/lib/adminTool';

const fields: Record<ToolField, { label: string; error: string }> = {
    name: { label: 'Название', error: 'Укажи название инструмента.' },
    category: { label: 'Категория', error: 'Укажи категорию инструмента.' },
    url: { label: 'Ссылка', error: 'Введи ссылку с http:// или https:// либо путь внутри сайта с /.' },
    desc: { label: 'Описание', error: 'Укажи, для чего нужен инструмент.' },
};
const control = 'min-h-11 w-full min-w-0 rounded-lg border border-input bg-background px-3 py-2 font-normal';

function ToolForm({ onClose, onCreated }: { onClose: () => void; onCreated: (tool: ToolRecord) => void }) {
    const locked = useRef(false);
    const [busy, setBusy] = useState(false);
    const [error, setError] = useState('');
    const [invalid, setInvalid] = useState<ToolField | null>(null);

    const close = () => { if (!locked.current) onClose(); };
    function clearError() { setError(''); setInvalid(null); }

    async function submit(event: FormEvent<HTMLFormElement>) {
        event.preventDefault();
        if (locked.current) return;
        const form = event.currentTarget;
        const data = parseToolInput(Object.fromEntries(new FormData(form)));
        if (!data.ok) {
            setInvalid(data.field);
            setError(data.field ? fields[data.field].error : 'Проверь данные инструмента.');
            const field = data.field ? form.elements.namedItem(data.field) : null;
            if (field instanceof HTMLElement) field.focus();
            return;
        }

        clearError();
        locked.current = true;
        setBusy(true);
        try {
            const response = await fetch('/api/admin/tools', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify(data.tool),
            });
            if (response.status === 401 || response.status === 403) {
                setError('Вход в админку истёк. Войди снова, чтобы опубликовать инструмент.');
                return;
            }
            if ([400, 413, 415].includes(response.status)) {
                setError('Не удалось принять данные. Проверь поля и попробуй снова.');
                return;
            }
            if (response.status !== 201) throw new Error('Tool was not created');
            const tool: ToolRecord = await response.json();
            if (!Number.isSafeInteger(tool?.id) || typeof tool.createdAt !== 'string') throw new Error('Unexpected tool response');
            onCreated(tool);
            onClose();
        } catch {
            setError('Не удалось подтвердить публикацию. Проверь список инструментов перед повтором.');
        } finally {
            locked.current = false;
            setBusy(false);
        }
    }

    return (
        <DeskDialog labelledBy="add-tool-title" onClose={close} className="max-w-lg">
            <form onSubmit={submit} className="space-y-5 p-5 sm:p-8">
                <header className="space-y-2">
                    <h2 id="add-tool-title" className="font-serif text-2xl font-semibold leading-tight sm:text-3xl">Добавить инструмент</h2>
                    <p className="text-sm text-muted-foreground">После публикации инструмент появится в общем каталоге.</p>
                </header>
                <fieldset disabled={busy} className="grid min-w-0 gap-4">
                    {(Object.keys(fields) as ToolField[]).map(field => {
                        const props = {
                            id: 'tool-' + field,
                            name: field,
                            required: true,
                            maxLength: toolInputLimits[field],
                            onChange: clearError,
                            'aria-invalid': invalid === field || undefined,
                            'aria-describedby': invalid === field ? 'add-tool-error' : field === 'url' ? 'add-tool-url-help' : undefined,
                        };
                        return (
                            <div key={field} className="grid min-w-0 gap-1.5">
                                <label htmlFor={props.id} className="text-sm font-semibold">{fields[field].label}</label>
                                {field === 'desc' ? (
                                    <textarea {...props} rows={3} className={control + ' min-h-24 resize-y'} />
                                ) : (
                                    <input {...props} autoComplete="off" inputMode={field === 'url' ? 'url' : undefined}
                                        list={field === 'category' ? 'add-tool-categories' : undefined} className={control} />
                                )}
                                {field === 'url' && <p id="add-tool-url-help" className="text-xs text-muted-foreground">Например https://example.com или /tools.</p>}
                            </div>
                        );
                    })}
                    <datalist id="add-tool-categories">
                        {['Математика', 'Работа с текстом', 'Программирование', 'Естественные науки'].map(category => <option key={category} value={category} />)}
                    </datalist>
                </fieldset>
                {error && <p id="add-tool-error" role="alert" className="rounded-lg border border-destructive/40 p-3 text-sm">{error}</p>}
                <div className="flex flex-wrap gap-2">
                    <button type="submit" disabled={busy} className="min-h-11 rounded-lg bg-primary px-4 font-semibold text-primary-foreground disabled:opacity-60">
                        {busy ? 'Публикуем…' : 'Опубликовать'}
                    </button>
                    <button type="button" onClick={close} disabled={busy} className="min-h-11 rounded-lg border border-input px-4 font-semibold disabled:opacity-60">Отмена</button>
                </div>
            </form>
        </DeskDialog>
    );
}

export default function AddTool({ onCreated }: { onCreated: (tool: ToolRecord) => void }) {
    const [open, setOpen] = useState(false);
    const trigger = useRef<HTMLButtonElement>(null);
    const close = () => {
        setOpen(false);
        requestAnimationFrame(() => trigger.current?.focus());
    };
    return (
        <>
            <button type="button" ref={trigger} aria-label="Добавить инструмент" aria-haspopup="dialog" onClick={() => setOpen(true)}
                className="inline-flex min-h-11 items-center gap-2 rounded-xl bg-secondary px-4 py-2 text-sm font-bold text-secondary-foreground hover:bg-muted">
                <Wrench size={16} aria-hidden /> Инструмент
            </button>
            {open && <ToolForm onClose={close} onCreated={onCreated} />}
        </>
    );
}
