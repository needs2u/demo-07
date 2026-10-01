import { Request, Response } from 'express';
import prisma from '../prismaClient';

export const getSettings = async (req: Request, res: Response) => {
  try {
    const settings = await prisma.setting.findMany();
    const hasCodFee = settings.some(s => s.key === 'COD_FEE');
    if (!hasCodFee) {
      try {
        const codSetting = await prisma.setting.upsert({
          where: { key: 'COD_FEE' },
          update: {},
          create: {
            key: 'COD_FEE',
            value: '20',
            description: 'Cash on delivery extra fee in INR'
          }
        });
        if (!settings.some(s => s.id === codSetting.id)) settings.push(codSetting);
      } catch (err) {
        settings.push({
          id: 'default-cod-fee',
          key: 'COD_FEE',
          value: '20',
          description: 'Cash on delivery extra fee in INR',
          createdAt: new Date(),
          updatedAt: new Date()
        } as any);
      }
    }
    const hasCodEnabled = settings.some(s => s.key === 'COD_ENABLED');
    if (!hasCodEnabled) {
      try {
        const codEnabledSetting = await prisma.setting.upsert({
          where: { key: 'COD_ENABLED' },
          update: {},
          create: {
            key: 'COD_ENABLED',
            value: 'true',
            description: 'Enable or disable Cash on Delivery'
          }
        });
        if (!settings.some(s => s.id === codEnabledSetting.id)) settings.push(codEnabledSetting);
      } catch (err) {
        settings.push({
          id: 'default-cod-enabled',
          key: 'COD_ENABLED',
          value: 'true',
          description: 'Enable or disable Cash on Delivery',
          createdAt: new Date(),
          updatedAt: new Date()
        } as any);
      }
    }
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
