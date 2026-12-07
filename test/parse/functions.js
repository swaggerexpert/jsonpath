import { assert } from 'chai';

import { parse, ASTTranslator, functions, JSONPathParseError } from '../../src/index.js';

const typed = (signature) => Object.assign(() => undefined, { signature });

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

    context('given custom function with signature', function () {
      const registry = {
        ...functions,
        val: typed({ params: ['ValueType'], returns: 'ValueType' }),
        nodes: typed({ params: ['NodesType'], returns: 'NodesType' }),
        logical: typed({ params: ['LogicalType'], returns: 'LogicalType' }),
      };
      const isWellTyped = (jsonPath) => {
        try {
          return parse(jsonPath, { functions: registry }).result.success;
        } catch (error) {
          // only type errors are expected; anything else is a bug
          if (error instanceof JSONPathParseError && error.cause instanceof RangeError) {
            return false;
          }
          throw error;
        }
      };

      specify('should check argument count', function () {
        assert.isFalse(isWellTyped('$[?val() == 1]'));
        assert.isFalse(isWellTyped('$[?val(@.a, @.b) == 1]'));
      });

      specify('should check ValueType result', function () {
        assert.isTrue(isWellTyped('$[?val(@.a) == 1]'));
        assert.isTrue(isWellTyped('$[?length(val(@.a)) == 1]'));
        assert.isFalse(isWellTyped('$[?val(@.a)]'));
        assert.isFalse(isWellTyped('$[?@.a || val(@.a)]'));
        assert.isFalse(isWellTyped('$[?count(val(@.a)) == 1]'));
      });

      specify('should check NodesType result', function () {
        assert.isTrue(isWellTyped('$[?nodes(@.*)]'));
        assert.isTrue(isWellTyped('$[?@.a && !nodes(@.*)]'));
        assert.isTrue(isWellTyped('$[?count(nodes(@.*)) == 1]'));
        assert.isTrue(isWellTyped('$[?logical(nodes(@.*))]'));
        assert.isFalse(isWellTyped('$[?nodes(@.*) == 1]'));
        assert.isFalse(isWellTyped('$[?length(nodes(@.*)) == 1]'));
        assert.isFalse(isWellTyped('$[?nodes(1)]'));
      });

      specify('should check LogicalType result', function () {
        assert.isTrue(isWellTyped('$[?logical(@.a)]'));
        assert.isTrue(isWellTyped('$[?logical(@.a == 1 && @.b)]'));
        assert.isTrue(isWellTyped("$[?logical(match(@.a, 'a'))]"));
        assert.isFalse(isWellTyped('$[?logical(@.a) == true]'));
        assert.isFalse(isWellTyped('$[?logical(1)]'));
        assert.isFalse(isWellTyped('$[?logical(val(@.a))]'));
        assert.isFalse(isWellTyped('$[?val(logical(@.a)) == 1]'));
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
        // assignment through a module namespace prototype throws on Node.js 26
        const registry = Object.create(functions, { foo: { value: () => undefined } });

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

    context('given function with invalid signature', function () {
      [
        {},
        true,
        'ValueType',
        { returns: 'ValueType' },
        { params: 'ValueType', returns: 'ValueType' },
        { params: ['Value'], returns: 'ValueType' },
        { params: Array(1), returns: 'ValueType' },
        { params: ['ValueType'], returns: 'valuetype' },
      ].forEach((signature) => {
        specify(`should throw TypeError for ${JSON.stringify(signature)}`, function () {
          const registry = { bad: typed(signature) };

          assert.throws(
            () => parse('$[?bad(@.a) == 1]', { functions: registry }),
            TypeError,
            'Function bad() has invalid signature',
          );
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
        this.timeout(10000);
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
