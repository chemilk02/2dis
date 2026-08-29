export interface AffinityCandidate {
  postId: string;
  score: number;
}

/**
 * FR-4.3: 체류시간 기반 선호도 점수(decayed_score)를 softmax 확률분포로 바꿔 게시글 1개를
 * 확률적으로 샘플링한다. 평균 좌표가 아니라 "체류시간이 길수록 뽑힐 확률이 높아지는" 방식.
 * temperature가 낮을수록 상위 점수 게시글로 쏠리고, 높을수록 분포가 평평해진다.
 */
export function sampleByAffinity(
  candidates: AffinityCandidate[],
  temperature = 1.0,
  random: () => number = Math.random
): string | null {
  if (candidates.length === 0) return null;
  if (temperature <= 0) throw new Error("temperature must be positive");

  const maxScore = Math.max(...candidates.map((c) => c.score));
  const weights = candidates.map((c) => Math.exp((c.score - maxScore) / temperature));
  const totalWeight = weights.reduce((sum, w) => sum + w, 0);

  let threshold = random() * totalWeight;
  for (let i = 0; i < candidates.length; i++) {
    threshold -= weights[i];
    if (threshold <= 0) return candidates[i].postId;
  }
  return candidates[candidates.length - 1].postId;
}
