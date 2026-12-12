import { assert } from 'chai';

import { IRegexp, evaluate } from '../../src/index.js';

describe('i-regexp', function () {
  context('IRegexp', function () {
    specify('should expose test and toRegExp', function () {
      assert.hasAllKeys(IRegexp, ['test', 'toRegExp']);
    });

    context('test', function () {
      specify('should return true for valid I-Regexp', function () {
        assert.isTrue(IRegexp.test('[0-9]+'));
      });

      specify('should return false for pattern that is not I-Regexp', function () {
        assert.isFalse(IRegexp.test('\\d+'));
      });

      specify('should return false for pattern ECMAScript cannot compile', function () {
        // conforms to the I-Regexp syntax, but toRegExp, match and search cannot use it
        assert.isFalse(IRegexp.test('[z-a]'));
        assert.isFalse(IRegexp.test('a{2,1}'));
      });

      specify('should return false for non-string pattern', function () {
        [1, null, undefined, {}, /a/].forEach((pattern) => {
          assert.isFalse(IRegexp.test(pattern));
        });
      });
    });

    context('toRegExp', function () {
      specify('should convert I-Regexp to unanchored RegExp by default', function () {
        const regex = IRegexp.toRegExp('a.b');

        assert.instanceOf(regex, RegExp);
        assert.strictEqual(regex.source, 'a[^\\n\\r]b');
        assert.strictEqual(regex.flags, 'u');
        assert.isTrue(regex.test('xa-bx'));
      });

      specify('should convert I-Regexp to anchored RegExp', function () {
        const regex = IRegexp.toRegExp('a.b', { anchor: true });

        assert.strictEqual(regex.source, '^(?:a[^\\n\\r]b)$');
        assert.isFalse(regex.test('xa-bx'));
      });

      specify('should return null for invalid I-Regexp', function () {
        assert.isNull(IRegexp.toRegExp('\\d'));
      });

      specify('should return null for non-string pattern', function () {
        [1, null, undefined, {}, /a/].forEach((pattern) => {
          assert.isNull(IRegexp.toRegExp(pattern));
        });
      });

      specify('should return a new RegExp on every call', function () {
        const regex = IRegexp.toRegExp('ab', { anchor: true });
        regex.compile('.*');

        assert.notStrictEqual(IRegexp.toRegExp('ab', { anchor: true }), regex);
        assert.deepEqual(evaluate(['ab', 'x'], '$[?match(@, "ab")]'), ['ab']);
      });
    });
  });
});
