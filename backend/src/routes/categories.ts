import express, { RequestHandler } from 'express';
import prisma from '../prismaClient';
import { authenticateToken, requirePermission } from '../middleware/auth';
import { ADMIN_PAGES as P } from '../lib/adminPages';
import { renameB2BCategoryEverywhere } from '../lib/b2b';
import { sendCatalog, invalidateCatalogCache } from '../lib/catalogCache';
import { announceB2BCatalogChange } from '../lib/b2b';
import { SERVICE_OPTION_CATEGORY_IDS, withServiceOptions } from '../lib/serviceOptions';


const router = express.Router();

const getCategories: RequestHandler = async (req, res): Promise<void> => {
  try {
    // Map id to _id for backward compatibility with frontend
    await sendCatalog(req, res, 'categories', async () =>
      (await prisma.category.findMany()).map((c: any) => ({ ...c, _id: c.id })));
  } catch (error: any) {
    // Used to print the whole DATABASE_URL — its password included — into the logs.
    console.error('[DB ERROR] categories fail:', error.message);
    res.status(500).json({ message: 'Server error', error: error.message });
  }
};

const getSubcategories: RequestHandler = async (req, res): Promise<void> => {
  try {
    const categoryId = req.params.categoryId as string;
    await sendCatalog(req, res, `subcategories:${categoryId}`, async () =>
      (await prisma.subcategory.findMany({ where: { categoryId } })).map((c: any) => ({ ...c, _id: c.id })));
  } catch (error) {
    res.status(500).json({ message: 'Server error' });
  }
};

const getAllSubcategories: RequestHandler = async (req, res): Promise<void> => {
  try {
    await sendCatalog(req, res, 'subcategories:all', async () =>
      (await prisma.subcategory.findMany()).map((c: any) => ({ ...c, _id: c.id })));
  } catch (error) {
    res.status(500).json({ message: 'Server error' });
  }
};

const createCategory: RequestHandler = async (req, res): Promise<void> => {
  try {
    const category = await prisma.category.create({ data: req.body });
    invalidateCatalogCache();
    res.status(201).json({ ...category, _id: category.id });
  } catch (error) { res.status(500).json({ message: 'Error creating category' }); }
};

const updateCategory: RequestHandler = async (req, res): Promise<void> => {
  try {
    const category = await prisma.category.update({ where: { id: req.params.id as string }, data: req.body });
    invalidateCatalogCache();
    res.json({ ...category, _id: category.id });
  } catch (error) { res.status(500).json({ message: 'Error updating category' }); }
};

const deleteCategory: RequestHandler = async (req, res): Promise<void> => {
  try {
    await prisma.category.delete({ where: { id: req.params.id as string } });
    invalidateCatalogCache();
    res.json({ message: 'Deleted' });
  } catch (error) { res.status(500).json({ message: 'Error deleting category' }); }
};

const createSubcategory: RequestHandler = async (req, res): Promise<void> => {
  try {
    const data = { ...req.body, categoryId: req.params.categoryId as string };
    if (typeof data.serviceCode === 'string' && data.serviceCode.trim() === '') data.serviceCode = null;
    const subcategory = await prisma.subcategory.create({ data });
    invalidateCatalogCache();
    if (subcategory.categoryId === 'b2b') announceB2BCatalogChange(req);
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
    invalidateCatalogCache();
    // The entries under the "B2B" category are the B2B marketplace's
    // categories; renaming one moves its businesses and items with it.
    if (before && subcategory.categoryId === 'b2b' && before.name !== subcategory.name) {
      await renameB2BCategoryEverywhere(before.name, subcategory.name);
    }
    if (subcategory.categoryId === 'b2b' || before?.categoryId === 'b2b') announceB2BCatalogChange(req);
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
    const removed = await prisma.subcategory.delete({ where: { id: req.params.subId as string } });
    invalidateCatalogCache();
    if (removed.categoryId === 'b2b') announceB2BCatalogChange(req);
    res.json({ message: 'Deleted' });
  } catch (error) { res.status(500).json({ message: 'Error deleting subcategory' }); }
};

