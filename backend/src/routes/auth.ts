import express, { Response, RequestHandler } from 'express';
import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';
import prisma from '../prismaClient';
import { authenticateToken, AuthRequest } from '../middleware/auth';
import { sendTwilioOTP, verifyTwilioOTP, sendPhoneChangeOTP, verifyPhoneChangeOTP, OtpTooSoon } from '../lib/twilioVerify';
import { isSmsConfigured, toIndianMobile } from '../lib/sms';
import { verifySupabaseAccessToken } from '../lib/verifySupabaseUser';
import { rateLimit, tooOften } from '../lib/rateLimit';
import { allowOldAppBuilds } from '../lib/appCompat';
import { jwtSecret } from '../lib/jwtSecret';


const router = express.Router();

// Proof, handed to /register, that the new customer confirmed the mobile
// number with an OTP (see verify-otp). /register used to take any number, so
// anyone could open an account on someone else's number before its owner
// did, set its password, and share the account once the owner signed in.
// Signed with its own secret, so it can never pass as a sign-in token.
const signupTokenSecret = () => `${jwtSecret()}:customer-signup`;
const signSignupToken = (phone: string) => jwt.sign({ phone }, signupTokenSecret(), { expiresIn: '30m' });
const signupTokenMatches = (token: unknown, phone: string): boolean => {
  if (typeof token !== 'string') return false;
  try {
    return (jwt.verify(token, signupTokenSecret()) as { phone?: string }).phone === phone;
  } catch {
    return false;
  }
};

const otpTooSoon = (res: Response, error: unknown): boolean => {
  if (!(error instanceof OtpTooSoon)) return false;
  res.setHeader('Retry-After', String(error.retryAfterSeconds));
  res.status(429).json({ message: error.message });
  return true;
};

// Password sign-ins for one account (by number or email): 10 per 15 minutes.
const tooManySignIns = async (res: Response, key: string): Promise<boolean> => {
  const wait = await tooOften(`sign-in:${key}`, 10, 15 * 60 * 1000);
  if (wait === null) return false;
  res.setHeader('Retry-After', String(wait));
  res.status(429).json({ message: 'Too many sign-in attempts. Please wait a few minutes and try again.' });
  return true;
};

// Login/session blocking is keyed purely on isDeleted — set only once an
// admin actually approves a deletion request (see accountDeletion.ts). A
// merely-Pending request must NOT block anything: DeleteAccountModal.tsx
// explicitly tells the user "your account stays active and usable until
// an admin approves it", and this used to silently contradict that by
// blocking login the moment the request was filed, before any admin had
// acted on it at all.

const register: RequestHandler = async (req, res): Promise<void> => {
  try {
    const { name, email, password, phone } = req.body;
    
    if (!phone) {
      res.status(400).json({ message: 'Mobile number is required for registration' });
      return;
    }
    
    const cleanPhone = String(phone).replace(/\D/g, '').slice(-10);
    if (cleanPhone.length !== 10) {
      res.status(400).json({ message: 'Enter a valid 10-digit mobile number' });
      return;
    }

    if (!allowOldAppBuilds() && !signupTokenMatches(req.body.signupToken, cleanPhone)) {
      res.status(400).json({ message: 'Please verify your mobile number with the OTP first. If the app does not ask for an OTP, update Needs2U to the latest version.' });
      return;
    }

    // Check if phone number already registered
    const existingPhone = await prisma.user.findFirst({
      where: {
        OR: [
          { phone: cleanPhone },
          { phone: `+91${cleanPhone}` },
          { phone: { endsWith: cleanPhone } }
        ]
      }
    });
    if (existingPhone) {
      res.status(400).json({ message: 'An account with this mobile number already exists. Please log in.' });
      return;
    }

    const cleanEmail = email && String(email).trim().length > 0 ? String(email).trim().toLowerCase() : null;
    if (cleanEmail) {
      const existingEmail = await prisma.user.findFirst({ where: { email: cleanEmail } });
      if (existingEmail) {
        res.status(400).json({ message: 'An account with this email already exists' });
        return;
      }
    }

    // Use user-supplied email or a fallback placeholder to satisfy the unique non-null DB constraint
    const registrationEmail = cleanEmail || `${cleanPhone}@user.needs2u.com`;
    const registrationPhone = cleanPhone;
    const registrationName = name && String(name).trim().length > 0 ? String(name).trim() : 'Customer';
    
    const salt = await bcrypt.genSalt(10);
    const passwordHash = password ? await bcrypt.hash(password, salt) : '';
    
    const newUser = await prisma.user.create({
      data: {
        name: registrationName,
        email: registrationEmail,
        passwordHash,
        phone: registrationPhone,
        role: 'customer',
        walletBalance: 0
      }
    });
    
    const token = jwt.sign(
      { id: newUser.id, role: newUser.role }, 
      jwtSecret(), 
      { expiresIn: '30d' }
    );
    res.status(201).json({ 
      token, 
      user: { id: newUser.id, _id: newUser.id, name: newUser.name, email: newUser.email, phone: newUser.phone, role: newUser.role, walletBalance: newUser.walletBalance } 
    });
  } catch (error) {
    console.error('Registration error:', error);
    res.status(500).json({ message: 'Server error during registration' });
  }
};

