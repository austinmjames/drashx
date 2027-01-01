/** Pictures for guide previews, by guide address. Files are in public/guide-pictures: 16:9, at least 1200 × 675, no words in the picture,
 * JPEG or PNG, up to 500 KB. A guide that is not listed keeps the plain card. */
export type GuidePicture = {
  file: `${string}.${"jpg" | "png"}`;
  /** What the picture shows, for people who cannot see it. */
  alt: string;
  /** The part that must stay in view when the sides are trimmed, such as "30% center". */
  focus?: string;
};
export const guidePictures: Readonly<Partial<Record<string, GuidePicture>>> = {};
