import { randomBytes } from 'node:crypto';

/**
 * Prints a fresh PAYMENT_SETTINGS_ENCRYPTION_KEY (DS-37).
 *
 * Changing this key makes every secret already stored in payment_settings
 * unreadable, so generate it once per environment and keep it with the rest of
 * the .env secrets.
 */

const key = randomBytes(32).toString('base64');

console.log('');
console.log('Add this line to server/.env (keep it out of git):');
console.log('');
console.log(`PAYMENT_SETTINGS_ENCRYPTION_KEY=${key}`);
console.log('');
console.log('Replacing an existing key makes stored Stripe secrets unreadable;');
console.log('re-enter them in the admin panel afterwards.');
console.log('');