const login: RequestHandler = async (req, res): Promise<void> => {
  try {
    const { email, password, phone, mobileNumber } = req.body;
    
    const rawIdentifier = email || phone || mobileNumber;
    
    if (!rawIdentifier) {
      res.status(400).json({ message: 'Mobile number or email is required' });
      return;
    }

    const isEmail = String(rawIdentifier).includes('@');
    const cleanPhone = String(rawIdentifier).replace(/\D/g, '').slice(-10);
    if (await tooManySignIns(res, isEmail ? String(rawIdentifier).trim().toLowerCase() : cleanPhone)) return;
    if (typeof password !== 'string' || !password) {
      res.status(400).json({ message: 'Invalid credentials' });
      return;
    }
    
    const user = await prisma.user.findFirst({ 
      where: { 
        OR: [
          ...(isEmail ? [{ email: String(rawIdentifier).trim().toLowerCase() }] : []),
          ...(cleanPhone.length === 10 ? [
            { phone: cleanPhone },
            { phone: `+91${cleanPhone}` },
            { phone: `+91 ${cleanPhone.substring(0, 5)} ${cleanPhone.substring(5)}` },
            { phone: { endsWith: cleanPhone } }
          ] : [])
        ]
      } 
    });
    if (!user) {
      res.status(400).json({ message: 'Invalid credentials' });
      return;
    }
    if (user.isDeleted) {
      res.status(403).json({ message: 'This account has been deleted.' });
      return;
    }

    const isMatch = await bcrypt.compare(password, user.passwordHash);
    if (!isMatch) {
      res.status(400).json({ message: 'Invalid credentials' });
      return;
    }
    
    const token = jwt.sign(
      { id: user.id, role: user.role }, 
      jwtSecret(), 
      { expiresIn: '30d' }
    );
    res.status(200).json({ 
      token, 
      user: { id: user.id, _id: user.id, name: user.name, email: user.email, phone: user.phone, role: user.role, walletBalance: user.walletBalance } 
    });
  } catch (error) {
    res.status(500).json({ message: 'Server error' });
  }
};

const getMe = async (req: AuthRequest, res: Response): Promise<void> => {
  try {
    if (!req.user?.id) {
      res.status(401).json({ message: 'Unauthorized' });
      return;
    }

    const user = await prisma.user.findUnique({ where: { id: req.user.id } });
    if (!user) {
      res.status(404).json({ message: 'User not found' });
      return;
    }
    // A still-valid JWT (30-day expiry) shouldn't keep working once the
    // account is soft-deleted mid-session — checkAuth() calls this on every
    // app start, so this is the point that actually revokes access rather
    // than waiting for the token to expire naturally.
    if (user.isDeleted) {
      res.status(403).json({ message: 'This account has been deleted.' });
      return;
    }

    // eslint-disable-next-line @typescript-eslint/no-unused-vars
    const { passwordHash, ...safeUser } = user;
    res.status(200).json({ ...safeUser, _id: safeUser.id });
  } catch (error) {
    res.status(500).json({ message: 'Server error' });
  }
};

