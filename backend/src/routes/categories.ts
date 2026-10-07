import express, { RequestHandler } from 'express';
import prisma from '../prismaClient';
import { authenticateToken, requirePermission } from '../middleware/auth';
import { ADMIN_PAGES as P } from '../lib/adminPages';
import { renameB2BCategoryEverywhere } from '../lib/b2b';


const router = express.Router();

const getCategories: RequestHandler = async (req, res): Promise<void> => {
  try {
    const categories = await prisma.category.findMany();
    // Map id to _id for backward compatibility with frontend
    res.json(categories.map((c: any) => ({ ...c, _id: c.id })));
  } catch (error: any) {
    console.error('[DB ERROR] categories fail. DATABASE_URL:', process.env.DATABASE_URL, 'Error:', error.message);
    res.status(500).json({ message: 'Server error', error: error.message });
  }
};

const getSubcategories: RequestHandler = async (req, res): Promise<void> => {
  try {
    const subcategories = await prisma.subcategory.findMany({
      where: { categoryId: req.params.categoryId as string }
    });
    res.json(subcategories.map((c: any) => ({ ...c, _id: c.id })));
  } catch (error) {
    res.status(500).json({ message: 'Server error' });
  }
};

const getAllSubcategories: RequestHandler = async (req, res): Promise<void> => {
  try {
    const subcategories = await prisma.subcategory.findMany();
    res.json(subcategories.map((c: any) => ({ ...c, _id: c.id })));
  } catch (error) {
    res.status(500).json({ message: 'Server error' });
  }
};

const createCategory: RequestHandler = async (req, res): Promise<void> => {
  try {
    const category = await prisma.category.create({ data: req.body });
    res.status(201).json({ ...category, _id: category.id });
  } catch (error) { res.status(500).json({ message: 'Error creating category' }); }
};

const updateCategory: RequestHandler = async (req, res): Promise<void> => {
  try {
    const category = await prisma.category.update({ where: { id: req.params.id as string }, data: req.body });
    res.json({ ...category, _id: category.id });
  } catch (error) { res.status(500).json({ message: 'Error updating category' }); }
};

const deleteCategory: RequestHandler = async (req, res): Promise<void> => {
  try {
    await prisma.category.delete({ where: { id: req.params.id as string } });
    res.json({ message: 'Deleted' });
  } catch (error) { res.status(500).json({ message: 'Error deleting category' }); }
};

const createSubcategory: RequestHandler = async (req, res): Promise<void> => {
  try {
    const data = { ...req.body, categoryId: req.params.categoryId as string };
    if (typeof data.serviceCode === 'string' && data.serviceCode.trim() === '') data.serviceCode = null;
    const subcategory = await prisma.subcategory.create({ data });
    res.status(201).json({ ...subcategory, _id: subcategory.id });
  } catch (error: any) {
    if (error?.code === 'P2002' && error?.meta?.target?.includes?.('serviceCode')) {
      res.status(400).json({ message: 'That service code is already in use by another service.' });
      return;
    }
    res.status(500).json({ message: 'Error creating subcategory' });
  }
};

const updateSubcategory: RequestHandler = async (req, res): Promise<void> => {
  try {
    const data = { ...req.body };
    if (typeof data.serviceCode === 'string' && data.serviceCode.trim() === '') data.serviceCode = null;
    const before = await prisma.subcategory.findUnique({ where: { id: req.params.subId as string }, select: { name: true, categoryId: true } });
    const subcategory = await prisma.subcategory.update({ where: { id: req.params.subId as string }, data });
    // The entries under the "B2B" category are the B2B marketplace's
    // categories; renaming one moves its businesses and items with it.
    if (before && subcategory.categoryId === 'b2b' && before.name !== subcategory.name) {
      await renameB2BCategoryEverywhere(before.name, subcategory.name);
    }
    res.json({ ...subcategory, _id: subcategory.id });
  } catch (error: any) {
    if (error?.code === 'P2002' && error?.meta?.target?.includes?.('serviceCode')) {
      res.status(400).json({ message: 'That service code is already in use by another service.' });
      return;
    }
    res.status(500).json({ message: 'Error updating subcategory' });
  }
};

const deleteSubcategory: RequestHandler = async (req, res): Promise<void> => {
  try {
    await prisma.subcategory.delete({ where: { id: req.params.subId as string } });
    res.json({ message: 'Deleted' });
  } catch (error) { res.status(500).json({ message: 'Error deleting subcategory' }); }
};

const getSubServices: RequestHandler = async (req, res): Promise<void> => {
  try {
    const subServices = await prisma.subService.findMany({
      where: { subcategoryId: req.params.subId as string },
      orderBy: { sortOrder: 'asc' }
    });
    res.json(subServices.map((s: any) => ({ ...s, _id: s.id })));
  } catch (error) {
    res.status(500).json({ message: 'Server error' });
  }
};

