// ES module consumer: resolved through the "import" export conditions
import { parse, evaluate, test, JSONPathError, JSONEvaluationRealm } from '@swaggerexpert/jsonpath';

const { tree } = parse('$.a[*]');
const valid: boolean = test('$.a');
const values: unknown[] = evaluate({ a: [1, 2] }, '$.a[*]', { realm: new JSONEvaluationRealm() });
const error: Error = new JSONPathError('message');

export { tree, valid, values, error };

// Grammar is constructed with new, as documented
import { Grammar } from '@swaggerexpert/jsonpath';

const grammar: Grammar = new Grammar();
const abnf: string = grammar.toString();

export { abnf };

// Trace is constructed with new, e.g. for apg-lite parser
import { Trace } from '@swaggerexpert/jsonpath';

const trace: Trace = new Trace();
const expectations: string[] = trace.inferExpectations();

export { expectations };

// Custom functions with declared type signature
import { functions, ASTTranslator } from '@swaggerexpert/jsonpath';
import type { FunctionRegistry, FunctionSignature } from '@swaggerexpert/jsonpath';

const minSignature: FunctionSignature = { params: ['ValueType'], returns: 'ValueType' };
const min = Object.assign((realm: unknown, values: unknown) => values, { signature: minSignature });
const max = (realm: unknown, values: unknown) => values;
max.signature = { params: ['ValueType'], returns: 'ValueType' } as const;
const registry: FunctionRegistry = { ...functions, min, max, untyped: () => undefined };

const typedValues: unknown[] = evaluate([], '$[?min(@.a) == 1]', { functions: registry });
const wellTyped: boolean = test('$[?max(@.a) == 1]', { wellTyped: true, functions: registry });
const typedParse = parse('$[?untyped(@.a)]', { functions: registry });
const typedTranslator: ASTTranslator = new ASTTranslator({ functions: registry });

export { typedValues, wellTyped, typedParse, typedTranslator };

// I-Regexp validation and conversion
import { IRegexp } from '@swaggerexpert/jsonpath';

const isIRegexp: boolean = IRegexp.test('[0-9]+');
const regExp: RegExp | null = IRegexp.toRegExp('a.b', { anchor: true });

export { isIRegexp, regExp };
