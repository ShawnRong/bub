"""Builtin CLI command adapter."""

# ruff: noqa: B008
from __future__ import annotations

import asyncio
import os
from pathlib import Path

import typer
from republic.auth.github_copilot import (
    GitHubCopilotOAuthLoginError,
    GitHubCopilotOAuthTokens,
    login_github_copilot_oauth,
)
from republic.auth.openai_codex import CodexOAuthLoginError, OpenAICodexOAuthTokens, login_openai_codex_oauth

from bub.channels.message import ChannelMessage
from bub.envelope import field_of
from bub.framework import BubFramework

DEFAULT_CODEX_REDIRECT_URI = "http://localhost:1455/auth/callback"


def run(
    ctx: typer.Context,
    message: str = typer.Argument(..., help="Inbound message content"),
    channel: str = typer.Option("cli", "--channel", help="Message channel"),
    chat_id: str = typer.Option("local", "--chat-id", help="Chat id"),
    sender_id: str = typer.Option("human", "--sender-id", help="Sender id"),
    session_id: str | None = typer.Option(None, "--session-id", help="Optional session id"),
) -> None:
    """Run one inbound message through the framework pipeline."""

    framework = ctx.ensure_object(BubFramework)
    inbound = ChannelMessage(
        session_id=f"{channel}:{chat_id}" if session_id is None else session_id,
        content=message,
        channel=channel,
        chat_id=chat_id,
        context={"sender_id": sender_id},
    )

    result = asyncio.run(framework.process_inbound(inbound))
    for outbound in result.outbounds:
        rendered = str(field_of(outbound, "content", ""))
        target_channel = str(field_of(outbound, "channel", "stdout"))
        target_chat = str(field_of(outbound, "chat_id", "local"))
        typer.echo(f"[{target_channel}:{target_chat}]\n{rendered}")


def list_hooks(ctx: typer.Context) -> None:
    """Show hook implementation mapping."""
    framework = ctx.ensure_object(BubFramework)
    report = framework.hook_report()
    if not report:
        typer.echo("(no hook implementations)")
        return
    for hook_name, adapter_names in report.items():
        typer.echo(f"{hook_name}: {', '.join(adapter_names)}")


def gateway(
    ctx: typer.Context,
    enable_channels: list[str] = typer.Option([], "--enable-channel", help="Channels to enable for CLI (default: all)"),
) -> None:
    """Start message listeners(like telegram)."""
    from bub.channels.manager import ChannelManager

    framework = ctx.ensure_object(BubFramework)

    manager = ChannelManager(framework, enabled_channels=enable_channels or None)
    asyncio.run(manager.listen_and_run())


def chat(
    ctx: typer.Context,
    chat_id: str = typer.Option("local", "--chat-id", help="Chat id"),
    session_id: str | None = typer.Option(None, "--session-id", help="Optional session id"),
) -> None:
    """Start a REPL chat session."""
    from bub.channels.manager import ChannelManager

    framework = ctx.ensure_object(BubFramework)

    manager = ChannelManager(framework, enabled_channels=["cli"])
    channel = manager.get_channel("cli")
    if channel is None:
        typer.echo("CLI channel not found. Please check your hook implementations.")
        raise typer.Exit(1)
    channel.set_metadata(chat_id=chat_id, session_id=session_id)  # type: ignore[attr-defined]
    asyncio.run(manager.listen_and_run())


def _prompt_for_codex_redirect(authorize_url: str) -> str:
    typer.echo("Open this URL in your browser and complete the Codex sign-in flow:\n")
    typer.echo(authorize_url)
    typer.echo("\nPaste the full callback URL or the authorization code.")
    return str(typer.prompt("callback")).strip()


def _resolve_codex_home(codex_home: Path | None) -> Path:
    if codex_home is not None:
        return codex_home.expanduser()
    raw_home = os.getenv("BUB_CODEX_HOME") or os.getenv("CODEX_HOME") or "~/.codex"
    return Path(raw_home).expanduser()


def _resolve_github_config_home(config_home: Path | None) -> Path:
    if config_home is not None:
        return config_home.expanduser()
    root = os.getenv("BUB_GITHUB_CONFIG_HOME") or os.getenv("XDG_CONFIG_HOME")
    return Path(root).expanduser() if root else Path("~/.config").expanduser()


def _render_codex_login_result(tokens: OpenAICodexOAuthTokens, auth_path: Path) -> None:
    typer.echo("login: ok")
    typer.echo(f"account_id: {tokens.account_id or '-'}")
    typer.echo(f"auth_file: {auth_path}")
    typer.echo("usage: set BUB_MODEL=openai:gpt-5-codex and omit BUB_API_KEY")


