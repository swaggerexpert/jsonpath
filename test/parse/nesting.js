import { assert } from 'chai';

import { identifiers } from 'apg-lite';

import {
  parse,
  test,
  evaluate,
  Grammar,
  CSTTranslator,
  JSONPathParseError,
} from '../../src/index.js';

// Without memoization these take time exponential in the depth (hours at this depth).
const DEPTH = 60;

describe('parse', function () {
  context('given deeply nested expressions', function () {
    specify('should reject unclosed nested function calls', function () {
      assert.isFalse(test(`$[?${'length('.repeat(DEPTH)}`));
    });

    specify('should accept closed nested function calls', function () {
      assert.isTrue(test(`$[?${'length('.repeat(DEPTH)}@${')'.repeat(DEPTH)} > 0]`));
    });

    specify('should reject unclosed filter queries nested in function calls', function () {
      assert.isFalse(test(`$[?${'length(@[?'.repeat(DEPTH)}`));
    });

    specify('should accept filter queries nested in function calls', function () {
      const jsonPath = `$[?${'count(@[?'.repeat(DEPTH / 2)}@${']) > 0'.repeat(DEPTH / 2)}]`;
      assert.isTrue(test(jsonPath));
    });

    specify('should infer expectations of unclosed nested function calls', function () {
      const { trace } = parse(`$[?${'length('.repeat(DEPTH)}`, { trace: true });
      assert.include(trace.inferExpectations(), ')');
    });

    specify('should throw for unclosed nested function calls in evaluate', function () {
      assert.throws(
        () => evaluate({}, `$[?${'length('.repeat(DEPTH)}`),
        JSONPathParseError,
        /expected .*"\)"/,
      );
    });

    specify('should parse nested function calls without translator', function () {
      const { result } = parse(`$[?${'length('.repeat(DEPTH)}`, { translator: null });
      assert.isFalse(result.success);
    });

    specify('should build the tree of nested function calls', function () {
      const { tree } = parse('$[?length(length(@)) > length(length(@))]');
      const { left, right } = tree.segments[0].selector.selectors[0].expression;

      assert.deepEqual(left, right);
      assert.strictEqual(left.type, 'FunctionExpr');
      assert.strictEqual(left.name, 'length');
      assert.strictEqual(left.arguments[0].expression.type, 'FunctionExpr');
      assert.strictEqual(left.arguments[0].expression.name, 'length');
    });

    specify('should not modify the translator', function () {
      const translator = new CSTTranslator();
      const { down, up, setLength } = translator;
      parse('$[?length(@) > 0]', { translator });

      assert.strictEqual(translator.down, down);
      assert.strictEqual(translator.up, up);
      assert.strictEqual(translator.setLength, setLength);
    });

    specify('should use a grammar memoization is sound for', function () {
      // memoized results depend on the position only without look-ahead and UDTs
      const grammar = new Grammar();
      const lookAround = [identifiers.AND, identifiers.NOT, identifiers.BKR, identifiers.UDT];
      const operators = grammar.rules.flatMap((rule) => rule.opcodes);

      assert.lengthOf(grammar.udts, 0);
      assert.isFalse(operators.some((operator) => lookAround.includes(operator.type)));
    });

    specify('should support translators keeping state on this', function () {
      class NamesTranslator {
        init() {
          this.names = [];
        }

        ruleDefined() {
          return true;
        }

        udtDefined() {
          return false;
        }

        down(index, name) {
          this.names.push(name);
        }

        up() {}

        getLength() {
          return this.names.length;
        }

        setLength(length) {
          this.names.length = length;
        }

        getTree() {
          return this.names;
        }
      }

      const { tree } = parse('$[?length(@) > 0]', { translator: new NamesTranslator() });

      assert.include(tree, 'function-expr');
    });

    specify('should keep the records of the translator when parsing throws', function () {
      const translator = new CSTTranslator();
      const depth = 5000;

      assert.throws(() =>
        parse(`$[?${'length('.repeat(depth)}@${')'.repeat(depth)}]`, { translator }),
      );
      assert.isAbove(translator.getLength(), 0);
    });
  });
});
