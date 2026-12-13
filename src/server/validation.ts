import type {
  ErrorRequestHandler,
  NextFunction,
  Request,
  RequestHandler,
  Response,
} from 'express';
import { z } from 'zod';

export type ValidationLocation = 'body' | 'params' | 'query';

export type ApiValidationErrorCode =
  | 'VALIDATION_ERROR'
  | 'INVALID_JSON'
  | 'PAYLOAD_TOO_LARGE';

export interface ValidationIssueDetail {
  location: ValidationLocation;
  path: string;
  message: string;
}

export interface ApiValidationErrorResponse {
  error: string;
  code: ApiValidationErrorCode;
  details?: ValidationIssueDetail[];
}

export interface ValidatedRequestData {
  body?: unknown;
  params?: unknown;
  query?: unknown;
}

export interface ValidateRequestSchemas {
  body?: z.ZodType;
  params?: z.ZodType;
  query?: z.ZodType;
}

/**
 * Chuyển danh sách lỗi Zod thành mảng chi tiết ngắn gọn, thống nhất cho API `/api/*`.
 */
export function formatZodIssues(
  location: ValidationLocation,
  issues: ReadonlyArray<{ path: ReadonlyArray<PropertyKey>; message: string }>
): ValidationIssueDetail[] {
  return issues.map((issue) => ({
    location,
    path:
      issue.path.length > 0
        ? issue.path.map((segment) => String(segment)).join('.')
        : location,
    message: issue.message,
  }));
}

/**
 * Middleware Express kiểm duyệt `params`, `query`, `body` bằng Zod.
 * Trả HTTP 400 (`code: 'VALIDATION_ERROR'`) nếu không hợp lệ,
 * hoặc gán dữ liệu đã ép kiểu/làm sạch rồi gọi `next()`.
 */
export function validateRequest(schemas: ValidateRequestSchemas): RequestHandler {
  return (req: Request, res: Response, next: NextFunction): void => {
    const details: ValidationIssueDetail[] = [];
    const validated: ValidatedRequestData = {};

    let parsedParamsData: unknown;
    let parsedQueryData: unknown;
    let parsedBodyData: unknown;

    if (schemas.params) {
      const result = schemas.params.safeParse(req.params ?? {});
      if (!result.success) {
        details.push(...formatZodIssues('params', result.error.issues));
      } else {
        parsedParamsData = result.data;
        validated.params = result.data;
      }
    }

    if (schemas.query) {
      const result = schemas.query.safeParse(req.query ?? {});
      if (!result.success) {
        details.push(...formatZodIssues('query', result.error.issues));
      } else {
        parsedQueryData = result.data;
        validated.query = result.data;
      }
    }

    if (schemas.body) {
      const result = schemas.body.safeParse(req.body ?? {});
      if (!result.success) {
        details.push(...formatZodIssues('body', result.error.issues));
      } else {
        parsedBodyData = result.data;
        validated.body = result.data;
      }
    }

    if (details.length > 0) {
      const payload: ApiValidationErrorResponse = {
        error: details[0].message || 'Dữ liệu yêu cầu không hợp lệ.',
        code: 'VALIDATION_ERROR',
        details,
      };
      res.status(400).json(payload);
      return;
    }

    if (!res.locals || typeof res.locals !== 'object') {
      (res as unknown as { locals: Record<string, unknown> }).locals = {};
    }
    res.locals.validated = validated;

    if (schemas.params && parsedParamsData !== undefined) {
      req.params = parsedParamsData as Request['params'];
    }

    if (schemas.body && parsedBodyData !== undefined) {
      req.body = parsedBodyData;
    }

    if (schemas.query && parsedQueryData !== undefined) {
      try {
        req.query = parsedQueryData as Request['query'];
      } catch {
        // Express 5 định nghĩa req.query là getter chỉ đọc; dữ liệu sạch đã nằm trong res.locals.validated.query
      }
    }

    next();
  };
}

/**
 * Error-handling middleware bắt lỗi từ `express.json()` (JSON sai cú pháp / payload quá lớn)
 * để trả JSON chuẩn thay vì stack trace HTML.
 */
export const apiJsonErrorHandler: ErrorRequestHandler = (
  err,
  _req,
  res,
  next
) => {
  const errObj = err as {
    type?: string;
    status?: number;
    statusCode?: number;
    body?: unknown;
  } | null;
  const status = errObj?.status ?? errObj?.statusCode;

  if (errObj?.type === 'entity.too.large' || status === 413) {
    const payload: ApiValidationErrorResponse = {
      error: 'Dữ liệu gửi lên vượt quá dung lượng cho phép.',
      code: 'PAYLOAD_TOO_LARGE',
    };
    res.status(413).json(payload);
    return;
  }

  if (
    (err instanceof SyntaxError && (status === 400 || 'body' in err)) ||
    errObj?.type === 'entity.parse.failed'
  ) {
    const payload: ApiValidationErrorResponse = {
      error:
        'Nội dung JSON không hợp lệ. Vui lòng kiểm tra lại cú pháp JSON.',
      code: 'INVALID_JSON',
    };
    res.status(400).json(payload);
    return;
  }

  next(err);
};
