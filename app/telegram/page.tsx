import type { Metadata } from 'next';
import Image from 'next/image';
import Link from 'next/link';
import { ArrowRight } from 'lucide-react';
import MiniCatalog from './MiniCatalog';
import styles from './telegram.module.css';

export const metadata: Metadata = {
    title: 'БСС МТКП · Telegram',
    robots: { index: false, follow: true },
};

export default function TelegramPage() {
    return (
        <div className={styles.surface}>
            <header className={styles.masthead}>
                <p><Image src="/brand/rocket.svg" alt="" width={32} height={32} />БСС МТКП</p>
                <Link prefetch={false} href="/summaries">Ирмис <ArrowRight size={17} aria-hidden /></Link>
            </header>
            <MiniCatalog />
            <nav aria-label="Документы сервиса" className={styles.documents}>
                <Link prefetch={false} href="/privacy">Конфиденциальность и cookies</Link>
                <Link prefetch={false} href="/terms">Условия использования</Link>
            </nav>
        </div>
    );
}
