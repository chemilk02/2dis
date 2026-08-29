import type { BoundingBox } from "@chemilk02/shared";

export class InvalidBoundsError extends Error {}

/** 02-api-spec.md `GET /api/posts/tile`의 INVALID_BOUNDS 에러 조건. */
export function assertValidBounds(box: BoundingBox): void {
  const values = [box.minX, box.maxX, box.minY, box.maxY];
  if (values.some((n) => !Number.isFinite(n))) {
    throw new InvalidBoundsError("minX/maxX/minY/maxY must be finite numbers");
  }
  if (box.minX > box.maxX || box.minY > box.maxY) {
    throw new InvalidBoundsError("min must not exceed max for each axis");
  }
}

/** 03-db-requirements.md 1절의 MBRContains 쿼리에 넘길 사각형 WKT 폴리곤을 만든다. */
export function boundingBoxToPolygonWkt(box: BoundingBox): string {
  const { minX, minY, maxX, maxY } = box;
  return `POLYGON((${minX} ${minY},${maxX} ${minY},${maxX} ${maxY},${minX} ${maxY},${minX} ${minY}))`;
}