const sendOtpHandler: RequestHandler = async (req, res): Promise<void> => {
  try {
    const { phone, email } = req.body;
    // Phone is the primary/required identifier for SMS OTP.
    // Email is optional — used only for user-lookup (to select CUSTOMER_LOGIN vs
    // CUSTOMER_SIGNUP template) when the account was registered with an email.
    if (!phone) {
      res.status(400).json({ message: 'Mobile number is required to send an OTP' });
      return;
    }
    const phoneDigits = String(phone).replace(/\D/g, '').slice(-10);
    if (phoneDigits.length !== 10) {
      res.status(400).json({ message: 'Enter a valid 10-digit mobile number' });
      return;
    }
    // Pick SMS template based on whether this phone/email is an existing customer
    const accountForPhone = await prisma.user.findFirst({
      where: { phone: { endsWith: phoneDigits } },
      select: { id: true, email: true },
    });
    const existing = accountForPhone || (email
      ? await prisma.user.findFirst({ where: { email: { equals: String(email).trim(), mode: 'insensitive' as const } }, select: { id: true } })
      : null);
    // OTP is always sent to phone via SMS; email is the fallback when the SMS
    // cannot go out. For a number that already has an account, that is the
    // account's own email, never one typed in the request: the code signs in
    // to that account, so anyone could have had it sent to them.
    const deliveryEmail = accountForPhone ? (accountForPhone.email || undefined) : (email ? String(email).trim() : undefined);
    await sendTwilioOTP(phoneDigits, deliveryEmail, {
      smsTemplate: existing ? 'CUSTOMER_LOGIN' : 'CUSTOMER_SIGNUP',
      phone: phoneDigits,
    });
    res.status(200).json({ success: true, message: 'OTP sent to your mobile number via SMS' });
  } catch (error: any) {
    if (otpTooSoon(res, error)) return;
    console.error('Error sending OTP:', error);
    res.status(500).json({ message: error?.message || 'Failed to send OTP' });
  }
};

const verifyOtpHandler: RequestHandler = async (req, res): Promise<void> => {
  try {
    const { phone, email, otp } = req.body;
    // The number first: send-otp always stores the code under it, so a
    // sign-up that also gave an email was checked against the wrong key.
    const identifier = String(phone || email || '');
    if (!identifier || !otp) {
      res.status(400).json({ message: 'Email/Phone and OTP are required' });
      return;
    }

    const verification = await verifyTwilioOTP(identifier, otp);
    if (verification.status !== 'approved') {
      // Was always the generic 'Invalid OTP' regardless of the real reason
      // (expired, never requested, or actually wrong) — surfacing
      // verification.message instead of masking it makes an expired code
      // distinguishable from a mistyped one, both server-side in logs and to
      // the user in the app.
      res.status(400).json({ message: verification.message || 'Invalid OTP' });
      return;
    }

    const isEmail = identifier.includes('@');
    
    let user;
    if (isEmail) {
      user = await prisma.user.findFirst({ where: { email: identifier } });
    } else {
      const cleanPhone = identifier.replace(/\D/g, '').slice(-10);
      user = await prisma.user.findFirst({
        where: {
          OR: [
            { phone: `+91${cleanPhone}` },
            { phone: cleanPhone },
            { phone: { endsWith: cleanPhone } }
          ]
        }
      });
    }

    if (user && user.isDeleted) {
      res.status(403).json({ message: 'This account has been deleted.' });
      return;
    }

    if (user) {
      const token = jwt.sign(
        { id: user.id, role: user.role },
        jwtSecret(),
        { expiresIn: '30d' }
      );
      res.status(200).json({
        success: true,
        exists: true,
        token,
        user: { id: user.id, _id: user.id, name: user.name, email: user.email, phone: user.phone, role: user.role, walletBalance: user.walletBalance }
      });
    } else {
      const verifiedPhone = isEmail ? null : identifier.replace(/\D/g, '').slice(-10);
      res.status(200).json({
        success: true,
        exists: false,
        identifier: identifier,
        ...(verifiedPhone && { signupToken: signSignupToken(verifiedPhone) }),
        message: 'OTP verified. Redirecting to register.'
      });
    }
  } catch (error) {
    console.error('Error verifying OTP:', error);
    res.status(500).json({ message: 'Verification failed' });
  }
};

