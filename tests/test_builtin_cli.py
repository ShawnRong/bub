from __future__ import annotations

from pathlib import Path

from typer.testing import CliRunner

import bub.builtin.cli as cli
from bub.framework import BubFramework


def _create_app() -> object:
    framework = BubFramework()
    framework.load_hooks()
    return framework.create_cli_app()


def test_login_openai_runs_oauth_flow_and_prints_usage_hint(
    tmp_path: Path,
    monkeypatch,
) -> None:
    captured: dict[str, object] = {}

    def fake_login_openai_codex_oauth(**kwargs: object) -> cli.OpenAICodexOAuthTokens:
        captured.update(kwargs)
        prompt_for_redirect = kwargs["prompt_for_redirect"]
        assert callable(prompt_for_redirect)
        callback = prompt_for_redirect("https://auth.openai.com/authorize")
        assert callback == "http://localhost:1455/auth/callback?code=test"
        return cli.OpenAICodexOAuthTokens(
            access_token="access",  # noqa: S106
            refresh_token="refresh",  # noqa: S106
            expires_at=123,
            account_id="acct_123",
        )

    monkeypatch.setattr(cli, "login_openai_codex_oauth", fake_login_openai_codex_oauth)
    monkeypatch.setattr(cli.typer, "prompt", lambda message: "http://localhost:1455/auth/callback?code=test")

    result = CliRunner().invoke(
        _create_app(),
        ["login", "openai", "--manual", "--codex-home", str(tmp_path)],
    )

    assert result.exit_code == 0
    assert captured["codex_home"] == tmp_path
    assert captured["open_browser"] is False
    assert captured["redirect_uri"] == cli.DEFAULT_CODEX_REDIRECT_URI
    assert captured["timeout_seconds"] == 300.0
    assert "login: ok" in result.stdout
    assert "account_id: acct_123" in result.stdout
    assert f"auth_file: {tmp_path / 'auth.json'}" in result.stdout
    assert "BUB_MODEL=openai:gpt-5-codex" in result.stdout
    assert f"BUB_CODEX_HOME={tmp_path}" in result.stdout


def test_login_openai_surfaces_oauth_errors(monkeypatch) -> None:
    def fake_login_openai_codex_oauth(**kwargs: object) -> cli.OpenAICodexOAuthTokens:
        raise cli.CodexOAuthLoginError("bad redirect")

    monkeypatch.setattr(cli, "login_openai_codex_oauth", fake_login_openai_codex_oauth)

    result = CliRunner().invoke(_create_app(), ["login", "openai", "--manual"])

    assert result.exit_code == 1
    assert "Codex login failed: bad redirect" in result.stderr


def test_login_github_runs_oauth_flow_and_prints_usage_hint(
    tmp_path: Path,
    monkeypatch,
) -> None:
    captured: dict[str, object] = {}

    def fake_login_github_copilot_oauth(**kwargs: object) -> cli.GitHubCopilotOAuthTokens:
        captured.update(kwargs)
        device_code_notifier = kwargs["device_code_notifier"]
        assert callable(device_code_notifier)
        device_code_notifier("https://github.com/login/device", "ABCD-EFGH")
        return cli.GitHubCopilotOAuthTokens(
            github_token="github-token",  # noqa: S106
            account_id="12345",
            login="octocat",
        )

    monkeypatch.setattr(cli, "login_github_copilot_oauth", fake_login_github_copilot_oauth)

    result = CliRunner().invoke(
        _create_app(),
        ["login", "github", "--no-browser", "--config-home", str(tmp_path)],
    )

    assert result.exit_code == 0
    assert captured["config_home"] == tmp_path
    assert captured["open_browser"] is False
    assert captured["timeout_seconds"] == 300.0
    assert "https://github.com/login/device" in result.stdout
    assert "Enter code: ABCD-EFGH" in result.stdout
    assert "login: ok" in result.stdout
    assert "login_name: octocat" in result.stdout
    assert "account_id: 12345" in result.stdout
    assert f"auth_file: {tmp_path / 'republic' / 'github_copilot_auth.json'}" in result.stdout
    assert "BUB_MODEL=github-copilot:<publisher>/<model>" in result.stdout
    assert f"BUB_GITHUB_CONFIG_HOME={tmp_path}" in result.stdout


