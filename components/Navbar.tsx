'use client';

import Link from 'next/link';
import Image from 'next/image';
import { usePathname } from 'next/navigation';
import { ArrowUpRight, BookOpen, ChevronDown, CircleHelp, ClipboardCheck, FolderOpen, LogOut, Menu, Moon, Sun, UserRound, Users, Wrench, X } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import { useTheme } from 'next-themes';
import AuthModal from './AuthModal';

const primary = [
    { name: 'Материалы', href: '/', icon: FolderOpen },
    { name: 'Ирмис', href: '/summaries', icon: BookOpen },
    { name: 'Преподаватели', href: '/teachers', icon: Users },
    { name: 'Инструменты', href: '/tools', icon: Wrench },
];
const extra = [
    { name: 'Проверить статус', href: '/check-status', icon: ClipboardCheck },
    { name: 'Частые вопросы', href: '/faq', icon: CircleHelp },
];
type User = { displayName?: string; username?: string };

function isSelected(path: string, href: string) {
    if (href === '/') return path === '/' || path.startsWith('/material/');
    if (href === '/summaries') return path === href || path.startsWith('/summary/');
    return path === href || path.startsWith(href + '/');
}

export default function Navbar() {
    const path = usePathname();
    const [expandedAt, setExpandedAt] = useState<string | null>(null);
    const [user, setUser] = useState<User | null>(null);
    const [authOpen, setAuthOpen] = useState(false);
    const [logoutError, setLogoutError] = useState(false);
    const { resolvedTheme, setTheme } = useTheme();
    const rootRef = useRef<HTMLElement>(null);
    const mobileButton = useRef<HTMLButtonElement>(null);
    const moreButton = useRef<HTMLButtonElement>(null);
    const open = expandedAt === path;

    useEffect(() => {
        try {
            const saved = JSON.parse(localStorage.getItem('bss_user') ?? 'null') as User | null;
            if (saved && (typeof saved.username === 'string' || typeof saved.displayName === 'string')) setUser(saved);
        } catch { /* Invalid cache is treated as signed out. */ }
    }, []);

    useEffect(() => {
        if (!open) return;
        function closeOutside(event: PointerEvent) {
            if (event.target instanceof Node && !rootRef.current?.contains(event.target)) setExpandedAt(null);
        }
        function closeWithEscape(event: KeyboardEvent) {
            if (event.key !== 'Escape') return;
            setExpandedAt(null);
            const button = [mobileButton.current, moreButton.current].find(item => item?.offsetParent);
            button?.focus();
        }
        document.addEventListener('pointerdown', closeOutside);
        document.addEventListener('keydown', closeWithEscape);
        return () => {
            document.removeEventListener('pointerdown', closeOutside);
            document.removeEventListener('keydown', closeWithEscape);
        };
    }, [open]);

    async function logout() {
        setLogoutError(false);
        try {
            const response = await fetch('/api/auth/logout', { method: 'POST' });
            if (!response.ok) throw new Error('logout');
            localStorage.removeItem('bss_user');
            setUser(null);
            window.location.reload();
        } catch { setLogoutError(true); }
    }

    function navLink(item: (typeof primary)[number], className = '') {
        const selected = isSelected(path, item.href);
        const Icon = item.icon;
        return (
            <Link key={item.href} href={item.href} className={`desk-nav-link ${className}`} aria-current={selected ? (path === item.href ? 'page' : 'location') : undefined} onClick={() => setExpandedAt(null)}>
                <Icon size={16} aria-hidden="true" />
                {item.name}
            </Link>
        );
    }

    return (
        <>
            <a className="desk-skip" href="#main-content">К содержанию</a>
            <header className="desk-header" ref={rootRef}>
                <div className="desk-frame desk-header-inner">
                    <Link href="/" className="desk-brand" aria-label="БСС МТКП, материалы" onClick={() => setExpandedAt(null)}>
                        <Image className="desk-mark" src="/brand/rocket.svg" alt="" width={36} height={36} unoptimized />
                        <span><strong>БСС <span>МТКП</span></strong><small>Студенческая система</small></span>
                    </Link>
                    <nav className="desk-desktop-nav" aria-label="Основная навигация">
                        {primary.map(item => navLink(item))}
                        <div className="desk-more">
                            <button ref={moreButton} type="button" className="desk-nav-link" aria-expanded={open} aria-controls="desk-more-list" onClick={() => setExpandedAt(open ? null : path)}>Ещё <ChevronDown size={14} aria-hidden="true" /></button>
                            <div id="desk-more-list" className="desk-more-list" hidden={!open}>{extra.map(item => navLink(item))}</div>
                        </div>
                    </nav>
                    <div className="desk-actions">
                        {user ? <>
                            <Link href="/profile" className="desk-nav-link desk-desktop-account" title={user.displayName || user.username}><UserRound size={17} aria-hidden="true" /><span>Профиль</span></Link>
                            <button type="button" className="desk-icon desk-desktop-account" aria-label="Выйти" onClick={logout}><LogOut size={17} /></button>
                        </> : <button type="button" className="desk-sign-in desk-desktop-account" onClick={() => setAuthOpen(true)}>Войти <ArrowUpRight size={15} aria-hidden="true" /></button>}
                        <button type="button" className="desk-icon desk-theme" aria-label="Переключить тему" onClick={() => setTheme(resolvedTheme === 'dark' ? 'light' : 'dark')}>
                            <Moon size={18} className="desk-moon" /><Sun size={18} className="desk-sun" />
                        </button>
                        <button ref={mobileButton} type="button" className="desk-icon desk-mobile-trigger" aria-label={open ? 'Закрыть меню' : 'Открыть меню'} aria-expanded={open} aria-controls="desk-mobile-nav" onClick={() => setExpandedAt(open ? null : path)}>{open ? <X size={20} /> : <Menu size={20} />}</button>
                    </div>
                </div>
                <nav id="desk-mobile-nav" className="desk-mobile-nav desk-frame" hidden={!open} aria-label="Основная навигация">
                    {primary.map(item => navLink(item))}
                    {extra.map(item => navLink(item))}
                    <div className="desk-mobile-account">{user ? <>
                        <Link className="desk-nav-link" href="/profile" onClick={() => setExpandedAt(null)}><UserRound size={16} />Профиль</Link>
                        <button className="desk-nav-link" type="button" onClick={logout}><LogOut size={16} />Выйти</button>
                    </> : <button type="button" className="desk-sign-in" onClick={() => { setExpandedAt(null); setAuthOpen(true); }}>Войти <ArrowUpRight size={15} /></button>}</div>
                </nav>
                {logoutError && <p className="desk-frame desk-logout-error" role="alert">Не удалось выйти. Попробуй ещё раз.</p>}
            </header>
            <AuthModal isOpen={authOpen} onClose={() => setAuthOpen(false)} onSuccess={(data) => {
                localStorage.setItem('bss_user', JSON.stringify(data));
                setUser(data);
                window.location.reload();
            }} />
        </>
    );
}
