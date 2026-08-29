import { Router, type Request, type Response } from "express";
import type { Pool } from "mysql2/promise";
import { getPostsTile } from "../handlers/postsTile";
import { getInitialViewport } from "../handlers/viewportInitial";
import { ingestDwellEvents } from "../handlers/dwellEvents";
import { getActiveEmbeddingConfig, setEmbeddingConfig } from "../handlers/embeddingConfig";
import { getHealth } from "../handlers/health";
import { InvalidBoundsError } from "../bbox";

export interface ServerAdapterRouterOptions {
  pool: Pool;
  /** 사용자 인증/식별은 호스트 앱 책임. 기본값은 ?userId= 쿼리스트링을 그대로 사용한다. */
  resolveUserId?: (req: Request) => string | null;
  /** "공개 게시글" 정의(예: status='published'). 값을 SQL AND 절에 그대로 이어붙이므로 상수만 사용한다. */
  postsWhere?: string;
  /** posts 테이블의 썸네일 컬럼명이 thumbnail_url이 아닌 배포를 위한 매핑 (기본값 "thumbnail_url"). */
  thumbnailColumn?: string;
}

/**
 * Express 4는 async 핸들러에서 던진/reject된 에러를 자동으로 잡아주지 않는다 — 잡지 않으면
 * unhandled rejection으로 프로세스 전체가 죽는다. 모든 라우트를 이 래퍼로 감싸 요청 하나의
 * 실패가 서버 전체를 내려버리지 않게 한다.
 */
function asyncHandler(handler: (req: Request, res: Response) => Promise<void>) {
  return async (req: Request, res: Response) => {
    try {
      await handler(req, res);
    } catch (err) {
      if (err instanceof InvalidBoundsError) {
        res.status(400).json({ error: { code: "INVALID_BOUNDS", message: err.message } });
        return;
      }
      console.error("[server-adapter] unhandled request error:", err);
      res.status(500).json({ error: { code: "INTERNAL_ERROR", message: (err as Error).message } });
    }
  };
}

/**
 * 02-api-spec.md에 정의된 엔드포인트를 Express Router로 마운트한다.
 * 핵심 로직은 handlers/* 의 프레임워크 무관 함수에 있고, 이 파일은 HTTP 계층 어댑터일 뿐이다.
 */
export function createServerAdapterRouter(options: ServerAdapterRouterOptions): Router {
  const router = Router();
  const resolveUserId = options.resolveUserId ?? ((req) => (req.query.userId as string) ?? null);

  router.get(
    "/posts/tile",
    asyncHandler(async (req, res) => {
      const box = {
        minX: Number(req.query.minX),
        maxX: Number(req.query.maxX),
        minY: Number(req.query.minY),
        maxY: Number(req.query.maxY),
      };
      const limit = req.query.limit ? Number(req.query.limit) : undefined;
      const result = await getPostsTile(options.pool, box, limit, options.postsWhere, options.thumbnailColumn);
      res.json(result);
    })
  );

  router.get(
    "/viewport/initial",
    asyncHandler(async (req, res) => {
      const userId = resolveUserId(req);
      const temperature = req.query.temperature ? Number(req.query.temperature) : undefined;
      const result = await getInitialViewport(options.pool, userId, temperature, options.postsWhere);
      res.json(result);
    })
  );

  router.post(
    "/events/dwell",
    asyncHandler(async (req, res) => {
      const result = await ingestDwellEvents(options.pool, req.body);
      res.status(202).json(result);
    })
  );

  router.get(
    "/embedding-config",
    asyncHandler(async (_req, res) => {
      const config = await getActiveEmbeddingConfig(options.pool);
      res.json(config);
    })
  );

  router.put(
    "/embedding-config",
    asyncHandler(async (req, res) => {
      const configVersion = await setEmbeddingConfig(options.pool, req.body);
      res.json({ configVersion, requiresReindex: true });
    })
  );

  router.get(
    "/health",
    asyncHandler(async (_req, res) => {
      res.json(await getHealth(options.pool));
    })
  );

  return router;
}