const createSubService: RequestHandler = async (req, res): Promise<void> => {
  try {
    const data = { ...req.body, subcategoryId: req.params.subId as string };
    delete data.id;
    delete data._id;
    delete data.createdAt;
    delete data.updatedAt;
    if (typeof data.serviceCode === 'string' && data.serviceCode.trim() === '') data.serviceCode = null;
    const subService = await prisma.subService.create({ data });
    res.status(201).json({ ...subService, _id: subService.id });
  } catch (error: any) {
    if (error?.code === 'P2002' && error?.meta?.target?.includes?.('serviceCode')) {
      res.status(400).json({ message: 'That service code is already in use by another sub-service.' });
      return;
    }
    console.error('Error creating sub-service:', error);
    res.status(500).json({ message: error?.message || 'Error creating sub-service' });
  }
};

const updateSubService: RequestHandler = async (req, res): Promise<void> => {
  try {
    const data = { ...req.body };
    delete data.id;
    delete data._id;
    delete data.subcategoryId;
    delete data.createdAt;
    delete data.updatedAt;
    if (typeof data.serviceCode === 'string' && data.serviceCode.trim() === '') data.serviceCode = null;
    const subService = await prisma.subService.update({ where: { id: req.params.serviceId as string }, data });
    res.json({ ...subService, _id: subService.id });
  } catch (error: any) {
    if (error?.code === 'P2002' && error?.meta?.target?.includes?.('serviceCode')) {
      res.status(400).json({ message: 'That service code is already in use by another sub-service.' });
      return;
    }
    console.error('Error updating sub-service:', error);
    res.status(500).json({ message: error?.message || 'Error updating sub-service' });
  }
};

const deleteSubService: RequestHandler = async (req, res): Promise<void> => {
  try {
    await prisma.subService.delete({ where: { id: req.params.serviceId as string } });
    res.json({ message: 'Deleted' });
  } catch (error) {
    res.status(500).json({ message: 'Error deleting sub-service' });
  }
};

// Reads stay public (customer app fetches these); writes are admin-only —
// these had zero auth, meaning any client could create/edit/delete
// categories and subcategories, pricing fields included.
router.get('/', getCategories);
router.post('/', authenticateToken as RequestHandler, requirePermission(P.catalog, P.n2u) as RequestHandler, createCategory);
router.put('/:id', authenticateToken as RequestHandler, requirePermission(P.catalog, P.n2u) as RequestHandler, updateCategory);
router.delete('/:id', authenticateToken as RequestHandler, requirePermission(P.catalog, P.n2u) as RequestHandler, deleteCategory);

router.get('/:categoryId/subcategories', getSubcategories);
router.post('/:categoryId/subcategories', authenticateToken as RequestHandler, requirePermission(P.catalog, P.n2u) as RequestHandler, createSubcategory);
router.put('/:categoryId/subcategories/:subId', authenticateToken as RequestHandler, requirePermission(P.catalog, P.n2u) as RequestHandler, updateSubcategory);
router.delete('/:categoryId/subcategories/:subId', authenticateToken as RequestHandler, requirePermission(P.catalog, P.n2u) as RequestHandler, deleteSubcategory);

// Reads stay public (customer app fetches these); writes are admin-only —
// this had zero auth, meaning any client could create/edit/delete sub-services.
router.get('/:categoryId/subcategories/:subId/services', getSubServices);
router.post('/:categoryId/subcategories/:subId/services', authenticateToken as RequestHandler, requirePermission(P.catalog, P.n2u) as RequestHandler, createSubService);
router.put('/:categoryId/subcategories/:subId/services/:serviceId', authenticateToken as RequestHandler, requirePermission(P.catalog, P.n2u) as RequestHandler, updateSubService);
router.delete('/:categoryId/subcategories/:subId/services/:serviceId', authenticateToken as RequestHandler, requirePermission(P.catalog, P.n2u) as RequestHandler, deleteSubService);

const getTrendingSubcategories: RequestHandler = async (req, res): Promise<void> => {
  try {
    const subcategories = await prisma.subcategory.findMany({
      where: { isTrending: true }
    });
    res.json(subcategories.map((c: any) => ({ ...c, _id: c.id })));
  } catch (error) {
    res.status(500).json({ message: 'Server error' });
  }
};

const getRecommendedSubcategories: RequestHandler = async (req, res): Promise<void> => {
  try {
    const subcategories = await prisma.subcategory.findMany({
      where: { isRecommended: true }
    });
    res.json(subcategories.map((c: any) => ({ ...c, _id: c.id })));
  } catch (error) {
    res.status(500).json({ message: 'Server error' });
  }
};

const getAllSubServices: RequestHandler = async (req, res): Promise<void> => {
  try {
    const subServices = await prisma.subService.findMany({ orderBy: { sortOrder: 'asc' } });
    res.json(subServices.map((s: any) => ({ ...s, _id: s.id })));
  } catch (error) {
    res.status(500).json({ message: 'Server error' });
  }
};

router.get('/subcategories/trending', getTrendingSubcategories);
router.get('/subcategories/recommended', getRecommendedSubcategories);
router.get('/subcategories/all', getAllSubcategories);
router.get('/subcategories/services/all', getAllSubServices);

export default router;
