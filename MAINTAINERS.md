# Maintainer Guide

> ✨ **ConfigKit VIP Documentation** · A friendly, practical guide for the ConfigKit community.
>
> This guide is maintained with the project. Some details may change as pages, permissions, and connected services evolve.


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


---

## 🌟 Explore with confidence

Use this guide to understand the topic, plan your next step, and find the right place to verify the result. Read prerequisite notes before changing settings. If you are following an example, adapt it to the current project rather than copying values that belong to another environment.

### A simple success checklist

- [ ] I have identified the correct page, repository file, or service.
- [ ] I checked whether the feature already exists.
- [ ] I understand which account or permission level is required.
- [ ] I have avoided including secrets or unnecessary personal information.
- [ ] I tested the relevant workflow with safe sample data.
- [ ] I can explain what is complete and what remains unverified.

### 🔐 Keep accounts and information safe

Do not place passwords, private keys, service-role credentials, OAuth secrets, access tokens, or recovery codes in public files. Prefer least-privilege access, server-side authorization, and clear user consent. Review logs and screenshots before sharing them, and remove personal details that are not needed to explain the issue.

### 🧭 Troubleshooting without guesswork

Check the exact URL, account, and environment first. Confirm that the latest change is deployed, then inspect the full error message and identify the component that produced it. Test one change at a time. If the issue remains, report the steps to reproduce it and include only redacted diagnostic details.

### 📝 Documentation care

Keep this guide aligned with the current implementation. Use accessible headings, descriptive links, plain language, and complete examples. Clearly label optional settings and known limitations, and remove outdated steps when a workflow changes.

**Thanks for helping keep ConfigKit useful, friendly, and trustworthy.** 💛
