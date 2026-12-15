const neostandard = require('neostandard')

module.exports = [
  ...neostandard({ ts: true }),
  {
    files: ['**/*.ts'],
    rules: {
      '@typescript-eslint/no-require-imports': ['error', { allowAsImport: true }],
      'no-use-before-define': 'off'
    }
  }
]
