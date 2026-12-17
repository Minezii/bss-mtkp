'use client';

import Link from 'next/link';
import Image from 'next/image';
import { usePathname } from 'next/navigation';
import {
    BookOpen, ChevronDown, CircleHelp, ClipboardCheck, FilePlus2, FolderOpen,
    LogOut, Menu, Moon, Sun, UserRound, Users, Wrench, X,
} from 'lucide-react';
import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { useTheme } from 'next-themes';
import AuthModal from './AuthModal';

const primary = [
    { name: 'Материалы', href: '/', icon: FolderOpen },
    { name: 'Ирмис', href: '/summaries', icon: BookOpen },
    { name: 'Преподаватели', href: '/teachers', icon: Users },
    { name: 'Инструменты', href: '/tools', icon: Wrench },
];
const extra = [
    { name: 'Предложить конспект', href: '/submit', icon: FilePlus2 },
    { name: 'Проверить статус', href: '/check-status', icon: ClipboardCheck },
    { name: 'Частые вопросы', href: '/faq', icon: CircleHelp },
];
const profile = { name: 'Профиль', href: '/profile', icon: UserRound };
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
    const desktopNav = useRef<HTMLElement>(null);
    const activeIndicator = useRef<HTMLSpanElement>(null);
    const mobileButton = useRef<HTMLButtonElement>(null);
    const moreButton = useRef<HTMLButtonElement>(null);
    const loginButton = useRef<HTMLButtonElement>(null);
    const open = expandedAt === path;
    const section = primary.find(item => isSelected(path, item.href))?.href
        ?? (extra.some(item => isSelected(path, item.href)) ? 'extra' : '');
    const previousPath = useRef(path);

    useLayoutEffect(() => {
        const nav = desktopNav.current;
        const indicator = activeIndicator.current;
        if (!nav || !indicator) return;
        const measure = (fromRoute = false) => {
            const target = nav.querySelector<HTMLElement>(':scope > [aria-current], .desk-more > [data-current]');
            if (!target || !nav.clientWidth) {
                nav.removeAttribute('data-has-indicator');
                nav.removeAttribute('data-indicator-slides');
                return;
            }
            const bar = nav.getBoundingClientRect();
            const item = target.getBoundingClientRect();
            const left = item.left - bar.left + 5;
            const width = Math.max(1, item.width - 10);
            const shift = `translateX(${left}px) scaleX(${width})`;
            if (indicator.style.getPropertyValue('--desk-indicator-shift') !== shift) {
                nav.toggleAttribute('data-indicator-slides', fromRoute && nav.hasAttribute('data-has-indicator'));
                indicator.style.setProperty('--desk-indicator-shift', shift);
            }
            nav.setAttribute('data-has-indicator', '');
        };
        measure(true);
        const observer = typeof ResizeObserver === 'undefined' ? null : new ResizeObserver(() => measure());
        observer?.observe(nav);
        const resize = () => measure();
        window.addEventListener('resize', resize);
        return () => {
            observer?.disconnect();
            window.removeEventListener('resize', resize);
        };
    }, [section]);

    useLayoutEffect(() => {
        const moved = previousPath.current !== path;
        previousPath.current = path;
        if (!moved || !section) return;
        const reduced = window.matchMedia('(prefers-reduced-motion: reduce)');
        const title = document.querySelector<HTMLElement>('#main-content h1');
        if (!title?.animate || reduced.matches) return;
        const motion = title.animate(
            [{ opacity: .76, transform: 'translateY(6px)' }, { opacity: 1, transform: 'none' }],
            { duration: 280, easing: 'cubic-bezier(.2,.72,.28,1)' },
        );
        const stop = () => { if (reduced.matches) motion.cancel(); };
        reduced.addEventListener?.('change', stop);
        return () => {
            reduced.removeEventListener?.('change', stop);
            motion.cancel();
        };
    }, [path, section]);

    useEffect(() => {
        try {
            const saved = JSON.parse(localStorage.getItem('bss_user') ?? 'null') as User | null;
            if (saved && (typeof saved.username === 'string' || typeof saved.displayName === 'string')) setUser(saved);
        } catch { /* Invalid cache is treated as signed out. */ }
    }, []);

    useEffect(() => {
        if (!open) return;
        function closeOutside(event: PointerEvent | FocusEvent) {
            const panel = moreButton.current?.offsetParent ? moreButton.current.parentElement : rootRef.current;
            if (event.target instanceof Node && !panel?.contains(event.target)) setExpandedAt(null);
        }
        function closeWithEscape(event: KeyboardEvent) {
            if (event.key !== 'Escape') return;
            setExpandedAt(null);
            const button = [mobileButton.current, moreButton.current].find(item => item?.offsetParent);
            button?.focus({ preventScroll: true });
        }
        document.addEventListener('pointerdown', closeOutside);
        document.addEventListener('focusin', closeOutside);
        document.addEventListener('keydown', closeWithEscape);
        return () => {
            document.removeEventListener('pointerdown', closeOutside);
            document.removeEventListener('focusin', closeOutside);
            document.removeEventListener('keydown', closeWithEscape);
        };
    }, [open]);

    function openAuth() {
        setExpandedAt(null);
        setAuthOpen(true);
    }

    function closeAuth() {
        setAuthOpen(false);
        // Wait until the modal releases focus. The mobile sign-in button is now hidden.
        requestAnimationFrame(() => {
            const button = [loginButton.current, mobileButton.current].find(item => item?.offsetParent);
            button?.focus({ preventScroll: true });
        });
    }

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

    function navLink(item: (typeof primary)[number], withIcon = true) {
        const selected = isSelected(path, item.href);
        const Icon = item.icon;
        return (
            <Link key={item.href} href={item.href} className="desk-nav-link"
                title={item === profile ? user?.displayName || user?.username : undefined}
                aria-current={selected ? (path === item.href ? 'page' : 'location') : undefined}
                onClick={event => {
                    if (open && event.currentTarget.closest('.desk-mobile-nav, .desk-more-list')) {
                        [mobileButton.current, moreButton.current].find(button => button?.offsetParent)
                            ?.focus({ preventScroll: true });
                    }
                    setExpandedAt(null);
                }}>
                {withIcon && <Icon size={17} aria-hidden="true" />}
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
                        <Image className="desk-mark" src="/brand/rocket.svg" alt="" width={34} height={34} unoptimized />
                        БСС МТКП
                    </Link>
                    <nav ref={desktopNav} className="desk-desktop-nav" aria-label="Основная навигация">
                        {primary.map(item => navLink(item, false))}
                        <div className="desk-more">
                            <button ref={moreButton} type="button" className="desk-nav-link"
                                data-current={extra.some(item => isSelected(path, item.href)) || undefined}
                                aria-expanded={open} aria-controls="desk-more-list"
                                onClick={() => setExpandedAt(open ? null : path)}>
                                Ещё <ChevronDown size={15} aria-hidden="true" />
                            </button>
                            <div id="desk-more-list" className="desk-more-list" hidden={!open}>
                                {extra.map(item => navLink(item))}
                            </div>
                        </div>
                        <span ref={activeIndicator} className="desk-active-indicator" aria-hidden="true" />
                    </nav>
                    <div className="desk-actions">
                        <button type="button" className="desk-icon desk-theme" aria-label="Переключить тему"
                            onClick={() => setTheme(resolvedTheme === 'dark' ? 'light' : 'dark')}>
                            <Moon size={19} className="desk-moon" aria-hidden="true" />
                            <Sun size={19} className="desk-sun" aria-hidden="true" />
                        </button>
                        {user ? (
                            <div className="desk-desktop-account">
                                {navLink(profile)}
                                <button type="button" className="desk-icon" aria-label="Выйти" onClick={logout}>
                                    <LogOut size={17} aria-hidden="true" />
                                </button>
                            </div>
                        ) : (
                            <button ref={loginButton} type="button" className="desk-sign-in desk-desktop-account" onClick={openAuth}>Войти</button>
                        )}
                        <button ref={mobileButton} type="button" className="desk-icon desk-mobile-trigger"
                            aria-label={open ? 'Закрыть меню' : 'Открыть меню'} aria-expanded={open}
                            aria-controls="desk-mobile-nav" onClick={() => setExpandedAt(open ? null : path)}>
                            {open ? <X size={21} aria-hidden="true" /> : <Menu size={21} aria-hidden="true" />}
                        </button>
                    </div>
                </div>
                <nav id="desk-mobile-nav" className="desk-mobile-nav" hidden={!open} aria-label="Основная навигация">
                    <div className="desk-mobile-links desk-frame">
                        {primary.map(item => navLink(item))}
                        {extra.map(item => navLink(item))}
                        <div className="desk-mobile-account">
                            {user ? (
                                <>
                                    {navLink(profile)}
                                    <button className="desk-nav-link" type="button" onClick={logout}>
                                        <LogOut size={17} aria-hidden="true" />Выйти
                                    </button>
                                </>
                            ) : <button type="button" className="desk-sign-in" onClick={openAuth}>Войти</button>}
                        </div>
                    </div>
                </nav>
                {logoutError && <p className="desk-frame desk-logout-error" role="alert">Не удалось выйти. Попробуй ещё раз.</p>}
            </header>
            <AuthModal isOpen={authOpen} onClose={closeAuth} onSuccess={(data) => {
                localStorage.setItem('bss_user', JSON.stringify(data));
                setUser(data);
                window.location.reload();
            }} />
        </>
    );
}
