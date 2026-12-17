# Maintainer Guide

This document explains how ConfigKit is maintained and how contributors can help keep the project reliable, welcoming, and safe.

## Maintainer responsibilities

Maintainers are responsible for:
- Reviewing issues and asking for the information needed to reproduce a problem.
- Prioritizing bugs, accessibility, privacy, security, and reliability work.
- Reviewing pull requests for correctness, clarity, tests, and compatibility.
- Keeping documentation accurate and identifying changes that are not yet deployed.
- Publishing release notes that distinguish completed, tested, and still-planned work.
- Treating contributors respectfully and applying project rules consistently.

## Issue triage

When reviewing a new issue:
1. Check whether it is a duplicate or already being tracked.
2. Confirm the affected page, browser/device, expected result, and actual result.
3. Request a minimal reproduction where practical. Never ask people to post passwords, tokens, private keys, personal student data, or other secrets.
4. Apply an existing label only when it accurately describes the report.
5. Prioritize security and privacy reports promptly; follow [SECURITY.md](SECURITY.md) for vulnerability reports.
6. Close issues only when resolved, confirmed duplicate, or clearly outside the project scope. Explain the reason.

## Pull-request review

Before merging a contribution:
- Confirm the change matches the issue or stated goal and stays within scope.
- Inspect the full diff, including generated files and dependency changes.
- Run relevant automated checks and manual tests where possible.
- Check keyboard access, mobile layouts, error states, and supported browsers when relevant.
- Review authentication, authorization, database policies, and server-side validation for security-sensitive changes.
- Check that analytics do not collect student names, email addresses, grades, or unnecessary personal information.
- Confirm no credentials, API keys, private URLs, or personal data are committed.
- Require clear documentation for configuration changes and note any external service or cost implications.
- Do not describe a feature as deployed or production-ready unless deployment and the relevant tests have actually been verified.

## Releases

For each release:
1. Summarize user-visible changes and important fixes.
2. List known limitations and features that remain experimental or incomplete.
3. Record the checks performed and platforms tested.
4. Identify database migrations, environment variables, or external service setup that operators must complete.
5. Keep rollback or recovery notes for changes that affect data or authentication.

## Community standards

- Be welcoming to first-time contributors.
- Give specific, constructive review feedback.
- Explain decisions and provide a path to revise rejected contributions.
- Do not reward spam, artificial stars, copied work, or low-quality activity.
- Respect the project's [contribution guidelines](CONTRIBUTING.md) and [security policy](SECURITY.md).

## Current project status

This guide defines a process; it does not claim that a maintainer team, formal release schedule, or external review program is already in place. Update this section when those arrangements are actually established.
