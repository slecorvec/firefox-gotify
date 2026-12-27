# Secrets: use, don't read

Secret files (`.env`, private keys, tool configs holding tokens) may be **used** — tools
consume them in place — but their content never enters the conversation: anything read
is sent to the model provider.

- Never `cat`/`grep`/`head`/copy/encode a secret file, or echo the variables it defines.
  Pass the path to the tool that consumes it.
- Existence and permission checks (`[ -f … ]`, `ls -l`) are fine; content access is not.
- Auditing files for secrets: print file names (`grep -l`) or key names (`cut -d= -f1`),
  never values, not even through a mask. Locate a hit with `grep -n … | cut -d: -f1,2`,
  never `grep -o` (a second match on the line can fall inside the value).
- Databases copied for analysis hold API keys and password hashes: query named
  tables/columns only, never `select *`.
- If a task genuinely requires seeing a secret value, stop and ask.
- If a legitimate command returns a secret anyway: report what leaked and through which
  call — **never the value** — treat it as burnt, propose rotation and the masking that
  stops the same call from leaking again.
