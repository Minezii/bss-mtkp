import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import ts from 'typescript';

// Run on the documented Node 20 baseline without requiring native TypeScript loading.
const source = await readFile(new URL('../lib/mathExpression.ts', import.meta.url), 'utf8');
const { outputText } = ts.transpileModule(source, { compilerOptions: { target: ts.ScriptTarget.ES2022, module: ts.ModuleKind.ESNext } });
const { compileMathExpression, MAX_MATH_LENGTH } = await import(`data:text/javascript;base64,${Buffer.from(outputText).toString('base64')}`);

function valid(expression, x, expected) {
    const result = compileMathExpression(expression);
    assert.equal(result.error, null, expression);
    assert.equal(typeof result.evaluate, 'function', expression);
    assert.ok(Math.abs(result.evaluate(x) - expected) < 1e-10, expression);
}

test('standard precedence and right-associative powers', () => {
    valid('1 + 2 * 3', 0, 7);
    valid('(1 + 2)*3', 0, 9);
    valid('8 / 4 / 2', 0, 1);
    valid('2^3^2', 0, 512);
    valid('-x^2', 3, -9);
    valid('(-x)^2', 3, 9);
    valid('2^-3', 0, 0.125);
    valid('2+-x', 3, -1);
});

test('one-argument functions, constants, and numeric notation', () => {
    valid('sin(pi/2)+cos(0)+tan(0)', 0, 2);
    valid('sqrt(x)+abs(-4)', 9, 7);
    valid('exp(log(e))', 0, Math.E);
    valid('(.25 + 2. + 2e-2) * x', 2, 4.54);
    const square = compileMathExpression('x^2').evaluate;
    assert.equal(square(2), 4);
    assert.equal(square(-3), 9);
    assert.ok(Number.isNaN(compileMathExpression('sqrt(x)').evaluate(-1)));
    assert.equal(compileMathExpression('1/x').evaluate(0), Infinity);
});

test('blank is not an error and unsupported grammar is rejected', () => {
    assert.deepEqual(compileMathExpression(' \t '), { evaluate: null, error: null });
    for (const expression of ['y', '2x', '2**3', 'sin x', 'sqrt()', 'sin(1,2)', 'x y', '(x', 'x)', 'x = 2', '1e500', 'x[1]']) {
        const result = compileMathExpression(expression);
        assert.equal(result.evaluate, null, expression);
        assert.ok(result.error, expression);
    }
});

test('independent source, token, nesting, and operation limits', () => {
    assert.match(compileMathExpression(' '.repeat(MAX_MATH_LENGTH) + 'x').error, /длинная/);
    assert.match(compileMathExpression('x+'.repeat(65) + 'x').error, /элементов/);
    assert.match(compileMathExpression('('.repeat(25) + 'x' + ')'.repeat(25)).error, /вложенность/);
    assert.match(compileMathExpression('2^'.repeat(25) + 'x').error, /вложенность/);
    assert.match(compileMathExpression(Array(3).fill('-'.repeat(22) + 'x').join('+')).error, /операций/);
});
