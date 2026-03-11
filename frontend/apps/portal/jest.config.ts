export default {
  displayName: 'portal',
  preset: '../../jest.preset.js',
  setupFilesAfterFramework: ['<rootDir>/src/jest.setup.ts'],
  transform: {
    '^.+\\.(ts|mjs|js|html)$': [
      'jest-preset-angular',
      {
        tsconfig: '<rootDir>/tsconfig.spec.json',
        stringifyContentPathRegex: '\\.(html|svg)$',
      },
    ],
  },
};
