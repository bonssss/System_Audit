const TEST_FOLDER = /(?:^|\/)(?:tests?|__tests__|__mocks__|__fixtures__|specs?|e2e|cypress|fixtures|testdata)\//i;
const TEST_FILE = /(?:\.(?:test|spec|cy|e2e)\.[a-z]+|_test\.(?:go|py|rb)|_spec\.rb|(?:^|\/)(?:test_[^/]*|tests|conftest)\.py|[a-z0-9]Tests?\.(?:java|kt|cs|php))$/;

/** Whether a path, relative to the project, belongs to automated tests */
export function isTestPath(path: string): boolean {
  return TEST_FOLDER.test(path) || TEST_FILE.test(path);
}
