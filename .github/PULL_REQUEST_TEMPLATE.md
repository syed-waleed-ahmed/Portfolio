# Summary

<!-- What does this change do, and why? Link the issue it fixes, for example "Fixes #12". -->
<!-- The content (projects, experience, skills, figures, links) is the owner's: see CONTRIBUTING.md. -->

## Type of change

- [ ] Bug fix
- [ ] Accessibility fix
- [ ] Typo or broken link
- [ ] Performance
- [ ] Docs, CI or tooling
- [ ] Content (owner only)

## Checklist

- [ ] `npm run lint`, `npm run typecheck` and `npm test` pass (`npm test` includes the repository invariants)
- [ ] Anything rendered changed: `npm run build` and `npm run test:e2e` pass
- [ ] A new dependency or a change to what a page loads: `npm run size` in `frontend/` passes after a build
- [ ] Docs updated in the same pull request if behaviour changed
- [ ] `CHANGELOG.md` has an entry under `Unreleased` if visitors would notice the change
- [ ] No secrets in the diff (`frontend/.dev.vars` stays local)
