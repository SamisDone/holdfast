import os
import subprocess
import sys

import pytest


def load_settings(**env):
    return subprocess.run(
        [sys.executable, "-c", "import config.settings"],
        env=os.environ | env,
        capture_output=True,
        text=True,
    )


@pytest.mark.parametrize("secret_key", ["change-me", ""])
def test_production_refuses_an_unset_secret_key(secret_key):
    result = load_settings(DEBUG="0", SECRET_KEY=secret_key)

    assert result.returncode != 0
    assert "Set SECRET_KEY" in result.stderr


def test_production_starts_with_a_real_secret_key():
    assert load_settings(DEBUG="0", SECRET_KEY="a-real-secret").returncode == 0


def test_development_accepts_the_example_secret_key():
    assert load_settings(DEBUG="1", SECRET_KEY="change-me").returncode == 0
