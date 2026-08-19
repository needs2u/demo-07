import express, { Request, Response, RequestHandler } from 'express';
import prisma from '../prismaClient';

const router = express.Router();


const getCompanies: RequestHandler = async (req, res): Promise<void> => {
  try {
    const companies = await prisma.company.findMany({
      orderBy: { createdAt: 'desc' }
    });
    res.json(companies);
  } catch (err: any) {
    res.status(500).json({ message: err.message });
  }
};

const createCompany: RequestHandler = async (req, res): Promise<void> => {
  try {
    const { name, industry, employees, contract, sla, status } = req.body;
    const company = await prisma.company.create({
      data: {
        name,
        industry,
        employees: parseInt(employees) || 0,
        contract,
        sla,
        status: status || 'Active',
      }
    });
    res.json(company);
  } catch (err: any) {
    res.status(500).json({ message: err.message });
  }
};

const updateCompany: RequestHandler = async (req, res): Promise<void> => {
  try {
    const id = req.params.id as string;
    const { name, industry, employees, contract, sla, status } = req.body;
    const company = await prisma.company.update({
      where: { id },
      data: {
        name,
        industry,
        employees: parseInt(employees) || 0,
        contract,
        sla,
        status
      }
    });
    res.json(company);
  } catch (err: any) {
    res.status(500).json({ message: err.message });
  }
};

const deleteCompany: RequestHandler = async (req, res): Promise<void> => {
  try {
    const id = req.params.id as string;
    await prisma.company.delete({ where: { id } });
    res.json({ success: true });
  } catch (err: any) {
    res.status(500).json({ message: err.message });
  }
};

router.get('/', getCompanies);
router.post('/', createCompany);
router.put('/:id', updateCompany);
router.delete('/:id', deleteCompany);

export default router;
