// Builds of the apps from before the October 2026 security fixes do not send
// what the server now asks for: a sign-in token when they open a socket
// connection, and the proof of a verified mobile number when a customer
// signs up. ALLOW_OLD_APP_BUILDS=true lets those builds keep working the
// old, unchecked way while people update. Leave it unset once the new
// builds are out: while it is on, those checks can be skipped by anyone.
export const allowOldAppBuilds = (): boolean => process.env.ALLOW_OLD_APP_BUILDS === 'true';
