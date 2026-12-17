'use client';

import { useRef, useState } from 'react';
import { ArrowLeft, Clipboard, RotateCcw } from 'lucide-react';
import FlowHeading from '@/components/FlowHeading';
import Link from 'next/link';

export default function SpellCheckPage() {
    const [text, setText] = useState('');
    const [language, setLanguage] = useState<'ru' | 'en'>('ru');
    const [status, setStatus] = useState('');
    const editor = useRef<HTMLTextAreaElement>(null);

    async function copy() {
        try {
            await navigator.clipboard.writeText(text);
            setStatus('Текст скопирован.');
        } catch {
            editor.current?.select();
            setStatus('Текст выделен. Скопируй его обычной командой браузера.');
        }
    }

    return (
        <div className="mx-auto max-w-4xl space-y-6">
            <Link href="/tools" className="inline-flex min-h-11 items-center gap-2 font-semibold text-muted-foreground hover:text-primary">
                <ArrowLeft size={18} aria-hidden="true" /> К инструментам
            </Link>
            <FlowHeading label="Практикум / Текст" title="Проверка орфографии">
                Печатай или вставь текст. Возможные ошибки подчёркивает встроенная проверка браузера.
            </FlowHeading>
            <section aria-label="Редактор текста" className="space-y-4 rounded-xl border border-border bg-card p-4 sm:p-6">
                <div className="flex flex-wrap items-end justify-between gap-3">
                    <label className="text-sm font-bold" htmlFor="spelling-text">Текст для проверки</label>
                    <div className="flex items-center gap-2">
                        <label htmlFor="spelling-language" className="text-sm text-muted-foreground">Язык текста</label>
                        <select id="spelling-language" value={language} onChange={(e) => setLanguage(e.target.value === 'en' ? 'en' : 'ru')} className="min-h-11 rounded-lg border border-input bg-background px-2">
                            <option value="ru">Русский</option>
                            <option value="en">English</option>
                        </select>
                    </div>
                </div>
                <textarea
                    ref={editor}
                    id="spelling-text"
                    aria-describedby="spelling-help"
                    lang={language}
                    spellCheck={true}
                    value={text}
                    onChange={(e) => { setText(e.target.value); setStatus(''); }}
                    placeholder="Введи или вставь текст"
                    className="min-h-56 w-full resize-y rounded-xl border border-input bg-background p-4 text-base placeholder:text-muted-foreground"
                />
                <div className="flex flex-wrap items-center gap-2">
                    <button type="button" onClick={copy} disabled={!text} className="inline-flex min-h-11 items-center gap-2 rounded-lg bg-primary px-4 font-semibold text-primary-foreground disabled:opacity-50">
                        <Clipboard size={17} aria-hidden="true" /> Копировать
                    </button>
                    <button type="button" disabled={!text} onClick={() => { setText(''); setStatus('Поле очищено.'); editor.current?.focus(); }} className="inline-flex min-h-11 items-center gap-2 rounded-lg border border-input px-4 font-semibold disabled:opacity-50">
                        <RotateCcw size={17} aria-hidden="true" /> Очистить
                    </button>
                </div>
                <p role="status" className="min-h-5 text-sm text-muted-foreground">{status}</p>
            </section>
            <p id="spelling-help" className="text-sm leading-relaxed text-muted-foreground">
                Сайт не отправляет введённый текст и не сохраняет его. Чтобы увидеть варианты, открой контекстное меню подчёркнутого слова. Подсказки зависят от словарей и настроек браузера; расширенная проверка может обращаться к сервису производителя.
            </p>
        </div>
    );
}
