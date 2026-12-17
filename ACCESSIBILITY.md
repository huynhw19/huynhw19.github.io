# Accessibility at ConfigKit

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
