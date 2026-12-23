import type { Prisma } from '@prisma/client';
import prisma from '../lib/prisma';
import { connectRcon, disconnectRcon, sendRconCommand } from './rconHelper';

const sleeperUrl = (process.env.SLEEPING_SERVER_URL || 'http://localhost:5000').replace(/\/+$/, '');

export async function queueWhitelistChange(tx: Prisma.TransactionClient, accountName: string, approved: boolean) {
  await tx.whitelistChange.upsert({
    where: { accountName },
    create: { accountName, approved },
    update: { approved, revision: { increment: 1 } },
  });
}

async function minecraftIsReady(): Promise<boolean> {
  try {
    const response = await fetch(`${sleeperUrl}/status`, { signal: AbortSignal.timeout(3000) });
    return response.ok && (await response.json()).status === 'Running';
  } catch {
    return false;
  }
}

async function flushWhitelistChanges() {
  const changes = await prisma.whitelistChange.findMany({ take: 100, orderBy: { accountName: 'asc' } });
  if (changes.length === 0 || !await minecraftIsReady()) return;
  await connectRcon();
  try {
    const completed = [];
    for (const change of changes) {
      const action = change.approved ? 'add' : 'remove';
      const response = await sendRconCommand(`easywl ${action} ${change.accountName}`);
      if (/unknown command|invalid username|usage:/i.test(response)) {
        console.warn('[WhitelistSync] Plugin did not apply a queued whitelist change');
        continue;
      }
      completed.push(change);
    }
    if (!completed.length) return;
    const reload = await sendRconCommand('easywl reload');
    if (/unknown command|usage:/i.test(reload)) throw new Error('EasyWhitelist refused reload');

    await prisma.$transaction(completed.map(({ accountName, revision }) =>
      prisma.whitelistChange.deleteMany({ where: { accountName, revision } }),
    ));
    console.log(`[WhitelistSync] Applied ${completed.length} queued changes`);
  } finally {
    disconnectRcon();
  }
}

let inFlight: Promise<void> | undefined;

export function refreshWhitelist(): Promise<void> {
  inFlight ??= flushWhitelistChanges()
    .catch(error => console.warn('[WhitelistSync] Queued changes will be retried:', error instanceof Error ? error.message : error))
    .finally(() => { inFlight = undefined; });
  return inFlight;
}