// Google Sign-In — mirrors verifyOtpHandler's "exists / doesn't exist"
// contract. Not auto-registering on a fresh Google email, consistent with
// how OTP login already behaves here (an unmatched identifier goes to
// registration, it doesn't silently create an account).
const googleLoginHandler: RequestHandler = async (req, res): Promise<void> => {
  try {
    const { accessToken } = req.body;
    if (!accessToken) {
      res.status(400).json({ message: 'accessToken is required' });
      return;
    }

    const googleUser = await verifySupabaseAccessToken(accessToken);
    const user = await prisma.user.findFirst({ where: { email: googleUser.email } });

    if (user && user.isDeleted) {
      res.status(403).json({ message: 'This account has been deleted.' });
      return;
    }

    if (user) {
      const token = jwt.sign(
        { id: user.id, role: user.role },
        jwtSecret(),
        { expiresIn: '30d' }
      );
      res.status(200).json({
        success: true,
        exists: true,
        token,
        user: { id: user.id, _id: user.id, name: user.name, email: user.email, phone: user.phone, role: user.role, walletBalance: user.walletBalance }
      });
    } else {
      res.status(200).json({
        success: true,
        exists: false,
        email: googleUser.email,
        name: googleUser.name,
        message: 'No account found for this Google email. Please register.'
      });
    }
  } catch (error: any) {
    console.error('Error in google-login:', error?.response?.data || error.message);
    res.status(401).json({ message: 'Google sign-in verification failed' });
  }
};

const resetPasswordHandler: RequestHandler = async (req, res): Promise<void> => {
  try {
    const { email, phone, otp, newPassword } = req.body;
    const cleanPhone = phone ? String(phone).replace(/\D/g, '').slice(-10) : '';
    const cleanEmail = email ? String(email).trim().toLowerCase() : '';
    const identifier = cleanPhone || cleanEmail;

    if (!identifier || !newPassword) {
      res.status(400).json({ message: 'Mobile number and new password are required' });
      return;
    }

    if (!otp) {
      res.status(400).json({ message: 'Verification code (OTP) is required' });
      return;
    }

    const verification = await verifyTwilioOTP(identifier, otp);
    if (verification.status !== 'approved') {
      res.status(400).json({ message: verification.message || 'Invalid or expired OTP code' });
      return;
    }

    const salt = await bcrypt.genSalt(10);
    const passwordHash = await bcrypt.hash(newPassword, salt);

    // Only the account the code was checked for: the number when one was
    // sent, else the email. Matching either one let a code for your own
    // number reset the password of whoever owns the email you also sent.
    const user = await prisma.user.findFirst({
      where: cleanPhone
        ? {
            OR: [
              { phone: cleanPhone },
              { phone: `+91${cleanPhone}` },
              { phone: `+91 ${cleanPhone.substring(0, 5)} ${cleanPhone.substring(5)}` },
              { phone: { endsWith: cleanPhone } }
            ]
          }
        : { email: cleanEmail }
    });

    if (!user) {
      res.status(404).json({ message: 'No user account found for this mobile number' });
      return;
    }

    await prisma.user.update({
      where: { id: user.id },
      data: { passwordHash }
    });

    res.status(200).json({ success: true, message: 'Password reset successfully! Please login.' });
  } catch (error) {
    console.error('Error resetting password:', error);
    res.status(500).json({ message: 'Failed to reset password' });
  }
};

const sendChangePasswordOtpHandler = async (req: AuthRequest, res: Response): Promise<void> => {
  try {
    if (!req.user?.id) {
      res.status(401).json({ message: 'Unauthorized' });
      return;
    }

    const user = await prisma.user.findUnique({
      where: { id: req.user.id }
    });

    if (!user) {
      res.status(404).json({ message: 'User account not found' });
      return;
    }

    const phoneDigits = user.phone ? user.phone.replace(/\D/g, '').slice(-10) : null;
    const identifier = phoneDigits || user.email;
    if (!identifier) {
      res.status(400).json({ message: 'No registered mobile or email found for this account' });
      return;
    }

    await sendTwilioOTP(identifier, user.email || undefined, { smsTemplate: 'CHANGE_PASSWORD', phone: user.phone });

    // Prefer to show masked phone; fall back to email if phone not on file
    const phone = user.phone;
    const maskedTarget = phone
      ? `+91 ${phone.replace(/\D/g, '').slice(-10).replace(/^(\d{2})(\d{4})(\d{4})$/, '$1****$3')}`
      : user.email
        ? user.email.replace(/^(.)(.*)(@.*)$/, (_m: string, first: string, middle: string, domain: string) => `${first}${'*'.repeat(Math.max(1, middle.length))}${domain}`)
        : 'your registered contact';

    res.status(200).json({
      success: true,
      message: `Verification code sent to ${maskedTarget}`,
      target: maskedTarget,
      email: user.email || null,
      phone: user.phone || null
    });
  } catch (error: any) {
    if (otpTooSoon(res, error)) return;
    console.error('Error sending change password OTP:', error);
    res.status(500).json({ message: error?.message || 'Failed to send OTP' });
  }
};