def test_login_github_manual_uses_terminal_flow(
    tmp_path: Path,
    monkeypatch,
) -> None:
    captured: dict[str, object] = {}

    def fake_login_github_copilot_oauth(**kwargs: object) -> cli.GitHubCopilotOAuthTokens:
        captured.update(kwargs)
        return cli.GitHubCopilotOAuthTokens(github_token="github-token")  # noqa: S106

    monkeypatch.setattr(cli, "login_github_copilot_oauth", fake_login_github_copilot_oauth)

    result = CliRunner().invoke(
        _create_app(),
        ["login", "github", "--manual", "--config-home", str(tmp_path)],
    )

    assert result.exit_code == 0
    assert captured["config_home"] == tmp_path
    assert captured["open_browser"] is False


def test_login_github_surfaces_oauth_errors(monkeypatch) -> None:
    def fake_login_github_copilot_oauth(**kwargs: object) -> cli.GitHubCopilotOAuthTokens:
        raise cli.GitHubCopilotOAuthLoginError("access denied")

    monkeypatch.setattr(cli, "login_github_copilot_oauth", fake_login_github_copilot_oauth)

    result = CliRunner().invoke(_create_app(), ["login", "github"])

    assert result.exit_code == 1
    assert "GitHub login failed: access denied" in result.stderr


def test_login_github_wraps_unexpected_errors(monkeypatch) -> None:
    def fake_login_github_copilot_oauth(**kwargs: object) -> cli.GitHubCopilotOAuthTokens:
        raise ValueError("bad proxy config")

    monkeypatch.setattr(cli, "login_github_copilot_oauth", fake_login_github_copilot_oauth)

    result = CliRunner().invoke(_create_app(), ["login", "github"])

    assert result.exit_code == 1
    assert "GitHub login failed: bad proxy config" in result.stderr


def test_login_github_copilot_alias_uses_same_provider(
    tmp_path: Path,
    monkeypatch,
) -> None:
    captured: dict[str, object] = {}

    def fake_login_github_copilot_oauth(**kwargs: object) -> cli.GitHubCopilotOAuthTokens:
        captured.update(kwargs)
        return cli.GitHubCopilotOAuthTokens(github_token="github-token")  # noqa: S106

    monkeypatch.setattr(cli, "login_github_copilot_oauth", fake_login_github_copilot_oauth)

    result = CliRunner().invoke(
        _create_app(),
        ["login", "github-copilot", "--config-home", str(tmp_path)],
    )

    assert result.exit_code == 0
    assert captured["config_home"] == tmp_path


def test_login_github_uses_bub_config_home_env(
    tmp_path: Path,
    monkeypatch,
) -> None:
    captured: dict[str, object] = {}

    def fake_login_github_copilot_oauth(**kwargs: object) -> cli.GitHubCopilotOAuthTokens:
        captured.update(kwargs)
        return cli.GitHubCopilotOAuthTokens(github_token="github-token")  # noqa: S106

    monkeypatch.setenv("BUB_GITHUB_CONFIG_HOME", str(tmp_path))
    monkeypatch.setattr(cli, "login_github_copilot_oauth", fake_login_github_copilot_oauth)

    result = CliRunner().invoke(_create_app(), ["login", "github"])

    assert result.exit_code == 0
    assert captured["config_home"] == tmp_path


def test_login_rejects_unsupported_provider() -> None:
    result = CliRunner().invoke(_create_app(), ["login", "anthropic"])

    assert result.exit_code == 1
    assert "Unsupported auth provider: anthropic" in result.stderr
