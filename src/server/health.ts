import type { Request, Response } from 'express';

export interface HealthCheckPayload {
  status: 'ok';
  uptime: number;
  timestamp: number;
}

export function healthCheckHandler(_req: Request, res: Response): void {
  const payload: HealthCheckPayload = {
    status: 'ok',
    uptime: Math.floor(process.uptime()),
    timestamp: Date.now(),
  };

  res.status(200).json(payload);
}
