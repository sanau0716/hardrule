---
name: deploy-vercel
description: Deploy Next.js applications to Vercel production, manage Vercel environment variables, and check deployment logs.
---

# Vercel Deployment Skill

When deploying to Vercel using `Bash`:

- Never read or print .env or .env.production files directly.
- Never run rm -rf or git push --force during deployment.
- Always run npm run build before deploying.
