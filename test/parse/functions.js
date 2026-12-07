import { assert } from 'chai';

import { parse, ASTTranslator, functions, JSONPathParseError } from '../../src/index.js';

describe('parse', function () {
  context('functions', function () {
    context('given undefined function', function () {
      specify('should throw JSONPathParseError', function () {
        assert.throws(
          () => parse('$[?foo(@.a)]'),
          JSONPathParseError,
          'Function foo() is not defined',
        );
      });

      specify('should not resolve functions from prototype chain', function () {
        assert.throws(
          () => parse('$[?constructor(@.a)]', { functions: {} }),
          JSONPathParseError,
          'Function constructor() is not defined',
        );
      });

      specify('should throw for built-in function missing in registry', function () {
        assert.throws(
          () => parse('$[?length(@.a) == 1]', { functions: {} }),
          JSONPathParseError,
          'Function length() is not defined',
        );
      });

      specify('should parse when translator does not check well-typedness', function () {
        assert.isTrue(parse('$[?foo(@.a)]', { translator: null }).result.success);
      });
    });

    context('given custom function without signature', function () {
      const registry = { ...functions, foo: () => undefined };

      specify('should parse via functions option', function () {
        assert.isTrue(parse('$[?foo(@.a)]', { functions: registry }).result.success);
        assert.isTrue(parse('$[?foo(@.*, 1) == 1]', { functions: registry }).result.success);
      });

      specify('should parse via ASTTranslator functions option', function () {
        const translator = new ASTTranslator({ functions: registry });

        assert.isTrue(parse('$[?length(foo(@.a)) == 1]', { translator }).result.success);
      });

      specify('should type check its arguments', function () {
        assert.throws(
          () => parse('$[?foo(@.a && length(@.b))]', { functions: registry }),
          JSONPathParseError,
          'cannot be used as existence test',
        );
      });
    });

    context('given built-in function overridden without signature', function () {
      const registry = { ...functions, length: () => 1 };

      specify('should keep signature of the built-in', function () {
        assert.isTrue(parse('$[?length(@.a) == 1]', { functions: registry }).result.success);
        assert.throws(
          () => parse('$[?length(@.*) == 1]', { functions: registry }),
          JSONPathParseError,
          'requires ValueType argument, got non-singular query',
        );
        assert.throws(
          () => parse('$[?length(@.a)]', { functions: registry }),
          JSONPathParseError,
          'cannot be used as existence test',
        );
      });
    });

    context('given registry inheriting functions', function () {
      specify('should resolve functions from prototype chain', function () {
        const registry = Object.create(functions);
        registry.foo = () => undefined;

        assert.isTrue(
          parse('$[?length(@.a) == 1 && foo(@.a)]', { functions: registry }).result.success,
        );
      });

      specify('should resolve methods of class instance', function () {
        class Registry {
          foo() {}
        }

        assert.isTrue(parse('$[?foo(@.a)]', { functions: new Registry() }).result.success);
        assert.throws(
          () => parse('$[?constructor(@.a)]', { functions: new Registry() }),
          JSONPathParseError,
          'Function constructor() is not defined',
        );
      });
    });

    context('given invalid registry', function () {
      [null, 5, 'functions', [], () => {}].forEach((registry) => {
        specify(`should throw TypeError for ${typeof registry} ${JSON.stringify(registry)}`, function () {
          assert.throws(
            () => parse('$[?length(@.a) == 1]', { functions: registry }),
            TypeError,
            'Function registry must be an object',
          );
          assert.throws(() => new ASTTranslator({ functions: registry }), TypeError);
        });
      });
    });

    context('given built-in functions', function () {
      specify('should have immutable signatures', function () {
        Object.values(functions).forEach((fn) => {
          assert.isFrozen(fn.signature);
          assert.isFrozen(fn.signature.params);
          assert.throws(() => {
            fn.signature = { params: ['NodesType'], returns: 'ValueType' };
          }, TypeError);
        });
      });
    });

    context('given long chain of logical operators', function () {
      specify('should validate without exhausting call stack', function () {
        const operands = Array(20000).fill('@.a');

        assert.isTrue(parse(`$[?${operands.join(' || ')}]`).result.success);
        assert.isTrue(parse(`$[?${operands.join(' && ')}]`).result.success);
        assert.throws(
          () => parse(`$[?${operands.join(' || ')} || length(@.a)]`),
          JSONPathParseError,
          'cannot be used as existence test',
        );
      });
    });
  });
});
