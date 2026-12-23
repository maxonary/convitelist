import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import prisma from '../lib/prisma';
import { connectRcon, disconnectRcon, sendRconCommand } from './rconHelper';
import { refreshWhitelist } from './whitelistSync';

vi.mock('../lib/prisma', () => ({
  default: {
    whitelistChange: { findMany: vi.fn(), deleteMany: vi.fn() },
    $transaction: vi.fn(),
  },
}));
vi.mock('./rconHelper', () => ({
  connectRcon: vi.fn(),
  disconnectRcon: vi.fn(),
  sendRconCommand: vi.fn(),
}));

const change = { accountName: '.Bedrock_Player', approved: false, revision: 3 };

beforeEach(() => {
  vi.clearAllMocks();
  vi.mocked(prisma.whitelistChange.findMany).mockResolvedValue([change]);
  vi.mocked(sendRconCommand).mockResolvedValue('');
});
afterEach(() => vi.unstubAllGlobals());

describe('whitelist synchronization', () => {
  it('keeps changes queued when Minecraft is sleeping', async () => {
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue(Response.json({ status: 'Sleeping' })));
    await refreshWhitelist();
    expect(connectRcon).not.toHaveBeenCalled();
    expect(prisma.whitelistChange.deleteMany).not.toHaveBeenCalled();
  });

  it('applies removals when Minecraft is ready and clears only the applied revision', async () => {
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue(Response.json({ status: 'Running' })));
    await refreshWhitelist();
    expect(sendRconCommand).toHaveBeenNthCalledWith(1, 'easywl remove .Bedrock_Player');
    expect(sendRconCommand).toHaveBeenNthCalledWith(2, 'easywl reload');
    expect(prisma.whitelistChange.deleteMany).toHaveBeenCalledWith({
      where: { accountName: change.accountName, revision: change.revision },
    });
    expect(disconnectRcon).toHaveBeenCalledOnce();
  });
});