def _render_github_login_result(tokens: GitHubCopilotOAuthTokens, auth_path: Path) -> None:
    typer.echo("login: ok")
    typer.echo(f"login_name: {tokens.login or '-'}")
    typer.echo(f"account_id: {tokens.account_id or '-'}")
    typer.echo(f"auth_file: {auth_path}")
    typer.echo("usage: set BUB_MODEL=github-copilot:<publisher>/<model> and omit BUB_API_KEY")


def _notify_github_device_code(verification_uri: str, user_code: str) -> None:
    typer.echo("Open this URL in your browser and complete the GitHub sign-in flow:\n")
    typer.echo(verification_uri)
    typer.echo(f"\nEnter code: {user_code}")


def _render_path_override_usage(env_name: str, path: Path | None) -> None:
    if path is None:
        return
    typer.echo(f"usage: set {env_name}={path}")


def _login_openai(
    *,
    codex_home: Path | None,
    open_browser: bool,
    manual: bool,
    timeout_seconds: float,
) -> tuple[OpenAICodexOAuthTokens, Path]:
    resolved_codex_home = _resolve_codex_home(codex_home)
    prompt_for_redirect = _prompt_for_codex_redirect if manual or not open_browser else None
    try:
        tokens = login_openai_codex_oauth(
            codex_home=resolved_codex_home,
            prompt_for_redirect=prompt_for_redirect,
            open_browser=open_browser and not manual,
            redirect_uri=DEFAULT_CODEX_REDIRECT_URI,
            timeout_seconds=timeout_seconds,
        )
    except CodexOAuthLoginError:
        raise
    except Exception as exc:
        raise CodexOAuthLoginError(str(exc)) from exc
    return tokens, resolved_codex_home / "auth.json"


def _login_github(
    *,
    config_home: Path | None,
    open_browser: bool,
    manual: bool,
    timeout_seconds: float,
) -> tuple[GitHubCopilotOAuthTokens, Path]:
    resolved_config_home = _resolve_github_config_home(config_home)
    try:
        tokens = login_github_copilot_oauth(
            config_home=resolved_config_home,
            open_browser=open_browser and not manual,
            device_code_notifier=_notify_github_device_code,
            timeout_seconds=timeout_seconds,
        )
    except GitHubCopilotOAuthLoginError:
        raise
    except Exception as exc:
        raise GitHubCopilotOAuthLoginError(str(exc)) from exc
    return tokens, resolved_config_home / "republic" / "github_copilot_auth.json"


def login(
    provider: str = typer.Argument(..., help="Authentication provider"),
    codex_home: Path | None = typer.Option(None, "--codex-home", help="Directory to store Codex OAuth credentials"),
    config_home: Path | None = typer.Option(None, "--config-home", help="Directory to store GitHub OAuth credentials"),
    open_browser: bool = typer.Option(True, "--browser/--no-browser", help="Open the OAuth URL in a browser"),
    manual: bool = typer.Option(
        False,
        "--manual",
        help="Complete the provider-specific manual flow instead of relying on the default browser/callback flow",
    ),
    timeout_seconds: float = typer.Option(300.0, "--timeout", help="OAuth wait timeout in seconds"),
) -> None:
    """Authenticate with a provider and persist the resulting credentials."""

    try:
        match provider:
            case "openai":
                tokens, auth_path = _login_openai(
                    codex_home=codex_home,
                    open_browser=open_browser,
                    manual=manual,
                    timeout_seconds=timeout_seconds,
                )
                _render_codex_login_result(tokens, auth_path)
                _render_path_override_usage(
                    "BUB_CODEX_HOME", codex_home.expanduser() if codex_home is not None else None
                )
            case "github" | "github-copilot":
                tokens, auth_path = _login_github(
                    config_home=config_home,
                    open_browser=open_browser,
                    manual=manual,
                    timeout_seconds=timeout_seconds,
                )
                _render_github_login_result(tokens, auth_path)
                _render_path_override_usage(
                    "BUB_GITHUB_CONFIG_HOME",
                    config_home.expanduser() if config_home is not None else None,
                )
            case _:
                typer.echo(f"Unsupported auth provider: {provider}", err=True)
                raise typer.Exit(1)
    except CodexOAuthLoginError as exc:
        typer.echo(f"Codex login failed: {exc}", err=True)
        raise typer.Exit(1) from exc
    except GitHubCopilotOAuthLoginError as exc:
        typer.echo(f"GitHub login failed: {exc}", err=True)
        raise typer.Exit(1) from exc
