// CommonJS consumer: resolved through the "require" export conditions
import { parse, evaluate, test, JSONPathError, JSONEvaluationRealm } from '@swaggerexpert/jsonpath';

const { tree } = parse('$.a[*]');
const valid: boolean = test('$.a');
const values: unknown[] = evaluate({ a: [1, 2] }, '$.a[*]', { realm: new JSONEvaluationRealm() });
const error: Error = new JSONPathError('message');

export { tree, valid, values, error };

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
