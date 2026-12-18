import { z } from 'zod';
export const names = {
  fullname: z
    .string()
    .trim()
    .min(1, 'Enter your full name.')
    .min(8, 'Use at least 8 characters.'),
  username: z
    .string()
    .trim()
    .min(1, 'Enter a username.')
    .regex(/^[A-Za-z]{6,}[0-9@#$%^&*]+$/, 'Use at least 6 letters, then digits or @#$%^&*.'),
};
export const passwordHint =
  'Start with a capital letter, add 5 or more letters or digits (1–9), then end with a symbol from @#$%^&*.';
export const password = z
  .string()
  .min(1, 'Enter a password.')
  .regex(/^[A-Z][A-Za-z1-9]{5,}[@#$%^&*]+$/, passwordHint);
