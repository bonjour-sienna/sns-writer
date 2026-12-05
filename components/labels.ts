export const PLATFORM_LABEL = {
  blog: "블로그",
  instagram: "인스타그램",
  linkedin: "링크드인",
} as const;

export const NODE_LABEL: Record<string, string> = {
  router: "라우터 · 플랫폼 결정",
  blog_writer: "블로그 작성자",
  instagram_writer: "인스타그램 작성자",
  linkedin_writer: "링크드인 작성자",
  blog_reviewer: "블로그 검토자",
  instagram_reviewer: "인스타그램 검토자",
  linkedin_reviewer: "링크드인 검토자",
  blog_style_reviewer: "블로그 문체 검토자 · AI 티·말투 점검",
  instagram_style_reviewer: "인스타그램 문체 검토자 · AI 티·말투 점검",
  linkedin_style_reviewer: "링크드인 문체 검토자 · AI 티·말투 점검",
  review_merge: "검토 종합",
  finalize: "마무리",
};

export const TONES = ["친근한", "전문적인", "유머러스한", "감성적인", "간결한"] as const;
