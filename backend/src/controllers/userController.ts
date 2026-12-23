import { Request, Response } from 'express';
import { PrismaClient } from '@prisma/client';
import { AuthenticatedRequest } from '../types/types';
import { whitelistUsername } from '../helpers/rconHelper';
import { queueWhitelistChange, refreshWhitelist } from '../helpers/whitelistSync';
import { isValidUsername } from '../utils/isValidUsername';

const prisma = new PrismaClient();
interface User {
  minecraftUsername: string;
  gameType: string;
  approved: boolean;
}

export const createUser = async (req: Request, res: Response) => {
  try {
    const { minecraftUsername, gameType } = req.body as User;

    const existingUser = await prisma.user.findFirst({
      where: { 
        minecraftUsername : minecraftUsername.toLowerCase(),
        gameType : gameType,
      },
    });

    if (existingUser) {
      return res.status(400).json({ message: 'User already exists' });
    }

    if (!isValidUsername(minecraftUsername, gameType)) {
      return res.status(400).json({ message: 'Invalid username' });
    }

    const newUser = await prisma.user.create({
      data: {
        minecraftUsername,
        gameType,
      },
    });

    res.status(201).json(newUser);
  } catch (error) {
    console.error(error);
    res.status(500).json({ message: 'Error creating user' });
  }
};

export const getAllUsers = async (req: Request, res: Response) => {
  try {
    const users = await prisma.user.findMany();
    console.log(`[getAllUsers] Returning ${users.length} users`);
    res.status(200).json(users);
  } catch (error) {
    console.error('[getAllUsers] Error:', error);
    res.status(500).json({ message: 'Error getting users' });
  }
}

export const getUserById = async (req: Request, res: Response) => {
  try {
    const userId = parseInt(req.params.userId, 10);
    const user = await prisma.user.findUnique({ where: { id: userId } });

    if (!user) {
      res.status(404).json({ error: 'User not found' });
      return;
    }

    res.status(200).json(user);
  } catch (error) {
    res.status(400).json({ error: (error as Error).message });
  }
}

export const deleteUserById = async (req: Request, res: Response) => {
  try {
    const userId = parseInt(req.params.userId, 10);
    const user = await prisma.user.findUnique({ where: { id: userId } });

    if (!user) {
      res.status(404).json({ error: 'User not found' });
      return;
    }

    const accountName = whitelistUsername(user.minecraftUsername, user.gameType);
    await prisma.$transaction(async tx => {
      const deleted = await tx.user.delete({ where: { id: userId } });
      if (deleted.approved && accountName) await queueWhitelistChange(tx, accountName, false);
    });
    void refreshWhitelist();

    res.status(200).json({ message: 'User deleted successfully' });
  } catch (error) {
    res.status(400).json({ error: (error as Error).message });
  }
}

async function updateApproval(req: AuthenticatedRequest, res: Response, approved: boolean) {
  try {
    const userId = parseInt(req.params.userId, 10);
    const user = await prisma.user.findUnique({ where: { id: userId } });
    if (!user) {
      res.status(404).json({ error: 'User not found' });
      return;
    }

    const accountName = whitelistUsername(user.minecraftUsername, user.gameType);
    if (!accountName) {
      res.status(400).json({ error: 'Invalid username format' });
      return;
    }

    const updatedUser = await prisma.$transaction(async tx => {
      const updated = await tx.user.update({ where: { id: userId }, data: { approved } });
      await queueWhitelistChange(tx, accountName, approved);
      return updated;
    });
    void refreshWhitelist();
    res.status(200).json(updatedUser);
  } catch (error) {
    res.status(400).json({ error: (error as Error).message });
  }
}

export const approveUser = (req: AuthenticatedRequest, res: Response) => updateApproval(req, res, true);
export const rejectUser = (req: AuthenticatedRequest, res: Response) => updateApproval(req, res, false);
