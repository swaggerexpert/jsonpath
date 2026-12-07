// Well-formed JSONPaths using functions that are not defined in the default
// function registry. They are valid only when the functions are registered.
export const functions = {
  bar: () => undefined,
  bnl: () => undefined,
  blt: () => undefined,
  bal: () => undefined,
  foo: () => undefined,
  true: () => undefined,
  false: () => undefined,
};

export default [
  // https://www.rfc-editor.org/rfc/rfc9535#section-2.4.9
  '$[?bar(@.a)]',
  '$[?bnl(@.*)]',
  '$[?blt(1==1)]', // https://www.rfc-editor.org/errata/eid8343
  '$[?blt(1)]',
  '$[?bal(1)]',
  // https://www.rfc-editor.org/errata/eid8343
  '$[?foo(1==2)]',
  '$[?true(1)==0]',
  '$[?true(1)==false(0)]',
];
