module.exports = {
  testEnvironment: "jsdom",
  testMatch: ["**/test/test_*.js"],
  transform: { "^.+\\.js$": "<rootDir>/jest-esbuild.cjs" },
  transformIgnorePatterns: ["/node_modules/(?!lodash-es)"],
};
