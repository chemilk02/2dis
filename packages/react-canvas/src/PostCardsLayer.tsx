import type { ReactNode } from "react";
import type { Post } from "@chemilk02/shared";
import type { PositionedPost } from "./layout/overlapAvoidance";
import type { Viewport } from "./types";

export interface PostCardsLayerProps {
  posts: PositionedPost[];
  viewport: Viewport;
  renderCard?: (post: Post) => ReactNode;
  observe: (el: Element | null) => void;
}

/** web/coord 두 레이아웃 타입이 공유하는 카드 렌더링 레이어. 좌표→화면 픽셀 변환 공식은 하나만 존재한다. */
export function PostCardsLayer({ posts, viewport, renderCard, observe }: PostCardsLayerProps) {
  return (
    <>
      {posts.map((post) => {
        const screenX = (post.layoutX - viewport.centerX) * viewport.pixelsPerUnit + viewport.width / 2;
        const screenY = (post.layoutY - viewport.centerY) * viewport.pixelsPerUnit + viewport.height / 2;
        return (
          <div
            key={post.id}
            data-post-id={post.id}
            ref={observe}
            style={{ position: "absolute", transform: `translate(${screenX}px, ${screenY}px)` }}
          >
            {renderCard ? renderCard(post) : <DefaultCard post={post} />}
          </div>
        );
      })}
    </>
  );
}

function DefaultCard({ post }: { post: Post }) {
  return (
    <div style={{ width: 160, padding: 8, border: "1px solid #ddd", borderRadius: 8, background: "#fff" }}>
      {post.thumbnailUrl && (
        <img src={post.thumbnailUrl} alt="" style={{ width: "100%", borderRadius: 4, display: "block" }} />
      )}
      <div style={{ fontSize: 13, marginTop: 4 }}>{post.title}</div>
    </div>
  );
}
