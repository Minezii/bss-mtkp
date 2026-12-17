import Link from 'next/link';
import { ArrowLeft } from 'lucide-react';

export default function NotFound() {
    return (
        <section className="desk-missing">
            <p className="desk-eyebrow">Ошибка 404</p>
            <h1>Страница не найдена</h1>
            <p>Проверь ссылку или вернись к каталогу учебных материалов.</p>
            <Link href="/" className="desk-sign-in"><ArrowLeft size={16} aria-hidden="true" />К материалам</Link>
        </section>
    );
}