const getSubServices: RequestHandler = async (req, res): Promise<void> => {
  try {
    const subcategoryId = req.params.subId as string;
    await sendCatalog(req, res, `subservices:${subcategoryId}`, async () =>
      (await withServiceOptions(await prisma.subService.findMany({ where: { subcategoryId }, orderBy: { sortOrder: 'asc' } }))).map((s: any) => ({ ...s, _id: s.id })));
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
    delete data.serviceOptions;
    if (typeof data.serviceCode === 'string' && data.serviceCode.trim() === '') data.serviceCode = null;
    const subService = await prisma.subService.create({ data });
    invalidateCatalogCache();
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
    delete data.serviceOptions;
    if (typeof data.serviceCode === 'string' && data.serviceCode.trim() === '') data.serviceCode = null;
    const subService = await prisma.subService.update({ where: { id: req.params.serviceId as string }, data });
    invalidateCatalogCache();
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
    invalidateCatalogCache();
    res.json({ message: 'Deleted' });
  } catch (error) {
    res.status(500).json({ message: 'Error deleting sub-service' });
  }
};

// What admin can set on a Service Option (lib/serviceOptions.ts).
const SERVICE_OPTION_FIELDS = [
  'name', 'description', 'imageUrl', 'price', 'discount', 'discountType', 'strikeoutPrice', 'displayRating', 'displayReviews',
  'gstRate', 'gstType', 'convenienceRate', 'convenienceType', 'insuranceFee', 'insuranceType', 'platformFee', 'platformFeeType',
  'visitationFee', 'chargesType', 'advanceRequired', 'advanceAmount', 'estimatedTime', 'serviceCode',
  'whatsIncluded', 'whatsNotIncluded', 'whyChooseUs', 'trustSafety', 'active', 'sortOrder',
];

// The sub-service in the address, if options are allowed under it. Answers
// the request itself and returns null when not.
const serviceOptionParent = async (req: express.Request, res: express.Response) => {
  const subService = await prisma.subService.findFirst({
    where: { id: req.params.serviceId as string, subcategoryId: req.params.subId as string },
    include: { subcategory: { select: { categoryId: true } }, serviceOptions: { select: { id: true, name: true } } },
  });
  if (!subService) {
    res.status(404).json({ message: 'Sub-service not found' });
    return null;
  }
  if (!SERVICE_OPTION_CATEGORY_IDS.includes(subService.subcategory.categoryId)) {
    res.status(400).json({ message: 'Service options are only for Skilled Professionals.' });
    return null;
  }
  return subService;
};

// The fields sent, tidied. Answers the request itself and returns null when
// the name will not do: bookings carry an option by its name, and join several
// with commas, so a name must be unique under its sub-service and comma-free.
const serviceOptionData = (req: express.Request, res: express.Response, siblings: { id: string; name: string }[], ownId?: string) => {
  const data: Record<string, unknown> = {};
  for (const field of SERVICE_OPTION_FIELDS) {
    if (req.body?.[field] !== undefined) data[field] = req.body[field];
  }
  if (typeof data.serviceCode === 'string' && data.serviceCode.trim() === '') data.serviceCode = null;
  if (data.name !== undefined || !ownId) {
    const name = String(data.name ?? '').trim();
    if (!name) {
      res.status(400).json({ message: 'Name is required' });
      return null;
    }
    if (name.includes(',')) {
      res.status(400).json({ message: 'An option name can\'t contain a comma.' });
      return null;
    }
    if (siblings.some((s) => s.id !== ownId && s.name.trim().toLowerCase() === name.toLowerCase())) {
      res.status(400).json({ message: 'This sub-service already has an option with that name.' });
      return null;
    }
    data.name = name;
  }
  return data;
};

const serviceOptionSaveError = (error: any, res: express.Response) => {
  if (error?.code === 'P2002' && error?.meta?.target?.includes?.('serviceCode')) {
    res.status(400).json({ message: 'That service code is already in use by another service option.' });
    return;
  }
  console.error('Error saving service option:', error);
  res.status(500).json({ message: 'Error saving service option' });
};

