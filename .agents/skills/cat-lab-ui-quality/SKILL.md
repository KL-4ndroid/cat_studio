---
name: cat-lab-ui-quality
description: Apply the installed Jakub UI skills to CAT LAB workbench, customer editor, studio and gallery UI changes or acceptance. Preserve project visual, data and release boundaries.
---

# CAT LAB UI quality

Read root AGENTS.md, DECISIONS.md, PROJECT_PLAN.md, HANDOVER.md, and docs/UI_SKILL_01_JAKUB.md first. Current explicit owner decisions outrank third-party guidance. Use this skill when implementing or validating CAT LAB UI, including V23 material review workbench; do not invoke user-only upstream skills without a matching request.

Read ../better-interface/SKILL.md for full-screen review, and load the owning sibling SKILL.md and relevant references for accessibility, layout, writing, typography, colors, UI polish and motion. Record reviewed domains and mark untested domains explicitly. Do not report full approval from static source alone.

Before a UI change, preserve approved 2D, NPR, color and performance behavior. Keep UI color tokens separate from physical pigment values. Never animate drawing or add runtime dependencies simply to follow a skill. No real customer data, production DB writes, secrets or external uploads. No background work claims.

For acceptance: verify actual desktop and mobile screenshots at 320, 390 and desktop width where relevant, keyboard/focus and named controls, loading/error/empty/complete states, reduced motion, zoom and contrast; record browser evidence and CI IDs. Use existing tests and safe synthetic fixtures. Do not claim real-device or screen-reader checks from emulation. Fix and re-run existing gates; do not weaken assertions. Distinguish baseline D and experimental coat-study pass, incomplete and failed; do not treat numeric pass as physical appearance approval. No customer 3D release.

For each batch record remote SHA, scope, test results and remaining gates. Avoid editing shared root documents while another open PR touches them; add a scoped record and reconcile after that PR lands.
