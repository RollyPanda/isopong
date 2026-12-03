# RALLY development instructions

- Every user-facing update must increment the version in `package.json` and the root package entries in `package-lock.json` (patch by default; minor for a feature release).
- Keep the small bottom-right version watermark visible in both 2D and 3D, including solo and multiplayer. Do not let HUD controls overlap it or make it intercept gameplay input.
- Use the shared version constants. Do not hardcode version labels in the HUD. Vite derives the build identifier from `VERCEL_GIT_COMMIT_SHA` or local Git automatically.
- Use the existing Vercel project `iso-pong/rally-table-tennis` for deployment reviews.

- The user has authorized merging completed task pull requests into `main` after the relevant checks pass, then verifying the existing Vercel production deployment. Do not stop solely to request merge approval; do not bypass failed checks.
