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

    context('given custom function with signature', function () {
      const min = (realm, values) => (realm.isArray(values) ? Math.min(...values) : undefined);
      min.signature = { params: ['ValueType'], returns: 'ValueType' };

      const logicalArgs = [];
      const any = (realm, logical) => {
        logicalArgs.push(logical);
        return logical === true;
      };
      any.signature = { params: ['LogicalType'], returns: 'LogicalType' };

      const defined = (realm, nodelist) => nodelist.filter((node) => node !== null);
      defined.signature = { params: ['NodesType'], returns: 'NodesType' };

      const customFunctions = { ...functions, min, any, defined };

      specify('should convert singular query to ValueType argument', function () {
        const result = evaluate(value, '$[?min(@.a) == 1]', { functions: customFunctions });

        assert.deepEqual(result, [{ a: [3, 1, 4] }]);
      });

      specify('should convert nodelist to LogicalType argument', function () {
        logicalArgs.length = 0;
        const result = evaluate(value, '$[?any(@.b)]', { functions: customFunctions });

        assert.deepEqual(result, [{ b: 1 }]);
        assert.deepEqual(logicalArgs, [false, false, true]);
      });

      specify('should treat array returned by NodesType function as nodelist', function () {
        const nodes = [{ a: [1, null] }, { a: [null] }, { a: [1, 2] }];
        const options = { functions: customFunctions };

        assert.deepEqual(evaluate(nodes, '$[?count(defined(@.a[*])) == 1]', options), [nodes[0]]);
        assert.deepEqual(evaluate(nodes, '$[?value(defined(@.a[*])) == 1]', options), [nodes[0]]);
        assert.deepEqual(evaluate(nodes, '$[?defined(@.a[*])]', options), [nodes[0], nodes[2]]);

        logicalArgs.length = 0;
        assert.deepEqual(evaluate(nodes, '$[?any(defined(@.a[*]))]', options), [
          nodes[0],
          nodes[2],
        ]);
        assert.deepEqual(logicalArgs, [true, false, true]);
      });

      specify('should treat nodelist returned by ValueType function as array value', function () {
        const collect = (realm, nodelist) => nodelist;
        collect.signature = { params: ['NodesType'], returns: 'ValueType' };
        const nodes = [{ a: [1, 2] }, { a: [1] }, { a: [] }];
        const options = { functions: { ...functions, collect } };

        assert.deepEqual(evaluate(nodes, '$[?length(collect(@.a[*])) == 2]', options), [nodes[0]]);
        assert.deepEqual(evaluate(nodes, '$[?length(collect(@.a[*])) == 0]', options), [nodes[2]]);
        assert.deepEqual(evaluate(nodes, '$[?collect(@.a[*]) == @.a]', options), nodes);
      });

      specify('should throw on ill-typed usage', function () {
        assert.throws(
          () => evaluate(value, '$[?min(@.*) == 1]', { functions: customFunctions }),
          JSONPathParseError,
          'Function min() requires ValueType argument, got non-singular query',
        );
        assert.throws(
          () => evaluate(value, '$[?min(@.a)]', { functions: customFunctions }),
          JSONPathParseError,
          'Function min() returns ValueType which cannot be used as existence test',
        );
      });
    });
  });
});
