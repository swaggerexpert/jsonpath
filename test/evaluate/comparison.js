import { strict as assert } from 'node:assert';

import { evaluate } from '../../src/index.js';

describe('evaluate', function () {
  context('comparison expressions', function () {
    context('given strings', function () {
      // UTF-16 code units order U+10000 and above before U+E000-U+FFFF, Unicode scalar values do not
      const document = ['\uE000', '\uFFFF', '😀', 'a😀', 'a\uE000'];

      specify('should order strings by Unicode scalar value', function () {
        assert.deepEqual(evaluate(document, "$[?@ > '\\uE000']"), ['\uFFFF', '😀']);
        assert.deepEqual(evaluate(document, "$[?@ < '😀']"), [
          '\uE000',
          '\uFFFF',
          'a😀',
          'a\uE000',
        ]);
        assert.deepEqual(evaluate(document, "$[?@ > 'a\\uE000']"), [
          '\uE000',
          '\uFFFF',
          '😀',
          'a😀',
        ]);
        assert.deepEqual(evaluate(document, "$[?@ <= '\\uFFFF']"), [
          '\uE000',
          '\uFFFF',
          'a😀',
          'a\uE000',
        ]);
      });

      specify('should order a prefix before longer strings', function () {
        assert.deepEqual(evaluate(['a', 'ab', ''], "$[?@ < 'ab']"), ['a', '']);
      });
    });

    context('given Nothing on both sides', function () {
      // https://github.com/swaggerexpert/jsonpath/issues/144
      const document = [{}];

      specify('should select with == operator', function () {
        assert.deepEqual(evaluate(document, '$[?@.a == @.b]'), [{}]);
      });

      specify('should not select with != operator', function () {
        assert.deepEqual(evaluate(document, '$[?@.a != @.b]'), []);
      });

      specify('should select with <= operator', function () {
        assert.deepEqual(evaluate(document, '$[?@.a <= @.b]'), [{}]);
      });

      specify('should select with >= operator', function () {
        assert.deepEqual(evaluate(document, '$[?@.a >= @.b]'), [{}]);
      });

      specify('should not select with < operator', function () {
        assert.deepEqual(evaluate(document, '$[?@.a < @.b]'), []);
      });

      specify('should not select with > operator', function () {
        assert.deepEqual(evaluate(document, '$[?@.a > @.b]'), []);
      });
    });

    context('given Nothing on one side only', function () {
      const document = [{ a: 1 }];

      specify('should not select with == operator', function () {
        assert.deepEqual(evaluate(document, '$[?@.a == @.b]'), []);
      });

      specify('should select with != operator', function () {
        assert.deepEqual(evaluate(document, '$[?@.a != @.b]'), [{ a: 1 }]);
      });

      specify('should not select with <= operator', function () {
        assert.deepEqual(evaluate(document, '$[?@.a <= @.b]'), []);
        assert.deepEqual(evaluate(document, '$[?@.b <= @.a]'), []);
      });

      specify('should not select with >= operator', function () {
        assert.deepEqual(evaluate(document, '$[?@.a >= @.b]'), []);
        assert.deepEqual(evaluate(document, '$[?@.b >= @.a]'), []);
      });

      specify('should not select with < operator', function () {
        assert.deepEqual(evaluate(document, '$[?@.a < @.b]'), []);
        assert.deepEqual(evaluate(document, '$[?@.b < @.a]'), []);
      });

      specify('should not select with > operator', function () {
        assert.deepEqual(evaluate(document, '$[?@.a > @.b]'), []);
        assert.deepEqual(evaluate(document, '$[?@.b > @.a]'), []);
      });
    });
  });
});
