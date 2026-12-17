export type ReviewCriteria = {
    lectures: number;
    exams: number;
    clarity: number;
    fairness: number;
};

export const reviewScoreChoices = [1, 2, 3, 4, 5] as const;

export function criteriaFromOverall(overall: number): ReviewCriteria {
    // POST /api/teachers/[id]/reviews inverts both strictness values.
    return { lectures: 6 - overall, exams: 6 - overall, clarity: overall, fairness: overall };
}

export function overallFromCriteria({ lectures, exams, clarity, fairness }: ReviewCriteria) {
    return Math.round(((6 - lectures) + (6 - exams) + clarity + fairness) / 4);
}
