import type { Metadata } from 'next';
import Image from 'next/image';
import Link from 'next/link';
import { ArrowRight } from 'lucide-react';
import MiniCatalog from './MiniCatalog';

export const metadata: Metadata = {
    title: 'БСС МТКП · Telegram',
    robots: { index: false, follow: true },
};

export default function TelegramPage() {
    return (
        <div className="mx-auto max-w-xl space-y-4">
            <header className="flex items-center justify-between gap-3 border-b border-border pb-3">
                <div className="flex min-w-0 items-center gap-2">
                    <Image src="/brand/rocket.svg" alt="" width={32} height={32} />
                    <p className="text-sm font-bold tracking-wide">БСС МТКП</p>
                </div>
                <Link prefetch={false} href="/summaries" className="inline-flex min-h-11 shrink-0 items-center gap-1.5 rounded-lg border border-border bg-card px-3 text-sm font-bold text-primary">Ирмис <ArrowRight size={15} aria-hidden /></Link>
            </header>
            <h1 className="text-2xl font-semibold tracking-tight">Учебные материалы</h1>
            <MiniCatalog />
            <nav aria-label="Документы сервиса" className="flex flex-wrap gap-x-4 border-t border-border pt-1 text-sm text-muted-foreground">
                <Link prefetch={false} href="/privacy" className="inline-flex min-h-11 items-center underline underline-offset-4">Конфиденциальность и cookies</Link>
                <Link prefetch={false} href="/terms" className="inline-flex min-h-11 items-center underline underline-offset-4">Условия использования</Link>
            </nav>
        </div>
    );
}
