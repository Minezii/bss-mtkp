import { test } from 'node:test';
import assert from 'node:assert/strict';
import { reviewRatingDraft } from './loadRegressionSource.mjs';

const { criteriaFromOverall, overallFromCriteria, reviewScoreChoices } = await reviewRatingDraft();

test('the 1–5 overall selector produces fields compatible with inverted strictness on the server', () => {
    assert.deepEqual(reviewScoreChoices, [1, 2, 3, 4, 5]);
    assert.deepEqual(reviewScoreChoices.map(criteriaFromOverall), [
        { lectures: 5, exams: 5, clarity: 1, fairness: 1 },
        { lectures: 4, exams: 4, clarity: 2, fairness: 2 },
        { lectures: 3, exams: 3, clarity: 3, fairness: 3 },
        { lectures: 2, exams: 2, clarity: 4, fairness: 4 },
        { lectures: 1, exams: 1, clarity: 5, fairness: 5 },
    ]);
    assert.deepEqual(reviewScoreChoices.map(score => overallFromCriteria(criteriaFromOverall(score))), reviewScoreChoices);
});

test('one criterion override recomputes the overall grade using existing rounding', () => {
    const criteria = criteriaFromOverall(4);
    assert.equal(overallFromCriteria({ ...criteria, exams: 5 }), 3);
    assert.equal(overallFromCriteria({ lectures: 5, exams: 1, clarity: 2.5, fairness: 3.5 }), 3);
});
