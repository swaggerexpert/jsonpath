import CSTOptimizedTranslator from '../CSTOptimizedTranslator.js';
import { transformCSTtoAST, default as transformers } from './transformers.js';
import * as defaultFunctions from '../../../evaluate/functions/index.js';
import { assertFunctionRegistry } from '../../../evaluate/utils/function-signature.js';

class ASTTranslator extends CSTOptimizedTranslator {
  functions = defaultFunctions;

  constructor({ functions, ...options } = {}) {
    super(options);

    if (functions !== undefined) {
      assertFunctionRegistry(functions);
      this.functions = functions;
    }
  }

  getTree() {
    const cst = super.getTree();
    return transformCSTtoAST(cst, transformers, {
      parent: null,
      path: [],
      functions: this.functions,
    });
  }
}

export default ASTTranslator;
