/** Only KIIT Google accounts can sign in; the database enforces it too. */
export const KIIT_DOMAIN = "kiit.ac.in";

export const isKiitEmail = (email: string | null | undefined) =>
  !!email && email.trim().toLowerCase().endsWith(`@${KIIT_DOMAIN}`);

/** KIIT student emails are <roll>@kiit.ac.in, so the roll number comes free. */
export const rollFromEmail = (email: string | null | undefined) =>
  /^(\d{6,10})@kiit\.ac\.in$/i.exec(email?.trim() ?? "")?.[1] ?? "";
