import { assert } from 'chai';

import { evaluate } from '../../src/index.js';

import {
  constructRegex,
  REGEXP_CACHE_MAX_ENTRIES,
  REGEXP_CACHE_MAX_PATTERN_LENGTH,
} from '../../src/i-regexp/to-regexp.js';

describe('i-regexp', function () {
  context('to-regexp', function () {
    context('constructRegex', function () {
      let counter = 0;
      const unique = (prefix) => {
        counter += 1;
        return `${prefix}${counter}`;
      };
      const fillCache = (count, suffix = '') => {
        for (let i = 0; i < count; i += 1) constructRegex(`${unique('fill')}${suffix}`);
      };

      specify('should return the same RegExp for a repeated pattern', function () {
        const pattern = unique('repeat');

        assert.strictEqual(constructRegex(pattern), constructRegex(pattern));
      });

      specify('should cache anchored and unanchored patterns separately', function () {
        const pattern = unique('anchor');
        const anchored = constructRegex(pattern, true);
        const unanchored = constructRegex(pattern);

        assert.notStrictEqual(anchored, unanchored);
        assert.isTrue(anchored.test(pattern));
        assert.isFalse(anchored.test(`x${pattern}`));
        assert.isTrue(unanchored.test(`x${pattern}`));
      });

      specify('should evict the least recently used pattern', function () {
        const used = unique('used');
        const unused = unique('unused');
        const usedRegex = constructRegex(used);
        const unusedRegex = constructRegex(unused);

        fillCache(REGEXP_CACHE_MAX_ENTRIES - 2);
        constructRegex(used); // most recently used now
        fillCache(1); // evicts the least recently used entry: unused

        assert.strictEqual(constructRegex(used), usedRegex);
        assert.notStrictEqual(constructRegex(unused), unusedRegex);
      });

      specify('should bound invalid patterns as well', function () {
        const pattern = unique('evicted');
        const regex = constructRegex(pattern);

        assert.isNull(constructRegex(`${unique('invalid')}(?=a)`));
        fillCache(REGEXP_CACHE_MAX_ENTRIES, '(?=a)');

        assert.notStrictEqual(constructRegex(pattern), regex);
      });

      specify('should not cache patterns over the length limit', function () {
        const pattern = 'a'.repeat(REGEXP_CACHE_MAX_PATTERN_LENGTH + 1);
        const regex = constructRegex(pattern, true);

        constructRegex(`${pattern}b`, true);

        assert.notStrictEqual(constructRegex(pattern, true), regex);
        assert.isTrue(regex.test(pattern));
      });

      specify('should reuse the last pattern over the length limit', function () {
        const pattern = 'c'.repeat(REGEXP_CACHE_MAX_PATTERN_LENGTH + 1);

        assert.strictEqual(constructRegex(pattern, true), constructRegex(pattern, true));
        assert.notStrictEqual(constructRegex(pattern), constructRegex(pattern, true));
      });

      specify('should cache patterns at the length limit', function () {
        const pattern = 'b'.repeat(REGEXP_CACHE_MAX_PATTERN_LENGTH);

        assert.strictEqual(constructRegex(pattern), constructRegex(pattern));
      });

      specify('should not cache null when the call stack is exceeded', function () {
        const nested = (id) => `${'('.repeat(30)}a${id}${')'.repeat(30)}`;
        const callAtDepth = (depth, fn) => (depth === 0 ? fn() : callAtDepth(depth - 1, fn));
        let pattern;

        // find a stack depth at which a valid pattern cannot be validated
        for (let depth = 1000; depth < 100000 && pattern === undefined; depth += 500) {
          const candidate = nested(unique('stack'));
          try {
            if (callAtDepth(depth, () => constructRegex(candidate, true)) === null)
              pattern = candidate;
          } catch {
            break; // the recursion itself exceeded the call stack first
          }
        }
        if (pattern === undefined) this.skip();

        assert.isNotNull(constructRegex(pattern, true));
      });

      context('given pattern that is not I-Regexp', function () {
        specify('should return null', function () {
          [
            // unbalanced parentheses, unclosed character class
            'a)|(?:b',
            'a)|(b',
            'a)',
            '(a',
            '((a)',
            'a))',
            '[a',
            // groups other than plain, backreferences
            '(?:a)',
            '(?=a)',
            '(?!a)',
            '(?<=a)b',
            '(?<!a)b',
            '(?<n>a)',
            '(?<_n>a)\\k<_n>',
            '(?<$n>a)',
            '(?<é>a)',
            '(?i:a)',
            '(?',
            '\\1',
            // escapes
            '\\d',
            '\\D',
            '\\w',
            '\\s',
            '\\x41',
            '\\u0041',
            '\\u{1F600}',
            '\\cA',
            '\\0',
            '\\b',
            '[\\b]',
            '[\\d]',
            '\\',
            // quantifiers
            'a*?',
            'a+?',
            'a??',
            'a{2}?',
            'a{,5}',
            'a**',
            '{',
            '}',
            ']',
            // character classes and properties
            '[]',
            '[^]',
            '[--a]',
            '\\p{Script=Greek}',
            '\\p{IsBasicLatin}',
            '\\p{Cs}',
            '\\p{l}',
            '\\P{Lx}',
            // surrogate code point
            '\ud800',
            // nested too deeply to parse
            `${'('.repeat(10000)}a${')'.repeat(10000)}`,
          ].forEach((pattern) => {
            assert.isNull(constructRegex(pattern, true), pattern);
          });
        });

        specify('should not match in match and search', function () {
          assert.deepEqual(evaluate(['1', 'a'], "$[?match(@, '\\\\d')]"), []);
          assert.deepEqual(evaluate(['1', 'a'], "$[?search(@, '\\\\d')]"), []);
          assert.deepEqual(evaluate(['1', 'a'], "$[?match(@, '[0-9]')]"), ['1']);
        });

        specify('should not escape the anchoring of match', function () {
          assert.deepEqual(evaluate(['axxx', 'zzzb'], '$[?match(@, "a)|(?:b")]'), []);
          assert.deepEqual(evaluate(['axxx', 'zzzb'], '$[?match(@, "a)|(b")]'), []);
        });
      });

      context('given I-Regexp', function () {
        specify('should return RegExp matching the string', function () {
          [
            ['', ''],
            ['a|b|', ''],
            ['(a)(b)()', 'ab'],
            ['a{2}b{1,}c{0,1}', 'aabc'],
            ['[-a]+', 'a-'],
            ['[a-]+', '-a'],
            ['[^-]', 'a'],
            ['[^^]', 'a'],
            ['[(?=]', '='],
            ['[a(?<b]', '<'],
            ['[)]', ')'],
            ['a\\-b', 'a-b'],
            ['[a\\-c]', '-'],
            ['[a-c\\p{Nd}]+', 'b٣'],
            ['\\P{L}', '1'],
            ['\\p{Lu}\\p{Ll}', 'Ab'],
            ['\\(\\)\\*\\+\\.\\?\\[\\\\\\]\\^\\{\\|\\}', '()*+.?[\\]^{|}'],
            ['\\n\\r\\t', '\n\r\t'],
            ['x.y', 'x😀y'],
            ['[😀-😂]', '😁'],
            ['a/b,c', 'a/b,c'],
          ].forEach(([pattern, string]) => {
            const regex = constructRegex(pattern, true);
            assert.isNotNull(regex, pattern);
            assert.isTrue(regex.test(string), pattern);
          });
        });

        specify('should treat caret and dollar as ordinary characters', function () {
          assert.isTrue(constructRegex('^ab.*', true).test('^abc'));
          assert.isFalse(constructRegex('^ab.*', true).test('abc'));
          assert.isTrue(constructRegex('.*bc$', true).test('abc$'));
          assert.isFalse(constructRegex('.*bc$', true).test('abc'));
          assert.isTrue(constructRegex('a^b$c', true).test('a^b$c'));
          assert.isTrue(constructRegex('^', false).test('a^b'));
          assert.isFalse(constructRegex('^', false).test('ab'));
          assert.isFalse(constructRegex('$', false).test('ab'));
        });

        specify('should keep negation and literals in character classes', function () {
          assert.isTrue(constructRegex('[^a]', true).test('b'));
          assert.isFalse(constructRegex('[^a]', true).test('a'));
          assert.isTrue(constructRegex('[a^$]+', true).test('^$a'));
          // `\$` is not an I-Regexp escape, `$` needs none
          assert.isTrue(constructRegex('\\^$', true).test('^$'));
          assert.isNull(constructRegex('\\$', true));
        });

        specify('should not match newlines with dot outside character class', function () {
          assert.isFalse(constructRegex('.', true).test('\n'));
          assert.isFalse(constructRegex('.', true).test('\r'));
          assert.isTrue(constructRegex('.', true).test(' '));
          assert.isTrue(constructRegex('[.]', true).test('.'));
          assert.isFalse(constructRegex('[.]', true).test('a'));
        });

        specify('should treat escaped hyphen in character class as literal', function () {
          assert.isFalse(constructRegex('[a\\-c]', true).test('b'));
        });

        specify('should return null for pattern ECMAScript cannot compile', function () {
          assert.isNull(constructRegex('[z-a]', true));
          assert.isNull(constructRegex('a{2,1}', true));
        });
      });
    });
  });
});
