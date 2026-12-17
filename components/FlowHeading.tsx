import type { ReactNode } from 'react';

export default function FlowHeading({ label, title, children }: { label: string; title: string; children: ReactNode }) {
    return (
        <header className="space-y-3 border-b border-border pb-6 sm:pb-8">
            <p className="font-mono text-xs font-semibold uppercase tracking-widest text-primary">БСС / {label}</p>
            <h1 className="text-4xl font-semibold leading-tight tracking-tight sm:text-6xl">{title}</h1>
            <p className="max-w-2xl text-base leading-relaxed text-muted-foreground sm:text-lg">{children}</p>
        </header>
    );
}
