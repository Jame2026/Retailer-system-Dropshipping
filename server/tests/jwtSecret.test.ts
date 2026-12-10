import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { jwtSecretProblem, MIN_JWT_SECRET_LENGTH } from '../config/secrets.js';

describe('jwtSecretProblem', () => {
  it('rejects secrets shorter than 256 bits', () => {
    assert.match(jwtSecretProblem('a'.repeat(MIN_JWT_SECRET_LENGTH - 1)) ?? '', /at least 32/);
  });

  it('rejects placeholder text even when long enough', () => {
    assert.match(jwtSecretProblem('super-secret-jwt-key-replace-in-production') ?? '', /placeholder/);
    assert.match(jwtSecretProblem('replace-with-a-long-random-secret-value') ?? '', /placeholder/);
  });

  it('accepts a long random secret', () => {
    assert.equal(jwtSecretProblem('9f3b7c1e5a2d48f6b0c9e7d1a3f5b8c2e4d6a8f0b1c3d5e7'), null);
  });
});