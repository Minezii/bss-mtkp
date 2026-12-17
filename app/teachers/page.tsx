'use client';

import Image from 'next/image';
import { useState, useEffect, useRef } from 'react';
import { ChevronDown, MessageSquare, Search, Star } from 'lucide-react';
import type { Teacher } from '@prisma/client';
import ReviewModal from '@/components/ReviewModal';
import CommentsModal from '@/components/CommentsModal';
import AuthModal from '@/components/AuthModal';

const formatRating = new Intl.NumberFormat('ru-RU', { minimumFractionDigits: 1, maximumFractionDigits: 1 });
const criteria = [
    ['lecturesRating', 'Строгость на парах'],
    ['examsRating', 'Строгость на сессии'],
    ['clarityRating', 'Понятность'],
    ['fairnessRating', 'Справедливость'],
] as const;

type TeacherAction = (teacher: Teacher, trigger: HTMLButtonElement) => void;

function TeacherRow({ teacher, onComments, onRate }: {
    teacher: Teacher;
    onComments: TeacherAction;
    onRate: TeacherAction;
}) {
    const [expanded, setExpanded] = useState(false);
    const { id, name, imageUrl, subjects, reviewsCount, overallRating } = teacher;
    const initials = name.trim().split(/\s+/).slice(0, 2).map(part => part[0]).join('').toUpperCase();
    const topRated = reviewsCount > 0 && overallRating >= 4.5;
    const detailsId = `rating-details-${id}`;

    return (
        <li className="px-3 py-4 sm:px-5 md:py-5">
            <div className="grid items-center gap-3 md:grid-cols-[minmax(0,1fr)_auto] md:gap-6">
                <div className="flex min-w-0 items-center gap-3 sm:gap-4">
                    <div className="relative grid size-11 shrink-0 place-items-center overflow-hidden rounded-md bg-accent font-serif text-lg font-bold text-accent-foreground sm:size-13">
                        <span aria-hidden>{initials}</span>
                        {imageUrl && (
                            <Image key={imageUrl} src={imageUrl} width={52} height={52} alt="" unoptimized
                                className="absolute inset-0 size-full bg-accent object-cover"
                                onError={event => { event.currentTarget.hidden = true; }} />
                        )}
                    </div>
                    <div className="min-w-0 [overflow-wrap:anywhere]">
                        <h2 className="text-base leading-snug font-semibold sm:text-lg">{name}</h2>
                        {(subjects || topRated) && (
                            <p className="mt-1 text-sm text-muted-foreground">
                                {subjects?.split(',').map(s => s.trim()).join(', ')}
                                {topRated && <span className="font-semibold text-primary">{subjects && ' · '}Топ</span>}
                            </p>
                        )}
                    </div>
                </div>

                <div className="flex flex-wrap items-center justify-between gap-1.5 sm:gap-4 md:justify-end">
                    {reviewsCount > 0 ? (
                        <button
                            type="button"
                            className="inline-flex min-h-11 cursor-pointer items-center justify-center gap-1 rounded-md font-semibold tabular-nums hover:bg-muted sm:min-w-24"
                            aria-label={`Общий рейтинг: ${formatRating.format(overallRating)} из 5. Оценки по критериям: ${name}`}
                            aria-expanded={expanded}
                            aria-controls={detailsId}
                            onClick={() => setExpanded(open => !open)}
                        >
                            <Star size={16} aria-hidden className="fill-current text-[#a6650a] dark:text-[#f3c469]" />
                            {formatRating.format(overallRating)}
                            <ChevronDown size={16} aria-hidden className={expanded ? 'rotate-180' : ''} />
                        </button>
                    ) : (
                        <span className="text-xs text-muted-foreground sm:min-w-24 sm:text-center sm:text-sm">Нет оценок</span>
                    )}
                    <button
                        type="button"
                        onClick={event => onComments(teacher, event.currentTarget)}
                        aria-label={`Отзывы: ${name}, всего ${reviewsCount}`}
                        className="inline-flex min-h-11 cursor-pointer items-center justify-center gap-1.5 rounded-md text-sm font-semibold text-primary hover:underline sm:min-w-28"
                    >
                        <MessageSquare size={16} aria-hidden className="hidden min-[360px]:block" />
                        Отзывы <span className="tabular-nums">{reviewsCount}</span>
                    </button>
                    <button
                        type="button"
                        onClick={event => onRate(teacher, event.currentTarget)}
                        aria-label={`Оценить: ${name}`}
                        className="min-h-11 cursor-pointer rounded-md border border-primary px-2.5 text-sm font-semibold text-primary hover:bg-primary hover:text-primary-foreground sm:px-5"
                    >
                        Оценить
                    </button>
                </div>
            </div>

            {reviewsCount > 0 && (
                <dl hidden={!expanded} id={detailsId} className="mt-3 grid gap-x-6 gap-y-2 border-t border-border pt-3 text-sm sm:grid-cols-2 lg:grid-cols-4">
                    {criteria.map(([key, label]) => (
                        <div key={key} className="flex justify-between gap-2">
                            <dt className="text-muted-foreground">{label}</dt>
                            <dd className="shrink-0 font-semibold tabular-nums">{formatRating.format(teacher[key])} / 5</dd>
                        </div>
                    ))}
                </dl>
            )}
        </li>
    );
}

