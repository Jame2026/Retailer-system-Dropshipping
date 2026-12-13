export const MIN_JWT_SECRET_LENGTH = 32;

const PLACEHOLDER_WORDS = ['replace', 'change-me', 'changeme', 'super-secret', 'your-secret', 'example'];

export function jwtSecretProblem(secret: string): string | null {
  if (secret.length < MIN_JWT_SECRET_LENGTH) {
    return `JWT_SECRET must be at least ${MIN_JWT_SECRET_LENGTH} characters in production.`;
  }
  const lower = secret.toLowerCase();
  if (PLACEHOLDER_WORDS.some((word) => lower.includes(word))) {
    return "JWT_SECRET still looks like a placeholder. Make a random one: node -e \"console.log(require('crypto').randomBytes(48).toString('hex'))\"";
  }
  return null;
}