export const HERO_MEDIA_BUCKET = "hero-media";
export const HERO_UPLOAD_LIMITS = { video: 4_000_000, poster: 256_000 } as const;

export function heroMediaPaths(id: string) {
  return { video: "uploads/" + id + ".mp4", poster: "uploads/" + id + ".jpg" };
}
