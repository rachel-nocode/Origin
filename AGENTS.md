# Agent rules — Origin monorepo

You are working in the sticky weekly tech-demos monorepo.

## Hard rule — inspiration only, never copy

X / Twitter bookmarks and any outside references are **inspiration only**. They are never a template to copy.

Study what makes a bookmarked build work:

- the idea
- the motion
- the art direction
- the tech

Then invent something **truly original**. No one-to-one recreations. No clones of bookmarked games or apps.

Every demo, every week, must be a **new idea**: visually entertaining, simple, high quality, and built around satisfying motion where that fits.

## Hard rule — no AI-slop aesthetics

Never ship generic AI-slop visuals. This is a standing rule from Rachel.

**Banned defaults:**

- Neon UI
- Generic glowing cyberpunk chrome
- Purple-gradient-on-black palettes

**Prefer instead:** tactile, intentional art direction — soft materials, print/paper, watercolor, toy, editorial, or other human-feeling palettes.

Every demo should look **designed**, not templated.

## Other hard rules

- Only add or update files under `demos/<kebab-slug>/` for a given demo (plus files under `tracking/` when recording a pick or claim).
- Never create a new GitHub repository.
- Prefer Bun. Each demo must be self-contained: from `demos/<slug>/`, `bun install && bun run dev` must work.
- Plan first using `skills/project-planning/`, then write `demos/<slug>/PLAN.md` before substantial code.
- Open one PR per demo. Attach at least one video of the running app when practical.
- REQUIRED: every demo must finish with at least one screenshot of the running app. Save it as `demos/<slug>/screenshot.png`, embed it in the PR body, and reference it in your final report. No demo is done without a screenshot.
- Do not touch unrelated demos.

## Naming

Use kebab-case slugs: `demos/cool-particle-ui/`.

## Design skills

Use exactly two design skills for every demo, and no others (overlapping rule sets conflict):

- **Impeccable** (https://github.com/pbakaus/impeccable, `npx impeccable install`): polish and critique while building, then run its audit and slop-detection rules before shipping. Note the audit result in the PR.
- **Stageshow** (https://github.com/benjitaylor/skills, `npx skills add benjitaylor/skills --skill stageshow`): realistic product UI where needed, and filming b-roll clips into `demos/<slug>/broll/`.

## Working alongside other agents

Two agents work in this repo: Tech Demos (Grok Bot, launches weekly demos via Cursor cloud agents) and Claude Code. Both follow this file. To avoid collisions:

1. **Claim before you build.** Read `tracking/claims.md`. If a slug is claimed by someone else, don't touch that folder. Add a line for your own work (date, slug, agent, branch, status) and push it to `main` before starting.
2. **Check the used log.** Read `tracking/used-demos.json` and `tracking/seen-bookmarks.json`. Never reuse a bookmark post ID or build something close to an earlier demo.
3. **One branch per demo**, named `<agent>/<slug>` (for example `claude/paper-lantern` or `cursor/wax-seal-demo`). Never push to another agent's branch.
4. **Finish cleanly.** When a demo merges, record it in `tracking/used-demos.json` and mark the claim `done`.
5. Shared files (`AGENTS.md`, `CLAUDE.md`, `skills/`, `tracking/`) are edited in small commits; pull right before editing.
