# Language

- **Conversation with the owner: the language the user writes in.**
- **Everything written into a repository: English** — docs, READMEs, code comments,
  commit messages, PR titles and descriptions, agent config (`.claude/`, `CLAUDE.md`).
- **Exception = declared in the file's header.** A Markdown file whose first line is
  `<!-- lang: fr … -->` is written and maintained in French; extend it in French, never
  translate it. A repository lists its exceptions in its own `CLAUDE.md`.
- A new exception only on the owner's request.
- A French file without the header is a leftover: translate it when you touch it, or say so.
