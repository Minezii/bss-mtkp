'use client';

import DeskDialog from './DeskDialog';
import LegalLinks from './LegalLinks';

import { useState, useEffect, useLayoutEffect, useRef, type FormEvent, type ReactElement, type Ref } from 'react';
import { ChevronDown, Star, X } from 'lucide-react';
import { criteriaFromOverall, overallFromCriteria, reviewScoreChoices, type ReviewCriteria } from '@/lib/reviewRatingDraft';

interface ReviewModalProps {
    teacherId: number;
    teacherName: string;
    isOpen: boolean;
    onClose: () => void;
    onSuccess: () => void;
    user: { id?: number } | null;
}

const criteriaFields = [
    ['lectures', 'Строгость на парах'],
    ['exams', 'Строгость на сессии'],
    ['clarity', 'Понятность'],
    ['fairness', 'Справедливость'],
] as const;
const formatScore = new Intl.NumberFormat('ru-RU');

function RatingField({ name, label, value, onChange, prominent, disabled, hintId, firstInput }: {
    name: string;
    label: string;
    value: number | null;
    onChange: (value: number) => void;
    prominent?: boolean;
    disabled: boolean;
    hintId?: string;
    firstInput?: Ref<HTMLInputElement>;
}) {
    return (
        <fieldset className="min-w-0" disabled={disabled} aria-describedby={hintId}>
            <legend className={prominent ? 'mb-2 font-semibold' : 'mb-1 text-sm font-semibold'}>{label}</legend>
            <div className="flex flex-wrap gap-1">
                {reviewScoreChoices.map(score => (
                    <label key={score} className={disabled ? undefined : 'cursor-pointer'}>
                        <input
                            type="radio"
                            name={name}
                            ref={score === 1 ? firstInput : undefined}
                            value={score}
                            checked={value === score}
                            onChange={() => onChange(score)}
                            className="peer sr-only"
                            aria-label={`${score} из 5`}
                        />
                        <span className="grid size-11 place-items-center rounded-lg border border-input peer-checked:border-primary peer-checked:bg-accent peer-focus-visible:outline-2 peer-focus-visible:outline-offset-2 peer-focus-visible:outline-primary">
                            <Star size={prominent ? 21 : 18} aria-hidden="true" className={value !== null && score <= value ? 'fill-primary text-primary' : 'text-muted-foreground'} />
                        </span>
                    </label>
                ))}
            </div>
            {value !== null && !reviewScoreChoices.some(score => score === value) && (
                <p className="mt-1 text-xs text-muted-foreground">Сохранено: {formatScore.format(value)} из 5</p>
            )}
        </fieldset>
    );
}

