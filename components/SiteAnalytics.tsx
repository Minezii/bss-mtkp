'use client';

import { Analytics, type BeforeSendEvent } from '@vercel/analytics/react';
import { usePathname } from 'next/navigation';

const privatePages = new Set(['/', '/tools/spell-check']);

function withoutSearch(event: BeforeSendEvent): BeforeSendEvent | null {
    try {
        const url = new URL(event.url, window.location.origin);
        if (privatePages.has(url.pathname) || privatePages.has(window.location.pathname)) return null;
        url.search = '';
        url.hash = '';
        return { ...event, url: url.href };
    } catch {
        return null;
    }
}

export default function SiteAnalytics() {
    const pathname = usePathname();
    if (!pathname || privatePages.has(pathname)) return null;
    return <Analytics beforeSend={withoutSearch} />;
}
