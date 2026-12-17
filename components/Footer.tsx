import Link from 'next/link';
import LegalLinks from './LegalLinks';
import { ArrowUpRight } from 'lucide-react';

export default function Footer() {
    return (
        <footer className="desk-footer mt-auto">
            <div className="desk-frame desk-footer-inner">
                <div><p className="desk-eyebrow">БСС МТКП</p><p>Учебные материалы и сервисы для студентов МТКП</p></div>
                <nav aria-label="Помощь и материалы">
                    <Link href="/faq">Частые вопросы</Link>
                    <Link href="/check-status">Статус заявки</Link>
                    <Link href="/submit">Добавить материал <ArrowUpRight size={14} aria-hidden="true" /></Link>
                    <LegalLinks />
                </nav>
            </div>
        </footer>
    );
}
