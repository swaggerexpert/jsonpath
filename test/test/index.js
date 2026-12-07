import { assert } from 'chai';

import { test } from '../../src/index.js';
import validJSONPaths from '../fixtures/json-paths-valid.js';
import invalidJSONPaths from '../fixtures/json-paths-invalid.js';
import undefinedFunctionsJSONPaths, {
  functions,
} from '../fixtures/json-paths-undefined-functions.js';
import validNormalizedPaths from '../fixtures/normalized-paths-valid.js';
import invalidNormalizedPaths from '../fixtures/normalized-paths-invalid.js';

describe('test', function () {
  context('given valid JSONPaths', function () {
    validJSONPaths.forEach((jsonPath) => {
      specify(jsonPath, function () {
        assert.isTrue(test(jsonPath));
      });
    });
  });

  context('given invalid JSONPaths', function () {
    invalidJSONPaths.forEach((jsonPath) => {
      specify(jsonPath, function () {
        assert.isFalse(test(jsonPath));
      });
    });
  });

  context('given JSONPaths with undefined functions', function () {
    undefinedFunctionsJSONPaths.forEach((jsonPath) => {
      specify(jsonPath, function () {
        assert.isFalse(test(jsonPath));
        assert.isTrue(test(jsonPath, { wellTyped: false }));
        assert.isTrue(test(jsonPath, { functions }));
      });
    });
  });

  context('given invalid function registry', function () {
    [null, 5, [], () => {}].forEach((registry) => {
      specify(`should return false for ${typeof registry} ${JSON.stringify(registry)}`, function () {
        assert.isFalse(test('$[?length(@.a) == 1]', { functions: registry }));
        assert.isFalse(test('$[?call(@.a)]', { functions: registry }));
      });
    });
  });

  context('given function with invalid signature', function () {
    const bad = Object.assign(() => undefined, { signature: { returns: 'ValueType' } });

    specify('should return false when the function is used', function () {
      assert.isFalse(test('$[?bad(@.a) == 1]', { functions: { bad } }));
    });

    specify('should return true when the function is not used', function () {
      assert.isTrue(test('$.a', { functions: { bad } }));
    });
  });

  context('given valid normalized paths', function () {
    validNormalizedPaths.forEach((jsonPath) => {
      specify(jsonPath, function () {
        assert.isTrue(test(jsonPath, { normalized: true }));
      });
    });
  });

  context('given invalid normalized paths', function () {
    invalidNormalizedPaths.forEach((jsonPath) => {
      specify(jsonPath, function () {
        assert.isFalse(test(jsonPath, { normalized: true }));
      });
    });
  });
});