export default function TeachersPage() {
    const [teachers, setTeachers] = useState<Teacher[]>([]);
    const [loading, setLoading] = useState(true);
    const [loadError, setLoadError] = useState(false);
    const [searchQuery, setSearchQuery] = useState('');

    const [user, setUser] = useState<{ id?: number } | null>(null);
    const [selectedTeacher, setSelectedTeacher] = useState<Teacher | null>(null);
    const [isReviewModalOpen, setIsReviewModalOpen] = useState(false);
    const [isCommentsModalOpen, setIsCommentsModalOpen] = useState(false);
    const [isAuthModalOpen, setIsAuthModalOpen] = useState(false);
    const reviewTrigger = useRef<HTMLButtonElement>(null);
    const commentsTrigger = useRef<HTMLButtonElement>(null);
    const teachersHeading = useRef<HTMLHeadingElement>(null);

    const fetchTeachers = async () => {
        setLoading(true);
        setLoadError(false);
        try {
            const res = await fetch('/api/teachers');
            if (!res.ok) throw new Error("teachers");
            const data = await res.json();
            if (!Array.isArray(data)) throw new Error("teachers");
            setTeachers(data);
        } catch {
            setLoadError(true);
        } finally {
            setLoading(false);
        }
    };

    useEffect(() => {
        fetchTeachers();
        try {
            const savedUser = localStorage.getItem('bss_user');
            if (savedUser) setUser(JSON.parse(savedUser));
        } catch { /* Invalid cache is treated as signed out. */ }
    }, []);

    const handleRateClick = (teacher: Teacher, trigger: HTMLButtonElement) => {
        reviewTrigger.current = trigger;
        if (!user) {
            setIsAuthModalOpen(true);
        } else {
            setSelectedTeacher(teacher);
            setIsReviewModalOpen(true);
        }
    };

    const closeRatingDialog = () => {
        setIsAuthModalOpen(false);
        setIsReviewModalOpen(false);
        requestAnimationFrame(() => {
            const trigger = reviewTrigger.current;
            if (trigger?.isConnected) trigger.focus();
            else teachersHeading.current?.focus();
        });
    };

    const handleCommentsClick = (teacher: Teacher, trigger: HTMLButtonElement) => {
        commentsTrigger.current = trigger;
        setSelectedTeacher(teacher);
        setIsCommentsModalOpen(true);
    };

    const closeComments = () => {
        setIsCommentsModalOpen(false);
        requestAnimationFrame(() => {
            const trigger = commentsTrigger.current;
            if (trigger?.isConnected) trigger.focus();
            else teachersHeading.current?.focus();
        });
    };

    const query = searchQuery.trim().toLowerCase();
    const filteredTeachers = teachers.filter(teacher =>
        teacher.name.toLowerCase().includes(query) || teacher.subjects.toLowerCase().includes(query)
    );

    return (
        <div className="space-y-5 md:space-y-7">
            <header className="grid items-end gap-4 md:grid-cols-2 lg:grid-cols-[1fr_28rem]">
                <div>
                    <p className="desk-eyebrow mb-1" aria-live="polite">
                        Справочник
                        {!loading && !loadError && <span><span aria-hidden> · </span><span className="sr-only"> Найдено: </span>{filteredTeachers.length}</span>}
                    </p>
                    <h1 ref={teachersHeading} tabIndex={-1} className="text-3xl leading-tight font-semibold tracking-tight min-[375px]:text-4xl lg:text-5xl">
                        Преподаватели
                    </h1>
                </div>
                <div className="relative min-w-0">
                    <Search aria-hidden className="pointer-events-none absolute top-1/2 left-4 -translate-y-1/2 text-muted-foreground" size={20} />
                    <input
                        type="search"
                        aria-label="Поиск по имени или предмету"
                        placeholder="Имя или предмет"
                        value={searchQuery}
                        onChange={event => setSearchQuery(event.target.value)}
                        className="min-h-12 w-full rounded-lg border border-input bg-card pr-4 pl-12 focus:border-primary"
                    />
                </div>
            </header>

            <div className="rounded-lg border border-border bg-card">
                {loading ? (
                    <div className="p-5 text-muted-foreground" role="status">
                        <p className="text-sm">Загружаем преподавателей…</p>
                        <div aria-hidden className="mt-4 h-6 w-2/3 rounded bg-muted" />
                        <div aria-hidden className="mt-3 h-4 w-1/3 rounded bg-muted" />
                    </div>
                ) : loadError ? (
                    <div className="flex flex-wrap items-center justify-between gap-2 px-4 py-3 text-sm" role="status">
                        <p>Не удалось загрузить список преподавателей.</p>
                        <button className="min-h-11 cursor-pointer font-semibold text-primary underline" onClick={fetchTeachers} type="button">Повторить</button>
                    </div>
                ) : filteredTeachers.length === 0 ? (
                    <p className="p-5 text-muted-foreground" role="status">
                        {teachers.length ? 'Никого не нашли. Проверь имя или название предмета.' : 'В справочнике пока нет преподавателей.'}
                    </p>
                ) : (
                    <ul className="divide-y divide-border">
                        {filteredTeachers.map(teacher => (
                            <TeacherRow key={teacher.id} teacher={teacher} onComments={handleCommentsClick} onRate={handleRateClick} />
                        ))}
                    </ul>
                )}
            </div>

            {selectedTeacher && (
                <>
                    <ReviewModal
                        teacherId={selectedTeacher.id}
                        teacherName={selectedTeacher.name}
                        isOpen={isReviewModalOpen}
                        onClose={closeRatingDialog}
                        onSuccess={fetchTeachers}
                        user={user}
                    />
                    <CommentsModal
                        teacherId={selectedTeacher.id}
                        teacherName={selectedTeacher.name}
                        isOpen={isCommentsModalOpen}
                        onClose={closeComments}
                    />
                </>
            )}

            <AuthModal
                isOpen={isAuthModalOpen}
                onClose={closeRatingDialog}
                onSuccess={(userData) => {
                    setUser(userData);
                    // Force a hard reload to ensure all cookies are picked up by potential server components/middleware
                    window.location.href = window.location.href;
                }}
            />
        </div>
    );
}
