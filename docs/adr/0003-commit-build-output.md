# Commit build output so a GitHub install works

`dsh plugin --profile web add github:...` hands the install to pnpm 11, which blocks a git dependency's build scripts until the user approves them. We therefore commit the compiled `lib/` and the client bundle, so a GitHub install has runnable code without any build step.
