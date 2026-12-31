import type { Request, Response } from 'express';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import {
  classroomCreateSessionSchema,
  classroomSubmitAnswerSchema,
  classroomUpdateStateSchema,
} from '../apiSchemas';
import {
  handleCreateClassroomSession,
  handleGetClassroomReport,
  handleGetClassroomSession,
  handleSubmitClassroomAnswer,
  handleUpdateClassroomState,
  resetClassroomMemoryStore,
} from '../classroomArena';
import { buildOpenApiSpec } from '../openapiSpec';

function mockRes() {
  const res: any = { locals: {} };
  res.status = vi.fn().mockReturnValue(res);
  res.json = vi.fn().mockReturnValue(res);
  return res as Response & {
    status: ReturnType<typeof vi.fn>;
    json: ReturnType<typeof vi.fn>;
  };
}

async function createRoom(extra: Record<string, unknown> = {}) {
  const res = mockRes();
  await handleCreateClassroomSession(
    { body: { source: 'preset', presetId: 'it_english', ...extra } } as Request,
    res
  );
  return res.json.mock.calls[0][0] as {
    roomCode: string;
    hostToken: string;
    session: any;
  };
}

async function hostAction(roomCode: string, hostToken: string, action: string) {
  const res = mockRes();
  await handleUpdateClassroomState(
    { params: { roomCode }, body: { hostToken, action } } as unknown as Request,
    res
  );
  return res;
}

async function answer(roomCode: string, body: Record<string, unknown>) {
  const res = mockRes();
  await handleSubmitClassroomAnswer(
    { params: { roomCode }, body } as unknown as Request,
    res
  );
  return res;
}

