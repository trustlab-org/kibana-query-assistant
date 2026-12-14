require('@kbn/babel-register').install();

module.exports = {
  root: true,
  extends: ['@kbn/eslint-config', 'plugin:@elastic/eui/recommended'],
  rules: {
    '@kbn/eslint/require-license-header': 'off',

    // Existing code predates Kibana's prettier config; reformat in one separate PR, then remove this line.
    'prettier/prettier': 'off',

    // Style rules with existing violations. Kept as warnings until cleaned up.
    '@kbn/imports/uniform_imports': 'warn',
    '@typescript-eslint/consistent-type-definitions': 'warn',
    '@typescript-eslint/member-ordering': 'warn',
    '@typescript-eslint/no-var-requires': 'warn',
    'dot-notation': 'warn',
    'import/order': 'warn',
    'max-classes-per-file': 'warn',
    'no-bitwise': 'warn',
    'spaced-comment': 'warn',
  },
  overrides: [
    {
      // These import 'zod' directly; Kibana expects '@kbn/zod'. Remove after migrating.
      files: ['common/schemas/**/*.ts'],
      rules: {
        '@kbn/eslint/module_migration': 'off',
      },
    },
  ],
};
