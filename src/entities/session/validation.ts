import { z } from 'zod';
export const names = {
  fullname: z.string().trim().min(8, 'Use at least 8 characters.'),
  username: z
    .string()
    .trim()
    .regex(/^[A-Za-z]{6,}[0-9@#$%^&*]+$/, 'Use at least 6 letters, then digits or @#$%^&*.'),
};
export const password = z
  .string()
  .regex(
    /^[A-Z][A-Za-z1-9]{5,}[@#$%^&*]+$/,
    'Start with a capital, add at least 5 letters or digits (1–9), then end with @#$%^&*.',
  );
