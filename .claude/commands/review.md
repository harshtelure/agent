Run an architecture-aware code review of staged or recent changes.

Argument: $ARGUMENTS (optional: file path, or "staged", or "last-commit")

Steps:

1. Determine what to review:
   - If argument is a file path → review that file
   - If argument is "last-commit" → `git diff HEAD~1 HEAD`
   - Default (no argument or "staged") → `git diff --staged`

2. If there are no staged changes and no argument, run `git diff HEAD~1 HEAD` instead and note that.

3. Collect the diff:
   ```bash
   git diff --staged    # or appropriate variant
   ```

4. Also read the full current version of each changed file for full context.

5. Apply the ms-reviewer agent checklist to every changed file:
   - Docker rebuild requirement
   - LLM/embedding factory compliance
   - API surface compliance
   - KADB service key sync
   - KG pipeline patterns (advisory locks, backoff cap)
   - SS backend config rules
   - Frontend API call correctness
   - Security (no hardcoded secrets, parameterized SQL)
   - General code quality (type hints, async, logging, Celery limits)

6. Report findings grouped by severity:
   - **CRITICAL** — must fix before merge (security issues, broken architecture patterns)
   - **WARNING** — should fix (missing rebuild, silent error handling)
   - **SUGGESTION** — nice to have (style, clarity)

7. End with: `APPROVED`, `APPROVED WITH SUGGESTIONS`, or `CHANGES REQUIRED`

Always cite file:line for every finding and show the fix inline.
