import { Router } from 'express';
import { isIP } from 'node:net';
import prisma from '../lib/prisma';
import { authMiddleware } from '../middleware/authMiddleware';

const router = Router();
const publicFields = { address: true, javaPort: true, bedrockPort: true } as const;

const isPort = (value: unknown): value is number =>
  typeof value === 'number' && Number.isInteger(value) && value >= 1 && value <= 65535;

const isAddress = (address: string) =>
  address.length <= 253 && (
    isIP(address) !== 0 ||
    address.split('.').every(label => /^[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?$/i.test(label))
  );

router.get('/', async (_req, res) => {
  res.json(await prisma.serverConnection.findUnique({ where: { id: 1 }, select: publicFields }));
});

router.put('/', authMiddleware, async (req, res) => {
  const { address: inputAddress, javaPort, bedrockPort } = req.body ?? {};
  const address = typeof inputAddress === 'string' ? inputAddress.trim() : '';
  if (!isAddress(address) || !isPort(javaPort) || !isPort(bedrockPort)) {
    res.status(400).json({ message: 'Enter a hostname or IP address and ports from 1 to 65535.' });
    return;
  }
  const settings = { address, javaPort, bedrockPort };
  res.json(await prisma.serverConnection.upsert({
    where: { id: 1 },
    create: { id: 1, ...settings },
    update: settings,
    select: publicFields,
  }));
});

export default router;
