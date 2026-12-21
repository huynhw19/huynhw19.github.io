# Accessibility at ConfigKit

> ✨ **ConfigKit VIP Documentation** · A friendly, practical guide for the ConfigKit community.
>
> Take your time, follow the sections in order when a sequence is provided, and keep security and privacy in mind. This guide describes project documentation; actual availability can depend on the current website, account permissions, and deployed configuration.


ConfigKit aims to make its website, documentation and open-source project usable by as many people as practical, including people who use assistive technology or alternative ways of navigating.

This document describes project goals and contribution guidance. It is not a claim that every page currently conforms to WCAG or has been fully accessibility-tested.

## Accessibility goals

When building or changing a feature, aim to:

- Use semantic HTML elements and a logical heading structure.
- Make all essential actions operable with a keyboard, with a visible focus indicator.
- Give buttons, links, form controls and icon-only controls clear accessible names.
- Associate form labels with their controls and provide understandable instructions and error messages.
- Maintain sufficient text and control contrast, and do not communicate meaning through colour alone.
- Support browser zoom and responsive layouts without hiding essential content or requiring horizontal scrolling for ordinary text.
- Provide meaningful alternative text for informative images; use empty alternative text for decorative images.
- Provide captions or transcripts for meaningful audio and video where practical.
- Respect reduced-motion preferences and avoid unnecessary flashing or motion.
- Announce important dynamic status updates to assistive technology without moving focus unexpectedly.
- Keep link text descriptive and make navigation consistent.
- Use plain language and explain technical terms where possible.

## Guidance for contributors

Before submitting an interface change:

1. Navigate the changed workflow using a keyboard only.
2. Check that focus is visible and follows a sensible order.
3. Check labels, instructions and error messages on changed forms.
4. Inspect the page at a narrow viewport and at increased browser zoom.
5. Check colour contrast and ensure status is not conveyed by colour alone.
6. Where available, test with a screen reader or browser accessibility tools.
7. Record what you tested and any known limitations in the pull request.

Automated accessibility tools can help find issues, but they do not replace manual keyboard and assistive-technology checks.

## Reporting an accessibility barrier

Open a GitHub issue using the repository's issue templates. Describe:
- The page or feature and the action you were trying to complete.
- What happened and what you expected.
- Your browser and device, if relevant.
- An optional screenshot or short recording with personal information removed.

Do not include private account information, passwords, access tokens or other secrets. If the report also exposes a security issue, use the private reporting route in [SECURITY.md](SECURITY.md) instead.

## Scope and progress

Accessibility improvements are ongoing. Prioritise barriers that prevent people from understanding content, navigating, signing in, completing forms or using core workflows. Document known limitations honestly and avoid describing an untested feature as accessible or fully compliant.


---

## 🌟 Getting the best from this guide

This document is part of the ConfigKit documentation library. It is designed to make the relevant topic easier to understand, maintain, and discuss. You do not need to be an expert to use it: start with the section that matches your goal, read any prerequisites carefully, and work through one change at a time.

### A smooth workflow

1. **Understand the goal.** Identify the page, feature, policy, or workflow this document covers.
2. **Check the current project state.** The live website, repository, and connected services can change independently. Confirm what is currently deployed before relying on an older note.
3. **Make one focused change.** Keep edits small enough to review and reverse if needed.
4. **Verify the result.** Check the relevant page or workflow, review browser and service errors, and test the important success and failure paths.
5. **Document what changed.** Record the date, affected area, verification performed, and any remaining limitation without including secrets or personal information.

### 🔐 Privacy and security first

- Never commit passwords, private keys, service-role keys, OAuth client secrets, recovery codes, or private access tokens.
- Use the least access required for each task. Keep account-owned data protected by server-side authorization and database policies.
- Avoid placing personal information in screenshots, issue reports, analytics events, or public examples.
- Treat uploaded files and external links as untrusted until reviewed. Do not run unknown code simply because it appears in a guide.
- Be clear about what is tested, what is planned, and what still needs verification. A successful code change is not automatically proof of a successful production deployment.

### 🧭 If something does not work

First check that you are using the intended page and account, that the latest change has reached the deployed site, and that any required service configuration is present. Read the complete error message and note the affected page and action. Retry only after understanding whether the first attempt changed data. If the issue persists, prepare a concise report with reproduction steps and redacted evidence. Never include credentials or private account data.

### 📝 Keeping this document useful

Documentation should evolve alongside the product. When a workflow changes, update the relevant steps, links, screenshots, examples, and limitations together. Prefer plain language, descriptive headings, short paragraphs, and examples that can be safely copied. Remove outdated claims instead of leaving conflicting instructions in place.

**A good ConfigKit guide is clear, honest, accessible, and safe to follow.** Thanks for helping keep the project welcoming and well documented. 💛
