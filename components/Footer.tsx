import Link from 'next/link';
import LegalLinks from './LegalLinks';

export default function Footer() {
    return (
        <footer className="desk-footer mt-auto">
            <div className="desk-frame desk-footer-inner">
                <div>
                    <p className="desk-footer-title">БСС МТКП</p>
                    <p>Большая студенческая система</p>
                </div>
                <nav aria-label="Помощь и материалы">
                    <div className="desk-footer-actions">
                        <Link href="/submit">Предложить конспект</Link>
                        <Link href="/check-status">Статус заявки</Link>
                        <Link href="/faq">Частые вопросы</Link>
                    </div>
                    <LegalLinks />
                </nav>
            </div>
        </footer>
    );
}
