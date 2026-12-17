'use client';

import DeskDialog from './DeskDialog';

import { useState, useEffect } from 'react';
import { X, MessageSquare, ThumbsUp, ThumbsDown, User, Calendar } from 'lucide-react';
import Link from 'next/link';
import StarRating from './StarRating';

interface CommentsModalProps {
    teacherId: number;
    teacherName: string;
    isOpen: boolean;
    onClose: () => void;
}

export default function CommentsModal({ teacherId, teacherName, isOpen, onClose }: CommentsModalProps) {
    return isOpen ? <TeacherComments key={teacherId} teacherId={teacherId} teacherName={teacherName} onClose={onClose} /> : null;
}

type ReviewResponse = { status: 'pending' | 'done' | 'error'; revision: number; reviews: any[] };

function TeacherComments({ teacherId, teacherName, onClose }: Omit<CommentsModalProps, 'isOpen'>) {
    const [revision, retry] = useState(0);
    const [result, setResult] = useState<ReviewResponse>({ status: 'pending', revision: 0, reviews: [] });

    useEffect(() => {
        const controller = new AbortController();
        const { signal } = controller;

        async function fetchReviews() {
            try {
                const response = await fetch(`/api/teachers/${teacherId}/reviews`, { signal });
                if (!response.ok) throw new Error();
                const data: unknown = await response.json();
                if (!Array.isArray(data)) throw new Error();
                if (!signal.aborted) setResult({ status: 'done', revision, reviews: data });
            } catch {
                if (!signal.aborted) setResult({ status: 'error', revision, reviews: [] });
            }
        }
        const start = setTimeout(() => { void fetchReviews(); }, 0);
        return () => { clearTimeout(start); controller.abort(); };
    }, [teacherId, revision]);

    const status = result.revision === revision ? result.status : 'pending';
    const reviews = status === 'done' ? result.reviews : [];

    return (
        <DeskDialog labelledBy="CommentsModal-title" className="max-w-2xl" onClose={onClose}>
            <div className="relative min-w-0 p-5 pt-9 sm:p-8 flex h-[min(42rem,82dvh)] flex-col">
                <button
                    onClick={onClose}
                    aria-label="Закрыть"
                    type="button"
                    className="absolute top-4 right-4 p-2 hover:bg-secondary rounded-full transition-colors z-10"
                >
                    <X size={20} />
                </button>

                <div className="mb-4 md:mb-6 pr-8">
                    <p className="mb-1 font-mono text-[10px] font-semibold tracking-widest text-primary">ПРЕПОДАВАТЕЛИ / ОТЗЫВЫ</p>
                    <h2 id="CommentsModal-title" className="text-xl md:text-2xl font-bold mb-1">Отзывы студентов</h2>
                    <p className="text-sm md:text-base text-muted-foreground">Преподаватель: <span className="text-foreground font-bold">{teacherName}</span></p>
                </div>

                <div className="flex-grow overflow-y-auto pr-2 space-y-4 no-scrollbar">
                    {status === 'pending' ? (
                        <div className="flex flex-col items-center justify-center py-20 text-muted-foreground">
                            <MessageSquare className="animate-pulse mb-4" size={48} />
                            <p role="status" className="font-bold uppercase tracking-widest text-xs">Загружаем отзывы…</p>
                        </div>
                    ) : status === 'error' ? (
                        <div className="space-y-3 rounded-xl border border-border p-6 text-center">
                            <p role="alert">Не удалось загрузить отзывы.</p>
                            <button type="button" className="min-h-11 rounded-lg border border-input px-4 font-semibold text-primary hover:border-primary" onClick={() => retry(value => value + 1)}>Повторить загрузку</button>
                        </div>
                    ) : reviews.length === 0 ? (
                        <div className="text-center py-20 bg-secondary/30 rounded-2xl border-2 border-dashed border-border">
                            <p className="text-muted-foreground">Отзывов пока нет. Будь первым!</p>
                        </div>
                    ) : (
                        reviews.map((review) => (
                            <div key={review.id} className="bg-secondary/40 border border-border/50 rounded-2xl p-4 md:p-6 space-y-3 md:space-y-4">
                                <div className="flex justify-between items-start gap-2">
                                    <div className="flex items-center gap-2 md:gap-3 min-w-0">
                                        <div className="w-8 h-8 md:w-10 md:h-10 bg-primary/10 rounded-full flex-shrink-0 flex items-center justify-center text-primary overflow-hidden">
                                            {review.user.avatarUrl ? (
                                                <img src={review.user.avatarUrl} alt={review.user.displayName || review.user.username} className="w-full h-full object-cover" />
                                            ) : (
                                                <User size={18} className="md:w-5 md:h-5" />
                                            )}
                                        </div>
                                        <Link href={`/profile/${review.user.username}`} className="min-w-0 group/u">
                                            <p className="font-bold text-xs md:text-sm truncate group-hover/u:text-primary transition-colors">{review.user.displayName || review.user.username}</p>
                                            <p className="text-[9px] md:text-[10px] text-muted-foreground font-bold uppercase tracking-wider truncate">{review.user.group || 'Студент'}</p>
                                        </Link>
                                    </div>
                                    <div className="flex flex-col items-end gap-1 flex-shrink-0">
                                        <StarRating rating={review.rating} size={12} />
                                        <div className="flex items-center gap-1 text-[9px] md:text-[10px] text-muted-foreground font-bold whitespace-nowrap">
                                            <Calendar size={10} className="md:w-3 md:h-3" />
                                            {new Date(review.createdAt).toLocaleDateString('ru-RU')}
                                        </div>
                                    </div>
                                </div>

                                {review.content && (
                                    <p className="text-sm leading-relaxed text-foreground/90 italic">
                                        "{review.content}"
                                    </p>
                                )}

                                <div className="grid grid-cols-2 md:grid-cols-4 gap-2 md:gap-4 p-3 bg-card/50 rounded-xl border border-border/30">
                                    <div className="flex flex-col gap-0.5">
                                        <span className="text-[9px] font-bold uppercase tracking-widest text-muted-foreground/70">Лекции</span>
                                        <StarRating rating={review.lecturesRating} size={10} />
                                    </div>
                                    <div className="flex flex-col gap-0.5">
                                        <span className="text-[9px] font-bold uppercase tracking-widest text-muted-foreground/70">Экзамены</span>
                                        <StarRating rating={review.examsRating} size={10} />
                                    </div>
                                    <div className="flex flex-col gap-0.5">
                                        <span className="text-[9px] font-bold uppercase tracking-widest text-muted-foreground/70">Понятность</span>
                                        <StarRating rating={review.clarityRating} size={10} />
                                    </div>
                                    <div className="flex flex-col gap-0.5">
                                        <span className="text-[9px] font-bold uppercase tracking-widest text-muted-foreground/70">Справедливость</span>
                                        <StarRating rating={review.fairnessRating} size={10} />
                                    </div>
                                </div>

                                <div className="flex items-center gap-4 pt-2">
                                    <div className={`flex items-center gap-1.5 text-xs font-bold uppercase tracking-widest ${review.isRecommended ? 'text-green-500' : 'text-red-500'}`}>
                                        {review.isRecommended ? (
                                            <>
                                                <ThumbsUp size={14} />
                                                <span>Рекомендую</span>
                                            </>
                                        ) : (
                                            <>
                                                <ThumbsDown size={14} />
                                                <span>Не советую</span>
                                            </>
                                        )}
                                    </div>
                                </div>
                            </div>
                        ))
                    )}
                </div>
            </div>
        </DeskDialog>
    );
}
