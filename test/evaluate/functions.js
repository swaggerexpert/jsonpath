import { assert } from 'chai';

import { evaluate, functions, JSONPathParseError } from '../../src/index.js';

describe('evaluate', function () {
  context('functions', function () {
    const value = [{ a: [3, 1, 4] }, { a: [5, 9] }, { b: 1 }];

    context('given undefined function', function () {
      specify('should throw JSONPathParseError', function () {
        ['$[?foo(@.a)]', '$[?!foo(@.a)]', '$[?foo(@.a) == bar(@.b)]'].forEach((expression) => {
          assert.throws(
            () => evaluate(value, expression),
            JSONPathParseError,
            'Function foo() is not defined',
          );
        });
      });

      specify('should throw for built-in function missing in registry', function () {
        assert.throws(
          () => evaluate(value, '$[?length(@.a) == 3]', { functions: {} }),
          JSONPathParseError,
          'Function length() is not defined',
        );
      });
    });

    context('given invalid registry', function () {
      specify('should throw TypeError', function () {
        assert.throws(
          () => evaluate(value, '$[?length(@.a) == 3]', { functions: null }),
          TypeError,
          'Function registry must be an object',
        );
        assert.throws(() => evaluate(value, '$[?length(@.a) == 3]', { functions: 5 }), TypeError);
        assert.throws(() => evaluate(value, '$[?concat(@.a)]', { functions: [] }), TypeError);
        assert.throws(() => evaluate(value, '$[?call(@.a)]', { functions: () => {} }), TypeError);
      });
    });

    context('given registry inheriting functions', function () {
      specify('should evaluate functions from prototype chain', function () {
        const registry = Object.create(functions);

        assert.deepEqual(evaluate(value, '$[?length(@.a) == 3]', { functions: registry }), [
          { a: [3, 1, 4] },
        ]);
      });
    });

    context('given built-in function overridden without signature', function () {
      specify('should receive unconverted arguments', function () {
        const args = [];
        const length = (realm, arg) => {
          args.push(arg);
          return 1;
        };

        const result = evaluate([{ a: 'x' }], '$[?length(@.a) == 1]', {
          functions: { ...functions, length },
        });

        assert.deepEqual(result, [{ a: 'x' }]);
        assert.deepEqual(args, [['x']]);
      });
    });

    context('given ValueType function used as existence test', function () {
      specify('should throw JSONPathParseError', function () {
        ['$[?@.a && value(@.b)]', '$[?@.a || value(@.*)]'].forEach((expression) => {
          assert.throws(
            () => evaluate(value, expression),
            JSONPathParseError,
            'Function value() returns ValueType which cannot be used as existence test',
          );
        });
      });
    });

    context('given custom function without signature', function () {
      specify('should receive unconverted arguments', function () {
        const args = [];
        const spy = (realm, ...rest) => {
          args.push(rest);
          return true;
        };

        const result = evaluate([{ a: 1 }], '$[?spy(@.a, 2, @.a == 1)]', {
          functions: { ...functions, spy },
        });

        assert.deepEqual(result, [{ a: 1 }]);
        assert.deepEqual(args, [[[1], 2, true]]);
      });
    });
  });
});
