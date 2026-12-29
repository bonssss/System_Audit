import assert from 'node:assert/strict';
import { test } from 'node:test';
import { ProjectScanner } from '../src/index';

async function fieldsWithoutIndex(indexes: string) {
  const content = `model Post {
  id        String @id
  authorId  String
  topicId   String
  ruleId    String
  author    User   @relation(fields: [authorId], references: [id])
  topic     Topic  @relation(fields: [topicId], references: [id])
  ${indexes}
}
model Other {
  id        String @id
  @@index([authorId])
}
`;
  const { issues } = await new ProjectScanner().runScan([{ path: 'schema.prisma', content, size: content.length }], { projectId: 'p' });
  return issues.filter((i) => i.ruleId === 'DB-INDEX-001').map((i) => i.location.snippet!.split(/\s+/)[0]);
}

test('only relation fields without an index of their own are reported', async () => {
  assert.deepEqual(await fieldsWithoutIndex(''), ['authorId', 'topicId']);
  assert.deepEqual(await fieldsWithoutIndex('@@index([authorId])\n  @@index([topicId, id])'), []);
  // Being second in an index does not help lookups
  assert.deepEqual(await fieldsWithoutIndex('@@unique([authorId, topicId])'), ['topicId']);
});
