/** Result a form action returns to useActionState when it does not redirect. */
export type FormState = {
  /** Message for the whole form. */
  error?: string;
  /** Success message (the form resets itself after a successful action). */
  message?: string;
  /** Optional client-side navigation target after showing the toast. */
  redirectTo?: string;
  /** Message per field name. */
  fieldErrors?: Record<string, string>;
  /** Submitted values to refill the form (never passwords). */
  values?: Record<string, string>;
} | null;
