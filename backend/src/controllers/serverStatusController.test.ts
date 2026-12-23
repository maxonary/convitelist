import express from 'express';
import request from 'supertest';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { getServerStatus, wakeUpServer } from './serverStatusController';

const app = express();
app.get('/status', getServerStatus);
app.post('/wakeup', wakeUpServer);

afterEach(() => vi.unstubAllGlobals());

describe('Minecraft status and wake-up', () => {
  it('prevents clients and proxies from caching status', async () => {
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue(Response.json({ status: 'Sleeping' })));
    await request(app).get('/status').expect('Cache-Control', 'no-store').expect(200, {
      status: 'Sleeping',
    });
  });

  it('does not send a wake-up command to a running server', async () => {
    const fetch = vi.fn().mockResolvedValue(Response.json({ status: 'Running' }));
    vi.stubGlobal('fetch', fetch);
    await request(app).post('/wakeup').expect(200, { status: 'Running' });
    expect(fetch).toHaveBeenCalledTimes(1);
  });

  it('uses the wake-only action and coalesces overlapping requests', async () => {
    let finishWake!: (response: Response) => void;
    let startWake!: () => void;
    const wakeStarted = new Promise<void>(resolve => { startWake = resolve; });
    const wakeResponse = new Promise<Response>(resolve => { finishWake = resolve; });
    const fetch = vi.fn()
      .mockResolvedValueOnce(Response.json({ status: 'Sleeping' }))
      .mockImplementationOnce(() => { startWake(); return wakeResponse; });
    vi.stubGlobal('fetch', fetch);

    const first = request(app).post('/wakeup').then(response => response);
    await wakeStarted;
    const second = request(app).post('/wakeup').then(response => response);
    await vi.waitFor(() => expect(fetch).toHaveBeenCalledWith(
      expect.stringContaining('/wakeup?action=wake'),
      expect.objectContaining({ method: 'POST' }),
    ));
    const result = await request(app).get('/not-found');
    expect(result.status).toBe(404);
    finishWake(new Response('received'));
    expect((await first).status).toBe(202);
    expect((await second).body).toEqual({ status: 'Starting' });
    expect(fetch).toHaveBeenCalledTimes(2);
  });
});