type ActiveReviewProps = Omit<ReviewModalProps, 'isOpen' | 'user'> & { userId: number | null };
type ExistingReview = {
    userId: number;
    rating?: number;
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
    const [scores, setScores] = useState<{ criteria: ReviewCriteria; overall: number } | null>(null);
    const firstRating = useRef<HTMLInputElement>(null);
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
                    const criteria = {
                        lectures: myReview.lecturesRating,
                        exams: myReview.examsRating,
                        clarity: myReview.clarityRating,
                        fairness: myReview.fairnessRating,
                    };
                    // Loading an existing review must not translate its saved fields from the total.
                    setScores({
                        criteria,
                        overall: typeof myReview.rating === 'number' ? myReview.rating : overallFromCriteria(criteria),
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
        if (!scores) {
            setError('Выбери общую оценку.');
            firstRating.current?.focus();
            return;
        }
        const { criteria } = scores;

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
                    lecturesRating: criteria.lectures,
                    examsRating: criteria.exams,
                    clarityRating: criteria.clarity,
                    fairnessRating: criteria.fairness,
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
                    className="absolute top-4 right-4 grid size-11 place-items-center rounded-lg border border-border hover:bg-secondary disabled:opacity-50"
                >
                    <X size={20} aria-hidden />
                </button>

                <div className="mb-5 pr-12 [overflow-wrap:anywhere]">
                    <p className="desk-eyebrow">Преподаватели</p>
                    <h2 id="ReviewModal-title" className="mt-1 font-serif text-2xl leading-tight font-bold sm:text-3xl">
                        {isEditing ? 'Изменить отзыв' : 'Оставить отзыв'}
                    </h2>
                    <p className="mt-2 text-sm text-muted-foreground">{teacherName}</p>
                </div>

                {userId === null ? (
                    <p role="alert" className="text-sm text-destructive">Чтобы оставить отзыв, войди в аккаунт.</p>
                ) : reviewState === 'pending' ? (
                    <p role="status" className="text-sm text-muted-foreground">Проверяем, оставлял ли ты отзыв…</p>
                ) : reviewState === 'error' ? (
                    <div className="space-y-3">
                        <p role="alert" className="text-sm text-destructive">Не удалось проверить существующий отзыв. Попробуй ещё раз.</p>
                        <button type="button" onClick={retry} className="min-h-11 rounded-lg border border-border px-4 font-medium hover:bg-secondary">Повторить проверку</button>
                    </div>
                ) : <form onSubmit={handleSubmit} aria-busy={loading} className="space-y-4 sm:space-y-5">
                    <div className="space-y-2">
                        <RatingField
                            name="overall"
                            label="Общая оценка"
                            value={scores?.overall ?? null}
                            prominent
                            disabled={loading}
                            hintId="review-overall-hint"
                            firstInput={firstRating}
                            onChange={overall => {
                                // Only an explicit overall change replaces the four criteria.
                                setScores({ criteria: criteriaFromOverall(overall), overall });
                                setError('');
                            }}
                        />
                        <p id="review-overall-hint" className="text-xs leading-relaxed text-muted-foreground">
                            {isEditing
                                ? 'Если выбрать другую общую оценку, оценки по всем критериям изменятся.'
                                : 'Общая оценка заполняет оценки по критериям. Их можно изменить в деталях.'}
                        </p>
                    </div>

                    <div className="grid gap-1.5">
                        <label htmlFor="review-comment" className="text-sm font-semibold">Комментарий <span className="font-normal text-muted-foreground">(по желанию)</span></label>
                        <textarea
                            id="review-comment"
                            value={content}
                            disabled={loading}
                            onChange={event => setContent(event.target.value)}
                            className="min-h-20 w-full min-w-0 resize-y rounded-lg border border-input bg-background px-3 py-2"
                            placeholder="Что стоит знать о преподавателе?"
                        />
                    </div>

                    <details className="group border-y border-border">
                        <summary className="flex min-h-11 cursor-pointer list-none flex-wrap items-center justify-between gap-x-3 gap-y-1 py-2 text-sm font-semibold text-primary [&::-webkit-details-marker]:hidden">
                            <span className="inline-flex items-center gap-2">
                                <ChevronDown size={17} aria-hidden className="shrink-0 group-open:rotate-180" />
                                Детали
                            </span>
                            <span className="text-xs font-normal text-muted-foreground">
                                Рекомендация: {isRecommended ? 'да' : 'нет'}
                            </span>
                        </summary>
                        <div className="space-y-4 pb-4">
                            <p className="text-xs leading-relaxed text-muted-foreground">
                                {scores ? 'Общая оценка пересчитывается по критериям. Для строгости меньший балл означает меньшую строгость.' : 'Сначала выбери общую оценку. Затем можно изменить оценки по отдельным критериям.'}
                            </p>
                            {scores && (
                                <div className="grid gap-3 sm:grid-cols-2 sm:gap-y-4">
                                    {criteriaFields.map(([name, label]) => (
                                        <RatingField
                                            key={name}
                                            name={name}
                                            label={label}
                                            value={scores.criteria[name]}
                                            disabled={loading}
                                            onChange={value => {
                                                setScores(previous => {
                                                    if (!previous) return previous;
                                                    const criteria = { ...previous.criteria, [name]: value };
                                                    return { criteria, overall: overallFromCriteria(criteria) };
                                                });
                                            }}
                                        />
                                    ))}
                                </div>
                            )}
                            <fieldset className="min-w-0" disabled={loading}>
                                <legend className="mb-1 text-sm font-semibold">Рекомендуешь преподавателя?</legend>
                                <div className="flex flex-wrap gap-x-5 gap-y-1">
                                    {[true, false].map(value => (
                                        <label key={String(value)} className="inline-flex min-h-11 cursor-pointer items-center gap-2 text-sm">
                                            <input
                                                type="radio"
                                                name="recommendation"
                                                checked={isRecommended === value}
                                                onChange={() => setIsRecommended(value)}
                                                className="size-4 accent-primary"
                                            />
                                            {value ? 'Да' : 'Нет'}
                                        </label>
                                    ))}
                                </div>
                            </fieldset>
                        </div>
                    </details>

                    <div className="text-xs leading-relaxed text-muted-foreground">
                        <p>Отзыв и имя автора могут быть видны другим посетителям. Не указывай чужие личные данные.</p>
                        <LegalLinks newTab />
                    </div>
                    {error && <p role="alert" className="text-sm font-semibold text-destructive">{error}</p>}
                    <button
                        type="submit"
                        disabled={loading}
                        className="min-h-11 w-full rounded-lg bg-primary px-4 font-semibold text-primary-foreground hover:brightness-95 disabled:opacity-50"
                    >
                        {loading ? 'Отправляем…' : (isEditing ? 'Сохранить изменения' : 'Опубликовать')}
                    </button>
                </form>}
            </div>
        </DeskDialog>
    );
}