describe('Batch 31 — Classroom Arena API', () => {
  beforeEach(() => {
    resetClassroomMemoryStore();
  });

  it('1. tạo phòng trả roomCode 6 số, hostToken 32 hex và session', async () => {
    const out = await createRoom();
    expect(out.roomCode).toMatch(/^[1-9]\d{5}$/);
    expect(out.hostToken).toMatch(/^[0-9a-f]{32}$/);
    expect(out.session.status).toBe('lobby');
    expect(out.session.bossMaxHp).toBeGreaterThanOrEqual(1200);
  });

  it('2. GET phòng không lộ hostToken', async () => {
    const out = await createRoom();
    const res = mockRes();
    await handleGetClassroomSession(
      { params: { roomCode: out.roomCode } } as unknown as Request,
      res
    );
    const body = res.json.mock.calls[0][0];
    expect(JSON.stringify(body)).not.toContain(out.hostToken);
    expect(body.hostToken).toBeUndefined();
  });

  it('3. đổi trạng thái sai hostToken trả 403', async () => {
    const out = await createRoom();
    const res = await hostAction(out.roomCode, 'wrong-token', 'start');
    expect(res.status).toHaveBeenCalledWith(403);
  });

  it('4. đúng hostToken start được và câu đang mở không lộ correctIndex', async () => {
    const out = await createRoom();
    const res = await hostAction(out.roomCode, out.hostToken, 'start');
    const session = res.json.mock.calls[0][0].session;
    expect(session.status).toBe('active');
    expect(session.currentQuestion.options).toHaveLength(4);
    expect(session.currentQuestion.correctIndex).toBeUndefined();
    expect(session.currentQuestion.explanation).toBeUndefined();
  });

  it('5. từ chối nộp đáp án khi phòng chưa bắt đầu (409)', async () => {
    const out = await createRoom();
    const res = await answer(out.roomCode, {
      studentId: 'stu1', studentName: 'A', questionIndex: 0, chosenIndex: 0, responseMs: 1000,
    });
    expect(res.status).toHaveBeenCalledWith(409);
  });

  it('6. nộp đáp án đúng gây sát thương và trả correctIndex', async () => {
    const out = await createRoom();
    await hostAction(out.roomCode, out.hostToken, 'start');
    const res = await answer(out.roomCode, {
      studentId: 'stu1', studentName: 'A', knightClass: 'duelist',
      questionIndex: 0, chosenIndex: 0, responseMs: 1000,
    });
    const body = res.json.mock.calls[0][0];
    expect(body.accepted).toBe(true);
    expect(body.isCorrect).toBe(true);
    expect(body.damageDealt).toBeGreaterThanOrEqual(100);
    expect(body.correctIndex).toBe(0);
    expect(body.bossCurrentHp).toBe(body.bossMaxHp - body.damageDealt);
  });

  it('7. nộp trùng câu là idempotent, không cộng dồn sát thương', async () => {
    const out = await createRoom();
    await hostAction(out.roomCode, out.hostToken, 'start');
    const payload = {
      studentId: 'stu1', studentName: 'A', knightClass: 'duelist',
      questionIndex: 0, chosenIndex: 0, responseMs: 1000,
    };
    const first = (await answer(out.roomCode, payload)).json.mock.calls[0][0];
    const second = (await answer(out.roomCode, payload)).json.mock.calls[0][0];
    expect(second.accepted).toBe(false);
    expect(second.damageDealt).toBe(first.damageDealt);
    expect(second.bossCurrentHp).toBe(first.bossCurrentHp);
  });

  it('8. báo cáo tổng hợp sau khi kết thúc', async () => {
    const out = await createRoom();
    await hostAction(out.roomCode, out.hostToken, 'start');
    await answer(out.roomCode, {
      studentId: 'stu1', studentName: 'A', questionIndex: 0, chosenIndex: 0, responseMs: 1000,
    });
    await answer(out.roomCode, {
      studentId: 'stu2', studentName: 'B', questionIndex: 0, chosenIndex: 3, responseMs: 1000,
    });
    await hostAction(out.roomCode, out.hostToken, 'finish');
    const res = mockRes();
    await handleGetClassroomReport(
      { params: { roomCode: out.roomCode } } as unknown as Request,
      res
    );
    const report = res.json.mock.calls[0][0];
    expect(report.participantCount).toBe(2);
    expect(report.classAccuracy).toBe(50);
    expect(report.leaderboard[0].studentId).toBe('stu1');
    expect(report.topMissedQuestions[0].questionIndex).toBe(0);
  });

  it('9. phòng không tồn tại trả 404', async () => {
    const res = mockRes();
    await handleGetClassroomSession(
      { params: { roomCode: '999999' } } as unknown as Request,
      res
    );
    expect(res.status).toHaveBeenCalledWith(404);
  });

  it('10. Zod schema kiểm duyệt payload', () => {
    expect(
      classroomCreateSessionSchema.safeParse({ source: 'custom_text' }).success
    ).toBe(false);
    expect(classroomCreateSessionSchema.safeParse({}).success).toBe(true);
    expect(classroomUpdateStateSchema.safeParse({ hostToken: 'x', action: 'hack' }).success).toBe(false);
    expect(
      classroomSubmitAnswerSchema.safeParse({
        studentId: 'stu1', studentName: 'A', questionIndex: 0, chosenIndex: 7,
      }).success
    ).toBe(false);
  });

  it('11. OpenAPI có đủ endpoint /api/classroom/sessions*', () => {
    const spec = buildOpenApiSpec();
    expect(spec.paths['/api/classroom/sessions']).toBeDefined();
    expect(spec.paths['/api/classroom/sessions/{roomCode}']).toBeDefined();
    expect(spec.paths['/api/classroom/sessions/{roomCode}/state']).toBeDefined();
    expect(spec.paths['/api/classroom/sessions/{roomCode}/answer']).toBeDefined();
    expect(spec.paths['/api/classroom/sessions/{roomCode}/report']).toBeDefined();
    expect(spec.tags.map((t) => t.name)).toContain('Classroom Arena');
  });
});
