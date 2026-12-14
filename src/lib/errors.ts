interface UserFacingErrorOptions {
  /** Czy ponowienie tej samej analizy ma sens (np. nie ma przy wyczerpanym limicie). */
  retryable?: boolean;
}

/** Błąd z komunikatem po polsku, który można bezpiecznie pokazać użytkownikowi. */
export class UserFacingError extends Error {
  readonly retryable: boolean;

  constructor(message: string, options: UserFacingErrorOptions = {}) {
    super(message);
    this.name = "UserFacingError";
    this.retryable = options.retryable ?? true;
  }
}

export const toUserMessage = (error: unknown): string =>
  error instanceof UserFacingError ? error.message : "Coś poszło nie tak. Spróbuj ponownie.";

/** Nieznane błędy (np. sieć) traktujemy jako możliwe do ponowienia. */
export const isRetryable = (error: unknown): boolean =>
  !(error instanceof UserFacingError) || error.retryable;
