import { assert } from 'chai';

import {
  constructRegex,
  REGEXP_CACHE_MAX_ENTRIES,
  REGEXP_CACHE_MAX_PATTERN_LENGTH,
} from '../../../src/evaluate/utils/i-regexp.js';

describe('evaluate', function () {
  context('utils', function () {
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

        assert.notStrictEqual(constructRegex(pattern, true), regex);
        assert.isTrue(regex.test(pattern));
      });

      specify('should cache patterns at the length limit', function () {
        const pattern = 'b'.repeat(REGEXP_CACHE_MAX_PATTERN_LENGTH);

        assert.strictEqual(constructRegex(pattern), constructRegex(pattern));
      });
    });
  });
});
