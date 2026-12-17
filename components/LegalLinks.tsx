import Link from 'next/link';

export default function LegalLinks({ newTab = false }: { newTab?: boolean }) {
    const linkProps = newTab ? { target: '_blank', rel: 'noopener noreferrer' } : {};
    return (
        <span className="flex flex-wrap gap-x-4 gap-y-1">
            <Link href="/privacy" {...linkProps} className="inline-flex min-h-11 items-center underline underline-offset-4">Конфиденциальность и cookies</Link>
            <Link href="/terms" {...linkProps} className="inline-flex min-h-11 items-center underline underline-offset-4">Условия использования</Link>
        </span>
    );
}
