'use client';

import Link from 'next/link';
import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { ArrowRight, BookOpen } from 'lucide-react';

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
    <div className="grid gap-8 py-8 md:grid-cols-[1fr_21rem] md:gap-16 md:py-16">
      <section>
        <p className="mb-3 text-xs font-bold uppercase tracking-widest text-primary">БСС МТКП / Ирмис</p>
        <h1 className="text-4xl font-semibold tracking-tight sm:text-6xl">Открыть конспект</h1>
        <p className="mt-4 max-w-xl leading-relaxed text-muted-foreground">Вставь ссылку или идентификатор конспекта из Ирмис, чтобы открыть его здесь.</p>
        <form onSubmit={open} className="mt-8 space-y-3">
          <label htmlFor="irmis-link" className="block text-sm font-bold">Ссылка или идентификатор</label>
          <div className="flex flex-col gap-2 sm:flex-row">
            <input id="irmis-link" value={input} onChange={event => { setInput(event.target.value); setError(false); }} autoComplete="off" autoCapitalize="none" spellCheck={false} aria-invalid={error} aria-describedby={error ? 'irmis-link-error' : undefined} placeholder="Вставь ссылку на конспект" className="min-h-12 min-w-0 flex-1 rounded-xl border border-border bg-card px-4 focus-visible:outline-2 focus-visible:outline-primary" />
            <button type="submit" className="flex min-h-12 items-center justify-center gap-2 rounded-xl bg-primary px-5 font-bold text-primary-foreground">Открыть <ArrowRight size={17} aria-hidden /></button>
          </div>
          {error && <p id="irmis-link-error" role="alert" className="text-sm font-semibold text-destructive">В ссылке не найден идентификатор конспекта. Проверь, что скопировал её целиком.</p>}
        </form>
      </section>
      <aside className="self-end rounded-xl border border-border bg-card p-5 sm:p-6">
        <BookOpen size={22} className="mb-4 text-primary" aria-hidden />
        <h2 className="text-lg font-bold">Нет ссылки?</h2>
        <p className="mt-2 text-sm leading-relaxed text-muted-foreground">Публичные конспекты Ирмис можно найти по названию или предмету в общем каталоге.</p>
        <Link href="/" className="mt-3 inline-flex min-h-11 items-center gap-2 text-sm font-bold text-primary hover:underline">Перейти в каталог <ArrowRight size={15} aria-hidden /></Link>
      </aside>
    </div>
  );
}
