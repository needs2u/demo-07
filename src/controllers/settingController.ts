import { Request, Response } from 'express';
import prisma from '../prismaClient';

export const getSettings = async (req: Request, res: Response) => {
  try {
    const settings = await prisma.setting.findMany();
    res.status(200).json(settings);
  } catch (error: any) {
    res.status(500).json({ error: error.message });
  }
};

export const updateSettings = async (req: Request, res: Response) => {
  try {
    const updates = req.body; // Expecting array of { key, value }
    const updatedSettings = [];
    
    for (const update of updates) {
      const setting = await prisma.setting.upsert({
        where: { key: update.key.toUpperCase() },
        update: { value: update.value, description: update.description },
        create: {
          key: update.key.toUpperCase(),
          value: update.value,
          description: update.description
        }
      });
      updatedSettings.push(setting);
    }
    
    res.status(200).json(updatedSettings);
  } catch (error: any) {
    res.status(400).json({ error: error.message });
  }
};
