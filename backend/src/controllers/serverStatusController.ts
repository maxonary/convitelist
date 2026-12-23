import { Request, Response } from 'express';

const sleepingServerUrl = (process.env.SLEEPING_SERVER_URL || 'http://localhost:5000')
  .replace(/\/+$/, '');

async function getSleepingStatus() {
  const response = await fetch(`${sleepingServerUrl}/status`, {
    signal: AbortSignal.timeout(5000),
  });
  if (!response.ok) throw new Error(`Sleeper returned HTTP ${response.status}`);
  const data = await response.json();
  if (typeof data?.status !== 'string') throw new Error('Sleeper returned an invalid status');
  return data;
}

export const getServerStatus = async (_req: Request, res: Response) => {
  res.set('Cache-Control', 'no-store');
  try {
    res.json(await getSleepingStatus());
  } catch (error) {
    console.error('[ServerStatus] Could not read sleeper status:', error);
    res.status(503).json({ status: 'Status service unavailable' });
  }
};

async function requestWakeUp() {
  const { status } = await getSleepingStatus();
  if (status === 'Running' || status === 'Starting') return status;
  if (status !== 'Sleeping') throw new Error(`Cannot wake server in state ${status}`);

  const response = await fetch(`${sleepingServerUrl}/wakeup?action=wake`, {
    method: 'POST',
    signal: AbortSignal.timeout(10000),
  });
  if (!response.ok) throw new Error(`Sleeper returned HTTP ${response.status}`);
  await response.text();
  return 'Starting';
}

let pendingWakeUp: Promise<string> | undefined;

export const wakeUpServer = async (_req: Request, res: Response) => {
  res.set('Cache-Control', 'no-store');
  try {
    pendingWakeUp ??= requestWakeUp().finally(() => { pendingWakeUp = undefined; });
    const status = await pendingWakeUp;
    res.status(status === 'Starting' ? 202 : 200).json({ status });
  } catch (error) {
    console.error('[ServerStatus] Could not wake sleeper:', error);
    res.status(503).json({ message: 'Unable to wake up server' });
  }
};
