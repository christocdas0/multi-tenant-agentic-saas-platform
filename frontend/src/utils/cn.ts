import { type ClassValue, clsx } from 'clsx';
import { twMerge } from 'tailwind-merge';

// ── cn utility ────────────────────────────────────────────────────────────────
// Merge conditional Tailwind class names without conflicts.

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}
