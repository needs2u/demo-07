import { Request, Response } from 'express';
import prisma from '../prismaClient';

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
    const { code, cartTotal, categoryId, subcategoryId } = req.body;
    const coupon = await prisma.coupon.findUnique({
      where: { code: code.toUpperCase() }
    });
    
    if (!coupon || !coupon.isActive) {
      return res.status(404).json({ error: 'Invalid or inactive coupon' });
    }

    if (coupon.expiryDate && new Date() > coupon.expiryDate) {
      return res.status(400).json({ error: 'Coupon has expired' });
    }

    if (coupon.minOrderValue && cartTotal < coupon.minOrderValue) {
      return res.status(400).json({ error: `Minimum order value of ₹${coupon.minOrderValue} required` });
    }

    if (coupon.applicableCategories && coupon.applicableCategories.length > 0) {
      if (!categoryId || !coupon.applicableCategories.includes(categoryId)) {
        return res.status(400).json({ error: 'Coupon is not applicable for this category' });
      }
    }

    if (coupon.applicableSubcategories && coupon.applicableSubcategories.length > 0) {
      if (!subcategoryId || !coupon.applicableSubcategories.includes(subcategoryId)) {
        return res.status(400).json({ error: 'Coupon is not applicable for this service' });
      }
    }

    let discountAmount = 0;
    if (coupon.discountType === 'flat') {
      discountAmount = coupon.discountValue;
    } else if (coupon.discountType === 'percentage') {
      discountAmount = (cartTotal * coupon.discountValue) / 100;
      if (coupon.maxDiscount && discountAmount > coupon.maxDiscount) {
        discountAmount = coupon.maxDiscount;
      }
    }

    res.status(200).json({
      coupon: coupon.code,
      discountAmount,
      finalAmount: Math.max(0, cartTotal - discountAmount)
    });
  } catch (error: any) {
    res.status(500).json({ error: error.message });
  }
};
