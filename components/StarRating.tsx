'use client';

import { Star } from 'lucide-react';
import { useState } from 'react';

interface StarRatingProps {
    rating: number;
    maxRating?: number;
    onRatingChange?: (rating: number) => void;
    interactive?: boolean;
    size?: number;
}

export default function StarRating({
    rating,
    maxRating = 5,
    onRatingChange,
    interactive = false,
    size = 20
}: StarRatingProps) {
    const [hoverRating, setHoverRating] = useState(0);

    return (
        <div role={interactive ? "group" : "img"} aria-label={interactive ? "Выбрать оценку" : `Оценка: ${rating} из ${maxRating}`} className="flex flex-wrap items-center gap-1">
            {[...Array(maxRating)].map((_, i) => {
                const starValue = i + 1;
                const isFull = (hoverRating || rating) >= starValue;

                return (
                    <button
                        key={i}
                        type="button"
                        disabled={!interactive}
                        aria-hidden={!interactive}
                        aria-label={`${starValue} из ${maxRating}`}
                        aria-pressed={interactive ? rating === starValue : undefined}
                        onMouseEnter={() => interactive && setHoverRating(starValue)}
                        onMouseLeave={() => interactive && setHoverRating(0)}
                        onClick={() => interactive && onRatingChange?.(starValue)}
                        className={`${interactive ? 'min-h-8 min-w-8 cursor-pointer rounded-md hover:bg-secondary focus-visible:outline-2 focus-visible:outline-primary flex items-center justify-center' : 'cursor-default'} transition-all`}
                    >
                        <Star
                            size={size}
                            className={isFull ? 'text-yellow-400 fill-yellow-400' : 'text-muted-foreground'}
                        />
                    </button>
                );
            })}
        </div>
    );
}
