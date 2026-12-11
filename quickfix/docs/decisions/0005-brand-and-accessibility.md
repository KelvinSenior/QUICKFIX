# 0005: Brand assets and colour accessibility

- Status: Accepted
- Date: 2026-12-09

## Context
The brand references are a rendered logo (gear, bearing, crossed wrench-waves, "QUICKFIX" wordmark) on a dark, glowing background, and Figma screens using a royal blue with an orange booking button. The product must meet accessible contrast.

## Decision
- **Original logo:** `design-references/QUICKFIX-Logo.png`, cropped and compressed to `frontend/public/brand/quickfix-logo.webp` (35 KB, down from 2.2 MB). It's used unchanged on dark brand surfaces (the sign-in panel and the home hero).
- **Light backgrounds:** `frontend/public/brand/quickfix-mark.svg` is a flat vector rendering of the same mark for headers, favicons and small sizes. The rendered artwork can't be used there: its glow and dark backdrop don't work on white. **This is interim.** Replace the file with designer-supplied vector artwork when available; nothing else needs to change.
- **Wordmark:** the serif "QuickFix" from the Figma screens, set in Georgia with serif fallbacks.
- **Colours:**
  - Brand blue `#1F57D6` is sampled from the logo. It has 6.2:1 contrast with white.
  - The booking orange changes from `#FF5722` (3.2:1 with white, which fails WCAG AA for button text) to **`#CF3F0A` (4.8:1)**. It's still recognisably the Quickfix orange.
  - Light sky blue `#2EA3F2` is decorative only and is never used for text.
- **Typography:** Inter Variable, self-hosted.

## Consequences
- Every text and background colour pair in `_tokens.scss` meets WCAG AA. New colours must be checked before they're added.