const changePasswordHandler = async (req: AuthRequest, res: Response): Promise<void> => {
  try {
    if (!req.user?.id) {
      res.status(401).json({ message: 'Unauthorized' });
      return;
    }

    const { otp, newPassword } = req.body;
    if (!otp) {
      res.status(400).json({ message: 'Verification code (OTP) is required' });
      return;
    }

    if (!newPassword || typeof newPassword !== 'string' || newPassword.length < 6) {
      res.status(400).json({ message: 'New password must be at least 6 characters long' });
      return;
    }

    const user = await prisma.user.findUnique({
      where: { id: req.user.id }
    });

    if (!user) {
      res.status(404).json({ message: 'User account not found' });
      return;
    }

    const phoneDigits = user.phone ? user.phone.replace(/\D/g, '').slice(-10) : null;
    const identifier = phoneDigits || user.email;
    if (!identifier) {
      res.status(400).json({ message: 'No registered mobile or email found on this account' });
      return;
    }

    const verification = await verifyTwilioOTP(identifier, otp);
    if (verification.status !== 'approved') {
      res.status(400).json({ message: verification.message || 'Invalid or expired OTP code' });
      return;
    }

    const salt = await bcrypt.genSalt(10);
    const passwordHash = await bcrypt.hash(newPassword, salt);

    await prisma.user.update({
      where: { id: user.id },
      data: { passwordHash }
    });

    res.status(200).json({ success: true, message: 'Password updated successfully!' });
  } catch (error: any) {
    console.error('Error changing password:', error);
    res.status(500).json({ message: error?.message || 'Failed to change password' });
  }
};

// Per address, on top of the per-number and per-code limits above. Kept
// generous: many mobile users share one address.
router.post('/register', rateLimit('register', 20, 60 * 60 * 1000), register);
router.post('/login', rateLimit('login', 50, 15 * 60 * 1000), login);
router.post('/send-otp', rateLimit('send-otp', 30, 15 * 60 * 1000), sendOtpHandler);
router.post('/verify-otp', rateLimit('verify-otp', 60, 15 * 60 * 1000), verifyOtpHandler);
router.post('/google-login', rateLimit('google-login', 50, 15 * 60 * 1000), googleLoginHandler);
router.post('/reset-password', rateLimit('reset-password', 30, 15 * 60 * 1000), resetPasswordHandler);
router.post('/send-change-password-otp', authenticateToken, sendChangePasswordOtpHandler as RequestHandler);
router.post('/change-password', authenticateToken, changePasswordHandler as RequestHandler);
router.get('/me', authenticateToken, getMe as RequestHandler);

