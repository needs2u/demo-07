import { Request, Response } from 'express';
import prisma from '../prismaClient';
import { findCoupon, couponProblem, computeCouponDiscount, countCouponUses } from '../lib/coupons';
import { optionalUser } from '../lib/b2b';

export const createCoupon = async (req: Request, res: Response) => {
  try {
    const coupon = await prisma.coupon.create({
      data: {
        code: req.body.code.toUpperCase(),
        discountType: req.body.discountType,
        discountValue: req.body.discountValue,
        maxDiscount: req.body.maxDiscount,
        minOrderValue: req.body.minOrderValue,
        isActive: req.body.isActive !== undefined ? req.body.isActive : true,
        expiryDate: req.body.expiryDate ? new Date(req.body.expiryDate) : null,
        usageLimitPerUser: req.body.usageLimitPerUser || 1,
        applicableCategories: req.body.applicableCategories || [],
        applicableSubcategories: req.body.applicableSubcategories || []
      }
    });
    res.status(201).json(coupon);
  } catch (error: any) {
    res.status(400).json({ error: error.message });
  }
};

export const getCoupons = async (req: Request, res: Response) => {
  try {
    const coupons = await prisma.coupon.findMany({
      orderBy: { createdAt: 'desc' }
    });
    res.status(200).json(coupons);
  } catch (error: any) {
    res.status(500).json({ error: error.message });
  }
};

export const updateCoupon = async (req: Request, res: Response) => {
  try {
    const data = { ...req.body };
    if (data.code) data.code = data.code.toUpperCase();
    if (data.expiryDate) data.expiryDate = new Date(data.expiryDate);

    const coupon = await prisma.coupon.update({
      where: { id: req.params.id as string },
      data
    });
    res.status(200).json(coupon);
  } catch (error: any) {
    res.status(400).json({ error: error.message });
  }
};

export const deleteCoupon = async (req: Request, res: Response) => {
  try {
    await prisma.coupon.delete({
      where: { id: req.params.id as string }
    });
    res.status(200).json({ message: 'Coupon deleted' });
  } catch (error: any) {
    res.status(500).json({ error: error.message });
  }
};

export const validateCoupon = async (req: Request, res: Response) => {
  try {
    const { code, categoryId, subcategoryId } = req.body;
    const cartTotal = Number(req.body.cartTotal) || 0;
    // Same rules booking creation applies (lib/coupons.ts), so a coupon
    // that applies here is not then refused at checkout, or the reverse.
    const coupon = await findCoupon(code);
    const problem = couponProblem(coupon, { categoryId, subcategoryId });
    if (!coupon || problem) {
      return res.status(!coupon || !coupon.isActive ? 404 : 400).json({ error: problem });
    }

    if (coupon.minOrderValue && cartTotal < coupon.minOrderValue) {
      return res.status(400).json({ error: `Minimum order value of ₹${coupon.minOrderValue} required` });
    }

    // This route needs no login, but the app sends its token: when the
    // caller is known, tell them now if they have no uses left instead of
    // letting the checkout fail.
    const viewer = optionalUser(req);
    if (viewer && (await countCouponUses(viewer.id, coupon)) >= coupon.usageLimitPerUser) {
      return res.status(400).json({ error: coupon.usageLimitPerUser === 1 ? 'You have already used this coupon.' : 'You have used this coupon the maximum number of times.' });
    }

    const discountAmount = computeCouponDiscount(coupon, cartTotal);

    res.status(200).json({
      coupon: coupon.code,
      discountAmount,
      finalAmount: Math.max(0, cartTotal - discountAmount)
    });
  } catch (error: any) {
    res.status(500).json({ error: error.message });
  }
};
