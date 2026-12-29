// @ts-check
const fluentPlugin = require('@fluentui/eslint-plugin');

/** @type {import("eslint").Linter.Config[]} */
module.exports = [
  ...fluentPlugin.configs['flat/react'],
  {
    // Rules about React which misfire on Solid's APIs of the same name.
    files: ['src/solid/**/*.ts'],
    rules: {
      '@typescript-eslint/no-restricted-types': 'off',
      '@fluentui/react-components/enforce-use-client': 'off',
    },
  },
];