const createServiceOption: RequestHandler = async (req, res): Promise<void> => {
  try {
    const parent = await serviceOptionParent(req, res);
    if (!parent) return;
    const data = serviceOptionData(req, res, parent.serviceOptions);
    if (!data) return;
    const option = await prisma.serviceOption.create({ data: { ...data, subServiceId: parent.id } as any });
    invalidateCatalogCache();
    res.status(201).json({ ...option, _id: option.id });
  } catch (error: any) {
    serviceOptionSaveError(error, res);
  }
};

const updateServiceOption: RequestHandler = async (req, res): Promise<void> => {
  try {
    const parent = await serviceOptionParent(req, res);
    if (!parent) return;
    const optionId = req.params.optionId as string;
    if (!parent.serviceOptions.some((o) => o.id === optionId)) {
      res.status(404).json({ message: 'Service option not found' });
      return;
    }
    const data = serviceOptionData(req, res, parent.serviceOptions, optionId);
    if (!data) return;
    const option = await prisma.serviceOption.update({ where: { id: optionId }, data: data as any });
    invalidateCatalogCache();
    res.json({ ...option, _id: option.id });
  } catch (error: any) {
    serviceOptionSaveError(error, res);
  }
};

const deleteServiceOption: RequestHandler = async (req, res): Promise<void> => {
  try {
    const parent = await serviceOptionParent(req, res);
    if (!parent) return;
    const optionId = req.params.optionId as string;
    if (!parent.serviceOptions.some((o) => o.id === optionId)) {
      res.status(404).json({ message: 'Service option not found' });
      return;
    }
    await prisma.serviceOption.delete({ where: { id: optionId } });
    invalidateCatalogCache();
    res.json({ message: 'Deleted' });
  } catch (error) {
    res.status(500).json({ message: 'Error deleting service option' });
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

// A sub-service's options come with it in the reads above.
router.post('/:categoryId/subcategories/:subId/services/:serviceId/options', authenticateToken as RequestHandler, requirePermission(P.catalog, P.n2u) as RequestHandler, createServiceOption);
router.put('/:categoryId/subcategories/:subId/services/:serviceId/options/:optionId', authenticateToken as RequestHandler, requirePermission(P.catalog, P.n2u) as RequestHandler, updateServiceOption);
router.delete('/:categoryId/subcategories/:subId/services/:serviceId/options/:optionId', authenticateToken as RequestHandler, requirePermission(P.catalog, P.n2u) as RequestHandler, deleteServiceOption);

const getTrendingSubcategories: RequestHandler = async (req, res): Promise<void> => {
  try {
    await sendCatalog(req, res, 'subcategories:trending', async () =>
      (await prisma.subcategory.findMany({ where: { isTrending: true } })).map((c: any) => ({ ...c, _id: c.id })));
  } catch (error) {
    res.status(500).json({ message: 'Server error' });
  }
};

const getRecommendedSubcategories: RequestHandler = async (req, res): Promise<void> => {
  try {
    await sendCatalog(req, res, 'subcategories:recommended', async () =>
      (await prisma.subcategory.findMany({ where: { isRecommended: true } })).map((c: any) => ({ ...c, _id: c.id })));
  } catch (error) {
    res.status(500).json({ message: 'Server error' });
  }
};

const getAllSubServices: RequestHandler = async (req, res): Promise<void> => {
  try {
    await sendCatalog(req, res, 'subservices:all', async () =>
      (await withServiceOptions(await prisma.subService.findMany({ orderBy: { sortOrder: 'asc' } }))).map((s: any) => ({ ...s, _id: s.id })));
  } catch (error) {
    res.status(500).json({ message: 'Server error' });
  }
};

router.get('/subcategories/trending', getTrendingSubcategories);
router.get('/subcategories/recommended', getRecommendedSubcategories);
router.get('/subcategories/all', getAllSubcategories);
router.get('/subcategories/services/all', getAllSubServices);

export default router;
