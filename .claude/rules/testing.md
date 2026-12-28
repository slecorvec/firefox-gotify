# Tests

- **From the specification to the tests, in this order**: the specification, then an
  acceptance test book written from it (not from the code), then the automated tests written
  from the book. Each case has an identifier, and the title of its test carries it. A change of
  behaviour changes the case first, then the test.
- **Every test runs in CI**, on each pull request, end-to-end tests included (a real browser for
  a web application). A test that only runs in a session does not count. What cannot be
  automated stays in the book as a manual case, with its reason.
- A repository without a test job, or without end-to-end tests where users have a screen: add
  them with the first change that touches its behaviour, or say why not.
- Large work: hand the book, then each group of tests, to subagents with a narrow brief (files
  to read, files to write), so that the main context stays small. Run the whole suite yourself
  before relying on their report.
- **An expected result never changes together with the code alone.** A test that fails after a
  change of code means that the code is wrong, until the specification says otherwise. The pull
  request lists the cases and tests changed or removed, each with the sentence of the
  specification behind it.
- **Prove that the tests can fail.** Coverage shows what ran, not what is checked. For critical
  logic (scores, money, rights, saved data), break the code on purpose, one line at a time, in a
  throwaway worktree: a break that no test notices is a missing case, added to the book first.
- **Check the chain with a fresh context** before the pull request of a feature: the `reviewer`
  agent, lens "specification → book → tests → code", in both directions. It looks for a rule
  without a case, a case without a test, a test that checks less than its case says, and a
  behaviour of the code that no rule asks for. It gets the files, not your conclusions.
- Trust what runs (types, tests, CI, the real screen) over rereading your own work: a model that
  rereads itself without outside evidence confirms its own mistakes.
