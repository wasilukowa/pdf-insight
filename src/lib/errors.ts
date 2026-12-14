/** Błąd z komunikatem po polsku, który można bezpiecznie pokazać użytkownikowi. */
export class UserFacingError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "UserFacingError";
  }
}

export const toUserMessage = (error: unknown): string =>
  error instanceof UserFacingError ? error.message : "Coś poszło nie tak. Spróbuj ponownie.";
