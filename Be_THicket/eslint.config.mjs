import tseslint from 'typescript-eslint';

export default [
  { ignores: ['dist/**', 'coverage/**', 'src/generated/**'] },
  ...tseslint.configs.recommended,
];
