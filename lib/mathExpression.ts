export const MAX_MATH_LENGTH = 256;
const MAX_TOKENS = 128;
const MAX_DEPTH = 24;
const MAX_OPERATIONS = 64;

const callNames = ['sin', 'cos', 'tan', 'sqrt', 'exp', 'log', 'abs'] as const;
type Call = (typeof callNames)[number];
const allowedCalls: ReadonlySet<string> = new Set(callNames);

function isCall(token: Token | undefined): token is Call {
    return typeof token === 'string' && allowedCalls.has(token);
}

function callMath(call: Call, value: number): number {
    switch (call) {
        case 'sin': return Math.sin(value);
        case 'cos': return Math.cos(value);
        case 'tan': return Math.tan(value);
        case 'sqrt': return Math.sqrt(value);
        case 'exp': return Math.exp(value);
        case 'log': return Math.log(value);
        case 'abs': return Math.abs(value);
    }
}

type Binary = '+' | '-' | '*' | '/' | '^';
type Instruction =
    | { op: 'value'; value: number }
    | { op: 'x' | 'negate' | Binary }
    | { op: 'call'; call: Call };

const decimal = /(?:[0-9]+(?:\.[0-9]*)?|\.[0-9]+)(?:[eE][+-]?[0-9]+)?/y;
const identifier = /[a-zA-Z]+/y;
const space = /\s/;
type Token = string | number;

function tokenize(input: string): Token[] {
    const tokens: Token[] = [];
    let index = 0;
    while (index < input.length) {
        const char = input[index];
        if (space.test(char)) { index++; continue; }
        if (tokens.length === MAX_TOKENS) throw new Error('Слишком много элементов в формуле');
        if ('+-*/^()'.includes(char)) {
            tokens.push(char);
            index++;
            continue;
        }
        decimal.lastIndex = index;
        const number = decimal.exec(input);
        if (number) {
            const value = Number(number[0]);
            if (!Number.isFinite(value)) throw new Error('Число слишком большое');
            tokens.push(value);
            index = decimal.lastIndex;
            continue;
        }
        identifier.lastIndex = index;
        const name = identifier.exec(input);
        if (name) {
            tokens.push(name[0]);
            index = identifier.lastIndex;
            continue;
        }
        throw new Error(`Недопустимый символ в позиции ${index + 1}`);
    }
    return tokens;
}

export type MathExpression = { evaluate: (x: number) => number; error: null } | { evaluate: null; error: string | null };

export function compileMathExpression(input: string): MathExpression {
    if (input.length > MAX_MATH_LENGTH) return { evaluate: null, error: 'Формула слишком длинная' };
    if (!input.trim()) return { evaluate: null, error: null };

    try {
        const tokens = tokenize(input);
        const code: Instruction[] = [];
        let position = 0;
        let operations = 0;
        function take(token: string) {
            if (tokens[position] !== token) return false;
            position++;
            return true;
        }
        function expect(token: string) {
            if (!take(token)) throw new Error(`Ожидалось «${token}»`);
        }
        function emit(instruction: Instruction) {
            if (instruction.op !== 'value' && instruction.op !== 'x' && ++operations > MAX_OPERATIONS) {
                throw new Error('Слишком много операций в формуле');
            }
            code.push(instruction);
        }
        function atom(depth: number): void {
            const token = tokens[position];
            if (take('(')) {
                sum(depth + 1);
                expect(')');
            } else if (typeof token === 'number') {
                position++;
                emit({ op: 'value', value: token });
            } else if (take('x')) {
                emit({ op: 'x' });
            } else if (take('pi')) {
                emit({ op: 'value', value: Math.PI });
            } else if (take('e')) {
                emit({ op: 'value', value: Math.E });
            } else if (isCall(token)) {
                position++;
                expect('(');
                sum(depth + 1);
                expect(')');
                emit({ op: 'call', call: token });
            } else {
                throw new Error('Ожидалось число, x, константа или известная функция');
            }
        }
        function unary(depth: number): void {
            if (depth > MAX_DEPTH) throw new Error('Слишком глубокая вложенность формулы');
            if (take('+')) { unary(depth + 1); return; }
            if (take('-')) { unary(depth + 1); emit({ op: 'negate' }); return; }
            atom(depth);
            if (take('^')) { unary(depth + 1); emit({ op: '^' }); }
        }
        function product(depth: number): void {
            unary(depth);
            for (;;) {
                if (take('*')) { unary(depth); emit({ op: '*' }); }
                else if (take('/')) { unary(depth); emit({ op: '/' }); }
                else return;
            }
        }
        function sum(depth: number): void {
            product(depth);
            for (;;) {
                if (take('+')) { product(depth); emit({ op: '+' }); }
                else if (take('-')) { product(depth); emit({ op: '-' }); }
                else return;
            }
        }
        sum(0);
        if (position !== tokens.length) throw new Error('Неожиданный элемент. Для умножения используй *');

        // One synchronous stack per compiled formula; every instruction does constant work.
        const stack = new Float64Array(code.length);
        return {
            error: null,
            evaluate(x) {
                let top = 0;
                for (const instruction of code) {
                    switch (instruction.op) {
                        case 'value': stack[top++] = instruction.value; break;
                        case 'x': stack[top++] = x; break;
                        case 'negate': stack[top - 1] = -stack[top - 1]; break;
                        case 'call': stack[top - 1] = callMath(instruction.call, stack[top - 1]); break;
                        case '+': stack[top - 2] += stack[top - 1]; top--; break;
                        case '-': stack[top - 2] -= stack[top - 1]; top--; break;
                        case '*': stack[top - 2] *= stack[top - 1]; top--; break;
                        case '/': stack[top - 2] /= stack[top - 1]; top--; break;
                        case '^': stack[top - 2] = stack[top - 2] ** stack[top - 1]; top--; break;
                    }
                }
                return stack[0];
            },
        };
    } catch (error) {
        return { evaluate: null, error: error instanceof Error ? error.message : 'Не удалось прочитать формулу' };
    }
}