const updateMe = async (req: AuthRequest, res: Response): Promise<void> => {
  try {
    if (!req.user?.id) {
      res.status(401).json({ message: 'Unauthorized' });
      return;
    }
    // The password is no longer changed here: this needed no OTP and no
    // current password, so a stolen session could lock the owner out. The
    // app changes it through /change-password (with an OTP).
    const { name, email, phone, avatar, expoPushToken } = req.body;
    const cleanEmail = typeof email === 'string' && email.trim() ? email.trim().toLowerCase() : null;

    // Check if email is being updated to an existing one
    if (cleanEmail) {
      const existing = await prisma.user.findFirst({ where: { email: { equals: cleanEmail, mode: 'insensitive' } }, select: { id: true } });
      if (existing && existing.id !== req.user.id) {
        res.status(400).json({ message: 'Email already in use' });
        return;
      }
    }

    // The number is how the account signs in (OTP), so a new one must be
    // confirmed with a code sent to it: /phone-change/send-otp and
    // /phone-change/verify. It used to change here with no check, so a
    // stolen session could move the account to another number for good.
    // Sending the current number again changes nothing.
    let newPhone: string | undefined;
    if (phone) {
      const digits = String(phone).replace(/\D/g, '').slice(-10);
      if (digits.length !== 10) {
        res.status(400).json({ message: 'Enter a valid 10-digit mobile number' });
        return;
      }
      const current = await prisma.user.findUnique({ where: { id: req.user.id }, select: { phone: true } });
      if (digits !== String(current?.phone || '').replace(/\D/g, '').slice(-10)) {
        if (!allowOldAppBuilds()) {
          res.status(400).json({ message: 'Please verify your new mobile number with the OTP sent to it. If the app does not ask for one, update Needs2U to the latest version.' });
          return;
        }
        // A number already on another account would make OTP sign-in for
        // that number pick either account.
        const existing = await prisma.user.findFirst({ where: { phone: { endsWith: digits }, NOT: { id: req.user.id } }, select: { id: true } });
        if (existing) {
          res.status(400).json({ message: 'This mobile number is already used by another account' });
          return;
        }
        newPhone = String(phone);
      }
    }

    const updatedUser = await prisma.user.update({
      where: { id: req.user.id },
      data: {
        ...(name && { name }),
        ...(cleanEmail && { email: cleanEmail }),
        ...(newPhone && { phone: newPhone }),
        ...(avatar && { avatar }),
        ...(expoPushToken !== undefined && { expoPushToken }),
      }
    });

    const { passwordHash: _, ...safeUser } = updatedUser;
    res.status(200).json({ ...safeUser, _id: safeUser.id });
  } catch (error) {
    res.status(500).json({ message: 'Server error' });
  }
};

// An admin with their role and category. `include` read those one after the
// other, each a round trip to the database; here all three are read at once.
const findAdminWithAccess = async (where: { id: string } | { username: string }) => {
  const [admin, role, category] = await Promise.all([
    prisma.adminUser.findUnique({ where }),
    prisma.role.findFirst({ where: { adminUsers: { some: where } } }),
    prisma.category.findFirst({ where: { adminUsers: { some: where } } }),
  ]);
  return admin && { ...admin, role, category };
};

const adminLogin: RequestHandler = async (req, res): Promise<void> => {
  try {
    const { username, password } = req.body;
    if (typeof username !== 'string' || typeof password !== 'string' || !username || !password) {
      res.status(400).json({ message: 'Username and password required' });
      return;
    }
    // Looked up while the sign-in limit is checked, rather than after it.
    const lookup = findAdminWithAccess({ username });
    lookup.catch(() => undefined); // awaited below unless the limit was hit
    if (await tooManySignIns(res, `admin:${username.trim().toLowerCase()}`)) return;

    const admin = await lookup;
    
    if (!admin) {
      res.status(400).json({ message: 'Invalid credentials' });
      return;
    }
    
    const isMatch = await bcrypt.compare(password, admin.passwordHash);
    if (!isMatch) {
      res.status(400).json({ message: 'Invalid credentials' });
      return;
    }
    
    // Was just { id, role: 'admin' } — the role/permission editor in
    // admin/src/routes/roles.tsx had no effect on anything, since the token
    // never carried what it configured. Every admin could do anything any
    // other admin could, regardless of assigned permissions or category
    // scope.
    // A null roleId is the established "super-admin, no role assigned"
    // convention (see AdminUser.roleId/categoryId nullability) — leaving
    // permissions undefined for that case (rather than []) is what makes
    // requirePermission's legacy-token fallback treat them as unrestricted,
    // instead of baking in an empty array that would lock them out of
    // every permission-gated route including role/admin management itself.
    const token = jwt.sign(
      { id: admin.id, role: 'admin', permissions: admin.roleId ? (admin.role?.permissions || []) : undefined, categoryId: admin.categoryId || null },
      jwtSecret(),
      { expiresIn: '30d' }
    );
    
    const { passwordHash, ...safeAdmin } = admin;
    res.status(200).json({ token, admin: safeAdmin });
  } catch (error) {
    res.status(500).json({ message: 'Server error' });
  }
};

