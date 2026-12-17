import type { ReactNode } from 'react';
import LegalLinks from './LegalLinks';

export function LegalSection({ title, children }: { title: string; children: ReactNode }) {
    return <section className="space-y-2"><h2 className="text-xl font-semibold">{title}</h2><div className="space-y-2 text-muted-foreground">{children}</div></section>;
}

export default function LegalDocument({ title, children }: { title: string; children: ReactNode }) {
    return (
        <article className="mx-auto max-w-2xl space-y-6 leading-relaxed [overflow-wrap:anywhere] [&_a]:text-primary [&_a]:underline [&_a]:underline-offset-4">
            <header className="space-y-3 border-b border-border pb-4">
                <p className="text-xs font-bold uppercase tracking-widest text-primary">БСС МТКП · Сведения о сервисе</p>
                <h1 className="text-3xl font-semibold tracking-tight sm:text-4xl">{title}</h1>
                <p className="rounded-lg border border-border bg-card p-3 text-sm">Черновик. Описывает работу этой версии БСС. Сведения об операторе и контакте для обращений пока не подтверждены.</p>
            </header>
            {children}
            <nav aria-label="Документы сервиса" className="border-t border-border pt-3 text-sm"><LegalLinks /></nav>
        </article>
    );
}
