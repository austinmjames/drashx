# DrashX brand assets

Use the supplied monochrome DX mark without a separate wordmark. In the application header, use `DxMonogram` from `app/components/dx-monogram.tsx`; it inherits the foreground color of its surrounding surface. Its enclosing link supplies the accessible “DrashX” name.

- **Reusable vectors:** `public/brand/dx-dark.svg` for light backgrounds and `public/brand/dx-light.svg` for dark backgrounds.
- **Browser:** `app/favicon.ico` and the color-scheme-aware `app/icon.svg`.
- **Apple touch icon:** `app/apple-icon.png`.
- **App manifest:** `app/manifest.ts` references the 192px and 512px PNGs in `public/brand/`. They rasterize the same favicon silhouette: white DX on the dark tile. They are ordinary icons, not maskable artwork.

Next.js supplies the icon and manifest links in page metadata. This does not add offline reading or change the homepage design. If the mark changes, update all formats together and verify `/manifest.webmanifest`, its image URLs and the reader’s HTML head.