const getAdminMe = async (req: AuthRequest, res: Response): Promise<void> => {
  try {
    if (!req.user?.id) {
      res.status(401).json({ message: 'Unauthorized' });
      return;
    }

    const admin = await findAdminWithAccess({ id: req.user.id });
    if (!admin) {
      res.status(404).json({ message: 'Admin not found' });
      return;
    }
    
    const { passwordHash, ...safeAdmin } = admin;
    res.status(200).json(safeAdmin);
  } catch (error) {
    res.status(500).json({ message: 'Server error' });
  }
};

router.put('/me', authenticateToken, updateMe as RequestHandler);

// Changing the mobile number: a code by SMS to the new number, then that
// code. Only SMS proves the number; there is no email fallback here.
const PHONE_CHANGE_SMS = 'CUSTOMER_SIGNUP';
const numberTakenByOther = async (mobile: string, userId: string) =>
  !!(await prisma.user.findFirst({ where: { phone: { endsWith: mobile }, NOT: { id: userId } }, select: { id: true } }));

const sendPhoneChangeOtpHandler = async (req: AuthRequest, res: Response): Promise<void> => {
  try {
    const user = req.user?.id ? await prisma.user.findUnique({ where: { id: req.user.id }, select: { id: true, phone: true } }) : null;
    if (!user) {
      res.status(404).json({ message: 'User account not found' });
      return;
    }
    const mobile = toIndianMobile(req.body?.phone);
    if (!mobile) {
      res.status(400).json({ message: 'Enter a valid 10-digit mobile number' });
      return;
    }
    if (mobile === String(user.phone || '').replace(/\D/g, '').slice(-10)) {
      res.status(400).json({ message: 'This is already your mobile number.' });
      return;
    }
    if (await numberTakenByOther(mobile, user.id)) {
      res.status(400).json({ message: 'This mobile number is already used by another account' });
      return;
    }
    if (!isSmsConfigured(PHONE_CHANGE_SMS)) {
      res.status(503).json({ message: 'A code cannot be sent by SMS right now, so the mobile number cannot be changed. Please try again later.' });
      return;
    }
    await sendPhoneChangeOTP(`user:${user.id}`, mobile, PHONE_CHANGE_SMS);
    res.json({ success: true, message: `Code sent by SMS to +91 ${mobile}` });
  } catch (error: any) {
    if (otpTooSoon(res, error)) return;
    console.error('Error sending phone change OTP:', error?.message || error);
    res.status(502).json({ message: 'Could not send the code by SMS. Please try again in a moment.' });
  }
};

const verifyPhoneChangeHandler = async (req: AuthRequest, res: Response): Promise<void> => {
  try {
    const mobile = toIndianMobile(req.body?.phone);
    const otp = String(req.body?.otp || '').trim();
    if (!req.user?.id || !mobile || !otp) {
      res.status(400).json({ message: 'The new mobile number and the code are required.' });
      return;
    }
    const verification = await verifyPhoneChangeOTP(`user:${req.user.id}`, mobile, otp);
    if (verification.status !== 'approved') {
      res.status(400).json({ message: verification.message || 'Invalid code.' });
      return;
    }
    if (await numberTakenByOther(mobile, req.user.id)) {
      res.status(400).json({ message: 'This mobile number is already used by another account' });
      return;
    }
    const updatedUser = await prisma.user.update({ where: { id: req.user.id }, data: { phone: mobile } });
    const { passwordHash: _, ...safeUser } = updatedUser;
    res.json({ ...safeUser, _id: safeUser.id });
  } catch (error) {
    console.error('Error verifying phone change OTP:', error);
    res.status(500).json({ message: 'Server error' });
  }
};

router.post('/phone-change/send-otp', authenticateToken, rateLimit('phone-change-send', 10, 60 * 60 * 1000), sendPhoneChangeOtpHandler as RequestHandler);
router.post('/phone-change/verify', authenticateToken, rateLimit('phone-change-verify', 30, 15 * 60 * 1000), verifyPhoneChangeHandler as RequestHandler);
router.post('/admin/login', rateLimit('admin-login', 30, 15 * 60 * 1000), adminLogin);
router.get('/admin/me', authenticateToken, getAdminMe as RequestHandler);

export default router;
