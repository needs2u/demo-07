// The key every sign-in token is signed and checked with. It used to fall
// back to the fixed string 'fallback_secret' when JWT_SECRET was not set,
// and anyone who knew that string could sign themselves an admin token. The
// server now refuses to start without a real one (see checkJwtSecret, run
// at startup in server.ts).
export const jwtSecret = (): string => {
  const secret = process.env.JWT_SECRET;
  if (!secret || secret === 'fallback_secret') {
    throw new Error('JWT_SECRET is not set. Set it to a long random value in the server environment.');
  }
  return secret;
};

// Run once at startup, after the environment is loaded.
export const checkJwtSecret = (): void => {
  const secret = jwtSecret();
  if (secret.length < 32) {
    console.warn('[Security] JWT_SECRET is shorter than 32 characters. Use a long random value (e.g. `openssl rand -hex 32`).');
  }
};
