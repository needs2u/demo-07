import express, { Response, RequestHandler } from 'express';
import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';
import prisma from '../prismaClient';
import { authenticateToken, AuthRequest } from '../middleware/auth';
import { sendTwilioOTP, verifyTwilioOTP } from '../lib/twilioVerify';
import { verifySupabaseAccessToken } from '../lib/verifySupabaseUser';


const router = express.Router();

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
      process.env.JWT_SECRET || 'fallback_secret', 
      { expiresIn: '30d' }
    );
    res.status(201).json({ 
      token, 
      user: { id: newUser.id, _id: newUser.id, name: newUser.name, email: newUser.email, phone: newUser.phone, role: newUser.role, walletBalance: newUser.walletBalance } 
    });
  } catch (error) {
    console.error('Registration error:', error);
    res.status(500).json({ message: 'Server error during registration', error });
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
      process.env.JWT_SECRET || 'fallback_secret', 
      { expiresIn: '30d' }
    );
    res.status(200).json({ 
      token, 
      user: { id: user.id, _id: user.id, name: user.name, email: user.email, phone: user.phone, role: user.role, walletBalance: user.walletBalance } 
    });
  } catch (error) {
    res.status(500).json({ message: 'Server error', error });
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
    res.status(500).json({ message: 'Server error', error });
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
    const existing = await prisma.user.findFirst({
      where: {
        OR: [
          ...(email ? [{ email: { equals: String(email).trim(), mode: 'insensitive' as const } }] : []),
          { phone: { endsWith: phoneDigits } },
        ],
      },
      select: { id: true },
    });
    // OTP is always sent to phone via SMS; email delivery is a secondary fallback
    // only if the user already has an email on file and email infra is configured.
    await sendTwilioOTP(phoneDigits, email || undefined, {
      smsTemplate: existing ? 'CUSTOMER_LOGIN' : 'CUSTOMER_SIGNUP',
      phone: phoneDigits,
    });
    res.status(200).json({ success: true, message: 'OTP sent to your mobile number via SMS' });
  } catch (error: any) {
    console.error('Error sending OTP:', error);
    res.status(500).json({ message: error?.message || 'Failed to send OTP' });
  }
};

const verifyOtpHandler: RequestHandler = async (req, res): Promise<void> => {
  try {
    const { phone, email, otp } = req.body;
    const identifier = email || phone;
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
        process.env.JWT_SECRET || 'fallback_secret',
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
        identifier: identifier,
        message: 'OTP verified. Redirecting to register.'
      });
    }
  } catch (error) {
    console.error('Error verifying OTP:', error);
    res.status(500).json({ message: 'Verification failed', error });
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
        process.env.JWT_SECRET || 'fallback_secret',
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

    const user = await prisma.user.findFirst({
      where: {
        OR: [
          ...(cleanPhone ? [
            { phone: cleanPhone },
            { phone: `+91${cleanPhone}` },
            { phone: `+91 ${cleanPhone.substring(0, 5)} ${cleanPhone.substring(5)}` },
            { phone: { endsWith: cleanPhone } }
          ] : []),
          ...(cleanEmail ? [{ email: cleanEmail }] : [])
        ]
      }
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
    res.status(500).json({ message: 'Failed to reset password', error });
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

router.post('/register', register);
router.post('/login', login);
router.post('/send-otp', sendOtpHandler);
router.post('/verify-otp', verifyOtpHandler);
router.post('/google-login', googleLoginHandler);
router.post('/reset-password', resetPasswordHandler);
router.post('/send-change-password-otp', authenticateToken, sendChangePasswordOtpHandler as RequestHandler);
router.post('/change-password', authenticateToken, changePasswordHandler as RequestHandler);
router.get('/me', authenticateToken, getMe as RequestHandler);

const updateMe = async (req: AuthRequest, res: Response): Promise<void> => {
  try {
    if (!req.user?.id) {
      res.status(401).json({ message: 'Unauthorized' });
      return;
    }
    const { name, email, phone, avatar, password, newPassword, expoPushToken } = req.body;
    
    // Check if email is being updated to an existing one
    if (email) {
      const existing = await prisma.user.findUnique({ where: { email } });
      if (existing && existing.id !== req.user.id) {
        res.status(400).json({ message: 'Email already in use' });
        return;
      }
    }

    const pwdToUpdate = password || newPassword;
    let passwordHash: string | undefined = undefined;
    if (pwdToUpdate) {
      const salt = await bcrypt.genSalt(10);
      passwordHash = await bcrypt.hash(pwdToUpdate, salt);
    }

    const updatedUser = await prisma.user.update({
      where: { id: req.user.id },
      data: {
        ...(name && { name }),
        ...(email && { email }),
        ...(phone && { phone }),
        ...(avatar && { avatar }),
        ...(passwordHash && { passwordHash }),
        ...(expoPushToken !== undefined && { expoPushToken }),
      }
    });

    const { passwordHash: _, ...safeUser } = updatedUser;
    res.status(200).json({ ...safeUser, _id: safeUser.id });
  } catch (error) {
    res.status(500).json({ message: 'Server error', error });
  }
};

const adminLogin: RequestHandler = async (req, res): Promise<void> => {
  try {
    const { username, password } = req.body;
    if (!username || !password) {
      res.status(400).json({ message: 'Username and password required' });
      return;
    }
    
    const admin = await prisma.adminUser.findUnique({ 
      where: { username },
      include: { role: true, category: true }
    });
    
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
      process.env.JWT_SECRET || 'fallback_secret',
      { expiresIn: '30d' }
    );
    
    const { passwordHash, ...safeAdmin } = admin;
    res.status(200).json({ token, admin: safeAdmin });
  } catch (error) {
    res.status(500).json({ message: 'Server error', error });
  }
};

const getAdminMe = async (req: AuthRequest, res: Response): Promise<void> => {
  try {
    if (!req.user?.id) {
      res.status(401).json({ message: 'Unauthorized' });
      return;
    }

    const admin = await prisma.adminUser.findUnique({ 
      where: { id: req.user.id },
      include: { role: true, category: true }
    });
    if (!admin) {
      res.status(404).json({ message: 'Admin not found' });
      return;
    }
    
    const { passwordHash, ...safeAdmin } = admin;
    res.status(200).json(safeAdmin);
  } catch (error) {
    res.status(500).json({ message: 'Server error', error });
  }
};

router.put('/me', authenticateToken, updateMe as RequestHandler);
router.post('/admin/login', adminLogin);
router.get('/admin/me', authenticateToken, getAdminMe as RequestHandler);

export default router;
