'use client';

import DeskDialog from './DeskDialog';
import LegalLinks from './LegalLinks';

import { useState, useEffect, useLayoutEffect, useRef, type FormEvent, type ReactElement } from 'react';
import { Star, X, ThumbsUp, ThumbsDown } from 'lucide-react';

interface ReviewModalProps {
    teacherId: number;
    teacherName: string;
    isOpen: boolean;
    onClose: () => void;
    onSuccess: () => void;
    user: any;
}

function RatingField({ name, label, value, onChange }: { name: string; label: string; value: number; onChange: (value: number) => void }) {
    return (
        <fieldset className="min-w-0">
            <legend className="mb-1 text-sm font-bold">{label}</legend>
            <div className="flex flex-wrap gap-1">
                {[1, 2, 3, 4, 5].map(score => (
                    <label key={score} className="cursor-pointer">
                        <input type="radio" name={name} value={score} checked={value === score} onChange={() => onChange(score)} className="peer sr-only" aria-label={`${score} из 5`} />
                        <span className="grid size-10 place-items-center rounded-lg border border-border peer-checked:border-primary peer-checked:bg-accent peer-focus-visible:outline-2 peer-focus-visible:outline-primary sm:size-9">
                            <Star size={18} aria-hidden="true" className={score <= value ? 'fill-primary text-primary' : 'text-muted-foreground'} />
                        </span>
                    </label>
                ))}
            </div>
        </fieldset>
    );
}

type ActiveReviewProps = Omit<ReviewModalProps, 'isOpen' | 'user'> & { userId: number | null };
type ExistingReview = {
    userId: number;
    lecturesRating: number;
    examsRating: number;
    clarityRating: number;
    fairnessRating: number;
    content: string | null;
    isRecommended: boolean;
};

export default function ReviewModal({ isOpen, user, ...props }: ReviewModalProps): ReactElement | null {
    if (!isOpen) return null;
    const userId = typeof user?.id === 'number' && Number.isSafeInteger(user.id) && user.id > 0 ? user.id : null;
    // A different teacher or account gets a fresh editor, even if the dialog remains open.
    return <ReviewEditor key={`${props.teacherId}:${userId ?? 'anonymous'}`} userId={userId} {...props} />;
}

