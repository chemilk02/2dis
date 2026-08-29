# 2dis — 2D 무한 스크롤 게시글 뷰어

`docs/` 의 기능/API/DB 명세를 구현한 모노레포. 3개 패키지로 구성된다.

| 패키지 | 역할 |
|---|---|
| `packages/shared` | 세 패키지가 공유하는 타입 (`Post`, `EmbeddingConfig`, `DwellEvent` 등) |
| `packages/indexer` | 오프라인 배치: 게시글 → 임베딩(KURE-v1 기본) → UMAP 2D 투영 → MySQL 저장 |
| `packages/server-adapter` | Express 마운트용 API: bounding-box 조회, 체류시간 기반 초기 뷰포트, 이벤트 수집 |
| `packages/react-canvas` | npm 배포 대상 React/TSX 2D 무한 스크롤 컴포넌트 |

## 빠른 시작

```bash
npm install
npm run build
```

### 1. DB 스키마 적용

```bash
mysql -u root -p your_db < sql/001_init.sql
```

기존 `posts`에 게시글이 이미 있다면, `post_position`이 NOT NULL이므로 인덱서를 먼저 한 번 돌려
좌표를 채운 뒤 `sql/001_init.sql`의 `ALTER TABLE` 구문을 적용해야 한다 (docs/03 7절 참고).

### 2. 인덱서 실행 (배치)

```bash
MYSQL_HOST=localhost MYSQL_USER=root MYSQL_PASSWORD=pw MYSQL_DATABASE=your_db \
  node packages/indexer/dist/cli.js
```

전체 재투영(주기 재학습)은 `--reproject` 플래그로 실행한다.

기본 임베딩 provider(`KureV1Provider`)는 `@xenova/transformers`로 로컬 ONNX 추론을 한다.
`nlpai-lab/KURE-v1`은 아직 ONNX 변환본이 없으므로, 실제 배포 전 자체 변환본을 올리고
`KURE_MODEL_REPO` 환경변수로 repo id를 지정해야 한다 (기본값은 검증용 다국어 모델 `Xenova/bge-m3`).

### 3. server-adapter를 Express 앱에 마운트

```ts
import express from "express";
import mysql from "mysql2/promise";
import { createServerAdapterRouter } from "@chemilk02/server-adapter";

const pool = mysql.createPool({ host: "localhost", user: "root", password: "pw", database: "your_db" });
const app = express();
app.use(express.json());
app.use("/api", createServerAdapterRouter({ pool, resolveUserId: (req) => req.user?.id ?? null }));
app.listen(3000);
```

### 4. React 앱에서 캔버스 사용

```tsx
import { InfiniteCanvas2D } from "@chemilk02/react-canvas";

function Feed({ userId, sessionId }: { userId: string; sessionId: string }) {
  const [initial, setInitial] = useState<{ x: number; y: number } | null>(null);

  useEffect(() => {
    fetch(`/api/viewport/initial?userId=${userId}`).then((r) => r.json()).then(setInitial);
  }, [userId]);

  if (!initial) return null;

  return (
    <InfiniteCanvas2D
      initialViewport={initial}
      userId={userId}
      sessionId={sessionId}
      fetchTile={(box) =>
        fetch(`/api/posts/tile?minX=${box.minX}&maxX=${box.maxX}&minY=${box.minY}&maxY=${box.maxY}`).then((r) =>
          r.json()
        )
      }
      onDwellBatch={(batch) =>
        fetch("/api/events/dwell", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(batch),
        })
      }
    />
  );
}
```

#### `layoutType`: web type vs coord type

| | `layoutType="web"` (기본값) | `layoutType="coord"` |
|---|---|---|
| 배치 | 임베딩 좌표를 거의 그대로 사용, 겹칠 때만 미세 보정 | 게시글 수만큼 **빈 칸 없이** 꽉 채운 균등 격자(재귀 이분 배치) |
| 이동 | 자유 드래그 팬 + 휠 줌(연속) | 휠/드래그 한 번에 정확히 셀 1개씩 이동(페이지네이션) |
| 데이터 로딩 | 타일 단위 점진적 fetch | 넉넉한 bounding box로 대상 전체를 한 번에 fetch 후 1회 배치 |
| 용도 | 클러스터 형태·밀도를 있는 그대로 탐색 | 빈 칸 없는 카탈로그처럼 한 칸씩 훑어보기 |

coord type은 좌표를 그리드에 단순 반올림하지 않는다 — 그러면 임베딩 공간이 성긴 곳에 빈 칸이
생긴다. 대신 그리드의 더 긴 축을 절반씩 재귀적으로 나누고 그때마다 게시글도 같은 좌표축으로
정렬해 정확히 같은 개수로 나눠 담는다(KD-tree식 균형 분할, `layout/denseGrid.ts`). 좌표가
가까운 게시글은 재귀 내내 같은 하위 사각형에 남기 때문에 그리드에서도 서로 인접하게
배치되고, 딱 맞아떨어지지 않는 나머지 칸은 항상 전체 데이터의 가장자리에만 생긴다.

```tsx
<InfiniteCanvas2D
  layoutType="coord"
  coordCellPixelSize={220} // 그리드 한 칸의 화면 픽셀 크기
  // ...나머지 props는 동일 (fetchTile은 대상 범위 전체를 한 번에 반환할 수 있도록
  // 충분히 큰 limit을 갖는 게 좋다 — 데모는 &limit=1000 사용)
/>
```

## 동작 검증

이 프로젝트는 실제 서비스 DB에 연결해 눈으로 확인해본 데모 앱으로 검증했지만, 그 데모는 특정
실서비스의 실제 스키마·마이그레이션을 담고 있어 공개 저장소에는 포함하지 않았다. `packages/*`의
순수 로직은 아래 단위 테스트로, 통합 동작은 자신의 MySQL 인스턴스에 위 빠른 시작 절차를 그대로
따라 해보면 확인할 수 있다.

## 테스트

```bash
npm test        # 순수 로직(머지 전략, 해싱, bbox, softmax 샘플링, 타일링, 겹침 방지) 단위 테스트
npm run typecheck
```

DB/네트워크에 의존하는 코드(MySQL 쿼리, KureV1Provider 추론)는 실제 인프라 없이는
단위 테스트로 검증하기 어려워 통합 테스트 범위로 남겨뒀다.

## 문서

- [docs/01-functional-spec.md](docs/01-functional-spec.md)
- [docs/02-api-spec.md](docs/02-api-spec.md)
- [docs/03-db-requirements.md](docs/03-db-requirements.md)
