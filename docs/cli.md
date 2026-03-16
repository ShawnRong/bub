# CLI

`bub` currently exposes five builtin commands: `run`, `gateway`, `chat`, `login`, and the hidden compatibility command `message`.

## `bub run`

Run one inbound message through the full framework pipeline and print outbounds.

```bash
uv run bub run "hello" --channel cli --chat-id local
```

Common options:

- `--workspace/-w`: workspace root, declared once on the top-level CLI and shared by all subcommands
- `--channel`: source channel (default `cli`)
- `--chat-id`: source endpoint id (default `local`)
- `--sender-id`: sender identity (default `human`)
- `--session-id`: explicit session id (default is `<channel>:<chat_id>`)

Comma-prefixed input enters internal command mode:

```bash
uv run bub run ",help"
uv run bub run ",tools"
uv run bub run ",fs.read path=README.md"
```

Unknown comma commands fall back to shell execution:

```bash
uv run bub run ",echo hello-from-shell"
```

## `bub hooks`

Print hook-to-plugin bindings discovered at startup.

```bash
uv run bub hooks
```

`hooks` remains available for diagnostics, but it is hidden from the top-level help.

## `bub gateway`

Start channel listener mode (defaults to all non-`cli` channels).

```bash
uv run bub gateway
```

Enable only selected channels:

```bash
uv run bub gateway --enable-channel telegram
```

`bub message` is kept as a hidden compatibility alias and forwards to the same command implementation.

## `bub chat`

Start an interactive REPL session via the `cli` channel.

```bash
uv run bub chat
uv run bub chat --chat-id local --session-id cli:local
```

## `bub login`

Authenticate with a supported OAuth provider and persist the resulting credentials locally.

OpenAI Codex uses `CODEX_HOME` (default `~/.codex`):

```bash
uv run bub login openai
```

Manual callback mode is useful when the local redirect server is unavailable. `--manual` also skips auto-opening the browser:

```bash
uv run bub login openai --manual --no-browser
```

After login, you can use an OpenAI model without setting `BUB_API_KEY`:

```bash
BUB_MODEL=openai:gpt-5-codex uv run bub chat
```

GitHub uses the GitHub device flow and stores credentials under `XDG_CONFIG_HOME/republic` (default `~/.config/republic`):

```bash
uv run bub login github
uv run bub login github --no-browser
uv run bub login github --manual
```

For GitHub, `--manual` means terminal-guided device flow without auto-opening the browser.

If you log in with a custom auth directory, set the matching runtime env var so Bub can load the same credentials later:

- `BUB_CODEX_HOME=/path/to/codex-home`
- `BUB_GITHUB_CONFIG_HOME=/path/to/config-home`

After login, you can use a GitHub Copilot-backed model without setting `BUB_API_KEY`:

```bash
BUB_MODEL=github-copilot:openai/gpt-4.1-mini uv run bub chat
```

GitHub model ids use the catalog form `<publisher>/<model>`, for example `openai/gpt-4.1-mini` or `openai/gpt-4.1-nano`.

If the upstream endpoint expects a specific OpenAI-compatible request shape, set `BUB_API_FORMAT`:

- `completion`: legacy completion-style format; default
- `responses`: OpenAI Responses API format
- `messages`: chat-completions-style messages format

```bash
BUB_MODEL=openai:gpt-5-codex BUB_API_FORMAT=responses uv run bub chat
```

## Notes

- `--workspace` is parsed before the subcommand, for example `uv run bub --workspace /repo chat`.
- `run` prints each outbound as:

```text
[channel:chat_id]
content
```
