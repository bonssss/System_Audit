import assert from 'node:assert/strict';
import { test } from 'node:test';
import { detectDockerIssues } from '../src/detectors/docker-k8s';

const unpinned = (dockerfile: string) =>
  detectDockerIssues(dockerfile, 'Dockerfile')
    .filter((i) => i.ruleId === 'DOCK-TAG-001')
    .map((i) => i.location.snippet);

test('images without a version are reported, but not earlier build stages', () => {
  assert.deepEqual(unpinned('FROM node:24-alpine AS base\nFROM base AS build\nFROM base\nFROM scratch'), []);
  assert.deepEqual(unpinned('FROM node\nFROM nginx:latest'), ['FROM node', 'FROM nginx:latest']);
});
