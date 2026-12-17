'use client';

import Link from 'next/link';
import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { ArrowRight, BookOpen, Link2 } from 'lucide-react';

export default function SummariesEntryPage() {
  const [input, setInput] = useState('');
  const [error, setError] = useState(false);
  const router = useRouter();

  function open(event: React.FormEvent) {
    event.preventDefault();
    const id = input.match(/[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}/i)?.[0];
    if (!id) { setError(true); return; }
    router.push(`/summary/${id}`);
  }

  return (
    <div className="grid items-start gap-y-10 pt-3 sm:pt-8 lg:grid-cols-12 lg:gap-x-6 lg:pt-14">
      <section className="min-w-0 lg:col-span-7">
        <p className="desk-eyebrow">Ирмис</p>
        <h1 className="mt-3 font-serif text-[clamp(2.125rem,5vw,3.5rem)] leading-[1.05] font-bold tracking-[-.04em]">
          Открыть конспект
        </h1>
        <p className="mt-4 max-w-xl leading-relaxed text-muted-foreground">
          Вставь ссылку из Ирмис или скопируй из неё только идентификатор конспекта.
        </p>

        <form onSubmit={open} className="mt-7 sm:mt-9">
          <label htmlFor="irmis-link" className="block text-sm font-semibold">Ссылка или идентификатор</label>
          <div className="mt-2 flex flex-col gap-2 sm:flex-row">
            <div className="relative min-w-0 flex-1">
              <Link2 aria-hidden size={19} className="pointer-events-none absolute top-1/2 left-4 -translate-y-1/2 text-muted-foreground" />
              <input
                id="irmis-link"
                value={input}
                onChange={event => { setInput(event.target.value); setError(false); }}
                autoComplete="off"
                autoCapitalize="none"
                spellCheck={false}
                aria-invalid={error}
                aria-describedby={error ? 'irmis-link-error' : 'irmis-link-hint'}
                placeholder="Вставь ссылку на конспект"
                className="min-h-13 w-full min-w-0 rounded-lg border border-input bg-card pr-3 pl-11 aria-invalid:border-destructive"
              />
            </div>
            <button type="submit" className="inline-flex min-h-13 items-center justify-center gap-3 rounded-lg bg-primary px-6 font-semibold text-primary-foreground hover:brightness-95">
              Открыть <ArrowRight size={18} aria-hidden />
            </button>
          </div>
          {error ? (
            <p id="irmis-link-error" role="alert" className="mt-3 text-sm font-medium text-destructive">
              В ссылке не найден идентификатор конспекта. Проверь, что скопировал её целиком.
            </p>
          ) : (
            <p id="irmis-link-hint" className="mt-3 text-sm leading-relaxed text-muted-foreground">
              Для чтения вход не нужен. Открытие ссылки не публикует конспект в каталоге.
            </p>
          )}
        </form>
      </section>

      <aside className="min-w-0 border-t-2 border-foreground pt-4 lg:col-span-4 lg:col-start-9">
        <BookOpen size={23} strokeWidth={1.7} className="mb-4 text-primary" aria-hidden />
        <h2 className="text-xl font-semibold tracking-tight">Нет ссылки?</h2>
        <p className="mt-2 max-w-sm text-[.9375rem] leading-relaxed text-muted-foreground">
          Найди опубликованный конспект по названию или предмету. В каталоге уже выбран источник «Ирмис».
        </p>
        <Link href="/?type=irmis" className="mt-2 inline-flex min-h-11 items-center gap-2 font-semibold text-primary underline-offset-4 hover:underline">
          Перейти в каталог <ArrowRight size={17} aria-hidden />
        </Link>
      </aside>
    </div>
  );
}
