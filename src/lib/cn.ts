/** Łączy klasy CSS, pomijając puste i fałszywe wartości: cn("a", isOn && "b"). */
export const cn = (...classes: (string | false | null | undefined)[]): string =>
  classes.filter(Boolean).join(" ");
