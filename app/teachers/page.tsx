'use client';

import { useState, useEffect, useRef } from 'react';
import { Search, Star, MessageSquare, Filter, User, ThumbsUp } from 'lucide-react';
import { useRouter } from 'next/navigation';
import StarRating from '@/components/StarRating';
import ReviewModal from '@/components/ReviewModal';
import CommentsModal from '@/components/CommentsModal';
import AuthModal from '@/components/AuthModal';


const RatingBar = ({ label, value }: { label: string; value: number }) => (
    <div className="space-y-1.5">
        <div className="flex justify-between items-end gap-x-4 text-[10px] md:text-xs font-bold text-muted-foreground uppercase tracking-wider">
            <span className="leading-tight shrink">{label}</span>
            <span className="text-foreground whitespace-nowrap mb-[1px]">{value.toFixed(1)} / 5</span>
        </div>
        <div className="h-1.5 w-full bg-secondary rounded-full overflow-hidden">
            <div
                className="h-full bg-primary rounded-full transition-all duration-500 shadow-[0_0_10px_rgba(var(--primary),0.3)]"
                style={{ width: `${(value / 5) * 100}%` }}
            />
        </div>
    </div>
);

export default function TeachersPage() {
    const router = useRouter();
    const [teachers, setTeachers] = useState<any[]>([]);
    const [loading, setLoading] = useState(true);
    const [loadError, setLoadError] = useState(false);
    const [searchQuery, setSearchQuery] = useState('');

    const [user, setUser] = useState<any>(null);
    const [selectedTeacher, setSelectedTeacher] = useState<any>(null);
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

    const handleRateClick = (teacher: any, trigger: HTMLButtonElement) => {
        if (!user) {
            setIsAuthModalOpen(true);
        } else {
            reviewTrigger.current = trigger;
            setSelectedTeacher(teacher);
            setIsReviewModalOpen(true);
        }
    };

    const closeReview = () => {
        setIsReviewModalOpen(false);
        requestAnimationFrame(() => {
            const trigger = reviewTrigger.current;
            if (trigger?.isConnected) trigger.focus();
            else teachersHeading.current?.focus();
        });
    };

    const handleCommentsClick = (teacher: any, trigger: HTMLButtonElement) => {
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

    const filteredTeachers = teachers.filter((t: any) => {
        const matchesSearch = t.name.toLowerCase().includes(searchQuery.toLowerCase()) ||
            t.subjects.toLowerCase().includes(searchQuery.toLowerCase());
        return matchesSearch;
    });

    return (
        <div className="space-y-5 md:space-y-7">
            <header className="space-y-2 border-b border-border pb-4 md:pb-6">
                <p className="text-xs font-bold uppercase tracking-widest text-primary">БСС МТКП / Справочник</p>
                <h1 ref={teachersHeading} tabIndex={-1} className="text-3xl sm:text-5xl font-semibold tracking-tight">Преподаватели</h1>
                <p className="text-muted-foreground text-lg max-w-2xl">
                    Найди преподавателя по имени или предмету и почитай отзывы.
                </p>
            </header>

            <div className="flex items-center">
                <div className="relative w-full md:max-w-md">
                    <Search className="absolute left-4 top-1/2 -translate-y-1/2 text-muted-foreground" size={20} />
                    <input
                        type="text"
                        aria-label="Поиск по имени или предмету"
                        placeholder="Имя или предмет"
                        value={searchQuery}
                        onChange={(e) => setSearchQuery(e.target.value)}
                        className="w-full bg-card border border-input rounded-xl py-3 pl-12 pr-4 focus:ring-2 focus:ring-primary outline-none transition-all shadow-sm"
                    />
                </div>

            </div>

            <div className="grid grid-cols-1 xl:grid-cols-2 gap-6 md:gap-8">
                {loading ? (
                    <div className="col-span-full rounded-xl border border-border bg-card p-5 text-muted-foreground" role="status">
                        <p className="text-sm">Загружаем преподавателей…</p>
                        <div aria-hidden className="mt-4 h-6 w-2/3 rounded bg-muted" />
                        <div aria-hidden className="mt-3 h-4 w-1/3 rounded bg-muted" />
                    </div>
                ) : loadError ? (
                    <div className="col-span-full flex flex-wrap items-center justify-between gap-2 rounded-xl border border-border bg-card px-4 py-3 text-sm" role="status">
                        <p>Не удалось загрузить список преподавателей.</p>
                        <button className="min-h-11 font-bold text-primary underline" onClick={fetchTeachers} type="button">Повторить</button>
                    </div>
                ) : (
                    filteredTeachers.map((teacher) => (
                        <div
                            key={teacher.id}
                            className="bg-card border border-border rounded-xl p-5 md:p-8 transition-all relative overflow-hidden group"
                        >
                            <div className="flex flex-col sm:flex-row gap-6 relative z-10">
                                <div className="flex-shrink-0 flex justify-center sm:block">
                                    <div className="w-24 h-24 md:w-32 md:h-32 bg-secondary rounded-xl flex items-center justify-center text-muted-foreground group-hover:bg-primary/5 transition-colors overflow-hidden border border-border">
                                        {teacher.imageUrl ? (
                                            <img src={teacher.imageUrl} alt={teacher.name} className="w-full h-full object-cover" />
                                        ) : (
                                            <User size={48} />
                                        )}
                                    </div>
                                </div>

                                <div className="flex-grow space-y-4">
                                    <div className="text-center sm:text-left">
                                        <h2 className="text-xl md:text-2xl font-bold group-hover:text-primary transition-colors">{teacher.name}</h2>
                                    </div>

                                    <div className="flex flex-wrap gap-2 justify-center sm:justify-start">
                                        {teacher.subjects && teacher.subjects.split(',').map((subject: string) => (
                                            <span key={subject} className="px-2.5 py-1 bg-muted rounded-lg text-[10px] md:text-xs font-bold uppercase tracking-tight">
                                                {subject.trim()}
                                            </span>
                                        ))}
                                    </div>

                                    {teacher.reviewsCount > 0 && (
                                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-x-8 gap-y-4 pt-4 border-t border-border/50">
                                        <RatingBar label="Строгость на парах" value={teacher.lecturesRating} />
                                        <RatingBar label="Строгость на сессии" value={teacher.examsRating} />
                                        <RatingBar label="Понятность" value={teacher.clarityRating} />
                                        <RatingBar label="Справедливость" value={teacher.fairnessRating} />
                                    </div>

                                    )}

                                    <div className="flex flex-wrap gap-3 items-center justify-between pt-4">
                                        {teacher.reviewsCount > 0 ? (
                                        <div className="flex flex-col gap-1">
                                            <div className="flex items-center gap-2">
                                                <StarRating rating={Math.round(teacher.overallRating)} size={18} />
                                                <span className="text-lg font-black">{teacher.overallRating.toFixed(1)}</span>
                                            </div>
                                            <span className="text-xs text-muted-foreground font-bold uppercase">Общий рейтинг</span>
                                        </div>

                                        ) : <p className="text-sm text-muted-foreground">Пока нет отзывов</p>}

                                        <div className="flex items-center gap-2">
                                            <button
                                                onClick={(event) => handleCommentsClick(teacher, event.currentTarget)}
                                                aria-label={`Отзывы: ${teacher.name}, всего ${teacher.reviewsCount}`}
                                                className="flex min-h-11 items-center gap-1.5 px-3 py-1.5 bg-secondary rounded-xl text-muted-foreground text-sm font-bold hover:bg-secondary/80 transition-colors "
                                            >
                                                <MessageSquare size={16} />
                                                {teacher.reviewsCount}
                                            </button>
                                            <button
                                                onClick={(event) => handleRateClick(teacher, event.currentTarget)}
                                                aria-label={`Оценить: ${teacher.name}`}
                                                className="min-h-11 bg-primary text-primary-foreground px-6 py-2.5 rounded-xl font-bold text-sm hover:opacity-90 transition-all   "
                                            >
                                                Оценить
                                            </button>
                                        </div>
                                    </div>
                                </div>
                            </div>

                            {teacher.reviewsCount > 0 && teacher.overallRating >= 4.5 && (
                                <div className="flex justify-end pt-4">
                                    <div className="bg-primary/10 text-primary px-5 py-2 rounded-bl-lg font-black text-[10px] uppercase tracking-widest  flex items-center gap-1.5 border-l border-b border-white/20">
                                        <Star size={12} fill="currentColor" />
                                        ТОП
                                    </div>
                                </div>
                            )}
                        </div>
                    ))
                )}
            </div>

            {!loading && !loadError && filteredTeachers.length === 0 && (
                <div className="text-center py-24 bg-secondary/50 rounded-xl border-2 border-dashed border-border">
                    <p className="text-muted-foreground text-lg">Преподаватель не найден. Попробуйте уточнить поиск.</p>
                </div>
            )}

            {selectedTeacher && (
                <>
                    <ReviewModal
                        teacherId={selectedTeacher.id}
                        teacherName={selectedTeacher.name}
                        isOpen={isReviewModalOpen}
                        onClose={closeReview}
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
                onClose={() => setIsAuthModalOpen(false)}
                onSuccess={(userData) => {
                    setUser(userData);
                    // Force a hard reload to ensure all cookies are picked up by potential server components/middleware
                    window.location.href = window.location.href;
                }}
            />
        </div>
    );
}