function ReviewEditor({ teacherId, teacherName, onClose, onSuccess, userId }: ActiveReviewProps): ReactElement {
    const [ratings, setRatings] = useState({
        lectures: 0,
        exams: 0,
        clarity: 0,
        fairness: 0
    });
    const [content, setContent] = useState('');
    const [isRecommended, setIsRecommended] = useState(true);
    const [loading, setLoading] = useState(false);
    const [error, setError] = useState('');
    const [isEditing, setIsEditing] = useState(false);

    const [reviewState, setReviewState] = useState<'pending' | 'ready' | 'error'>('pending');
    const [attempt, setAttempt] = useState(0);
    const activeLoad = useRef<AbortController | null>(null);
    const activeSave = useRef<AbortController | null>(null);

    useLayoutEffect(() => () => {
        activeLoad.current?.abort();
        activeSave.current?.abort();
        activeLoad.current = null;
        activeSave.current = null;
    }, []);

    useEffect(() => {
        if (userId === null) return;
        const controller = new AbortController();
        activeLoad.current = controller;
        const current = () => activeLoad.current === controller && !controller.signal.aborted;

        async function load() {
            try {
                const res = await fetch(`/api/teachers/${teacherId}/reviews`, { signal: controller.signal, cache: 'no-store' });
                if (!current()) return;
                if (!res.ok) throw new Error();
                const reviews: unknown = await res.json();
                if (!current()) return;
                if (!Array.isArray(reviews)) throw new Error();
                const myReview = reviews.find((row: ExistingReview | null) => row?.userId === userId);
                if (myReview) {
                    setRatings({
                        lectures: myReview.lecturesRating,
                        exams: myReview.examsRating,
                        clarity: myReview.clarityRating,
                        fairness: myReview.fairnessRating,
                    });
                    setContent(myReview.content || '');
                    setIsRecommended(myReview.isRecommended);
                    setIsEditing(true);
                }
                setReviewState('ready');
            } catch {
                if (current()) setReviewState('error');
            } finally {
                if (current()) activeLoad.current = null;
            }
        }

        // Skip the development effect replay before starting HTTP.
        const timer = setTimeout(() => { void load(); }, 0);
        return () => {
            clearTimeout(timer);
            controller.abort();
            if (activeLoad.current === controller) activeLoad.current = null;
        };
    }, [attempt, teacherId, userId]);

    const close = () => {
        if (activeSave.current) return;
        activeLoad.current?.abort();
        activeLoad.current = null;
        onClose();
    };

    const retry = () => {
        if (reviewState !== 'error' || activeLoad.current) return;
        setReviewState('pending');
        setAttempt(previous => previous + 1);
    };

    const handleSubmit = async (e: FormEvent<HTMLFormElement>) => {
        e.preventDefault();
        if (activeSave.current || reviewState !== 'ready' || userId === null) return;
        if (Object.values(ratings).some(r => r === 0)) {
            setError('Пожалуйста, оцените по всем критериям');
            return;
        }

        const controller = new AbortController();
        activeSave.current = controller;
        const current = () => activeSave.current === controller && !controller.signal.aborted;
        setLoading(true);
        setError('');

        try {
            const res = await fetch(`/api/teachers/${teacherId}/reviews`, {
                method: 'POST',
                signal: controller.signal,
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({
                    content,
                    lecturesRating: ratings.lectures,
                    examsRating: ratings.exams,
                    clarityRating: ratings.clarity,
                    fairnessRating: ratings.fairness,
                    isRecommended
                })
            });

            if (!current()) return;
            if (res.ok) {
                onSuccess();
                onClose();
            } else {
                const data = await res.json();
                if (current()) setError(data.error || 'Ошибка при отправке');
            }
        } catch {
            if (current()) setError('Ошибка сети');
        } finally {
            if (current()) {
                activeSave.current = null;
                setLoading(false);
            }
        }
    };

    return (
        <DeskDialog labelledBy="ReviewModal-title" className="max-w-xl" onClose={close}>
            <div className="relative min-w-0 p-5 pt-9 sm:p-8">
                <button
                    onClick={close}
                    aria-label="Закрыть"
                    disabled={loading}
                    type="button"
                    className="absolute top-4 right-4 min-h-11 min-w-11 hover:bg-secondary rounded-full transition-colors"
                >
                    <X size={20} />
                </button>

                <p className="mb-1 font-mono text-[10px] font-semibold tracking-widest text-primary">ПРЕПОДАВАТЕЛИ / ОЦЕНКА</p>
                <h2 id="ReviewModal-title" className="text-xl md:text-2xl font-bold mb-2">Оставить отзыв</h2>
                <p className="text-muted-foreground text-sm md:text-base mb-6 md:mb-8">Преподаватель: <span className="text-foreground font-bold">{teacherName}</span></p>

                {userId === null ? (
                    <p role="alert" className="text-sm text-destructive">Чтобы оставить отзыв, войди в аккаунт.</p>
                ) : reviewState === 'pending' ? (
                    <p role="status" className="text-sm text-muted-foreground">Проверяем, оставлял ли ты отзыв…</p>
                ) : reviewState === 'error' ? (
                    <div className="space-y-3">
                        <p role="alert" className="text-sm text-destructive">Не удалось проверить существующий отзыв. Попробуй ещё раз.</p>
                        <button type="button" onClick={retry} className="min-h-11 rounded-lg border border-border px-4 font-medium hover:bg-secondary">Повторить проверку</button>
                    </div>
                ) : <form onSubmit={handleSubmit} aria-busy={loading} className="space-y-6 md:space-y-8">
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 md:gap-6">
                        <RatingField
                            name="lectures"
                            label="Строгость на парах"
                            value={ratings.lectures}
                            onChange={(v) => setRatings(previous => ({ ...previous, lectures: v }))}
                        />
                        <RatingField
                            name="exams"
                            label="Строгость на сессии"
                            value={ratings.exams}
                            onChange={(v) => setRatings(previous => ({ ...previous, exams: v }))}
                        />
                        <RatingField
                            name="clarity"
                            label="Понятность"
                            value={ratings.clarity}
                            onChange={(v) => setRatings(previous => ({ ...previous, clarity: v }))}
                        />
                        <RatingField
                            name="fairness"
                            label="Справедливость"
                            value={ratings.fairness}
                            onChange={(v) => setRatings(previous => ({ ...previous, fairness: v }))}
                        />
                    </div>

                    <div className="space-y-3">
                        <p id="review-recommendation" className="text-sm font-bold">Вы рекомендуете этого преподавателя?</p>
                        <div className="flex gap-4" role="group" aria-labelledby="review-recommendation">
                            <button
                                type="button"
                                onClick={() => setIsRecommended(true)}
                                aria-pressed={isRecommended}
                                className={`flex-1 flex items-center justify-center gap-2 py-3 rounded-2xl font-bold transition-all border-2 ${isRecommended
                                    ? 'bg-green-500/10 border-green-500 text-green-500'
                                    : 'bg-secondary border-transparent text-muted-foreground'
                                    }`}
                            >
                                <ThumbsUp size={20} /> Да
                            </button>
                            <button
                                type="button"
                                onClick={() => setIsRecommended(false)}
                                aria-pressed={!isRecommended}
                                className={`flex-1 flex items-center justify-center gap-2 py-3 rounded-2xl font-bold transition-all border-2 ${!isRecommended
                                    ? 'bg-red-500/10 border-red-500 text-red-500'
                                    : 'bg-secondary border-transparent text-muted-foreground'
                                    }`}
                            >
                                <ThumbsDown size={20} /> Нет
                            </button>
                        </div>
                    </div>

                    <div className="space-y-3">
                        <label htmlFor="review-comment" className="text-sm font-bold">Ваш комментарий (по желанию)</label>
                        <textarea
                            id="review-comment"
                            value={content}
                            onChange={(e) => setContent(e.target.value)}
                            className="w-full bg-secondary border-none rounded-2xl p-4 min-h-[120px] focus:ring-2 focus:ring-primary outline-none transition-all resize-none"
                            placeholder="Напишите, что вы думаете об этом преподавателе..."
                        />
                    </div>

                    <div className="text-sm text-muted-foreground"><p>Отзыв и имя автора могут быть видны другим посетителям. Не указывай чужие личные данные.</p><LegalLinks newTab /></div>
                    {error && (
                        <p role="alert" className="text-destructive text-sm font-bold text-center">{error}</p>
                    )}

                    <button
                        disabled={loading}
                        className="w-full bg-primary text-primary-foreground font-bold py-4 rounded-2xl hover:opacity-90 transition-opacity active:scale-95 disabled:opacity-50  "
                    >
                        {loading ? 'Отправка...' : (isEditing ? 'Изменить отзыв' : 'Опубликовать')}
                    </button>
                </form>}
            </div>
        </DeskDialog>
    );
}
