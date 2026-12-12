"""사이트 시험 모듈 모두 한 Playwright 세션과 브라우저·서버를 공유한다."""

from pathlib import Path

import pytest
from playwright.sync_api import sync_playwright

import playwright_smoke
from playwright_smoke import launch_browser, static_server


@pytest.fixture(scope="session")
def playwright_driver():
    # 한 프로세스에서 Playwright는 한 번만 연다 — Chromium·Firefox 세션 브라우저가 함께 쓴다
    with sync_playwright() as playwright:
        yield playwright


@pytest.fixture(scope="session")
def browser(playwright_driver):
    instance = launch_browser(
        playwright_driver,
        headless=True,
        args=["--allow-file-access-from-files"],
    )
    playwright_smoke.throttle_browser(instance)
    yield instance
    instance.close()


def missing_engine(name: str) -> None:
    """엔진이 없으면 건너뛴다. FONT_KKU_REQUIRE_ENGINES=1(공개 층)이면 설치 안내와 함께 실패한다 — 건너뛴 엔진 검사가
    PASS 뒤에 숨지 않게."""
    hint = f"Playwright {name.capitalize()} is not installed (.venv/bin/python -m playwright install {name})"
    if playwright_smoke.require_engines():
        pytest.fail(hint + f"; {playwright_smoke.REQUIRE_ENGINES_ENV}=1 requires it", pytrace=False)
    pytest.skip(hint)


@pytest.fixture(scope="session")
def firefox(playwright_driver):
    """Playwright Firefox가 설치돼 있을 때만(`.venv/bin/python -m playwright install firefox`). 없으면 건너뛴다 —
    기본 스모크는 Chromium이고 Firefox는 엔진 해석이 갈릴 수 있는 검사만 더 돈다."""
    if not Path(playwright_driver.firefox.executable_path).exists():
        missing_engine("firefox")
    instance = playwright_driver.firefox.launch(headless=True)
    yield instance
    instance.close()


@pytest.fixture(scope="session")
def webkit(playwright_driver):
    """Playwright WebKit이 설치돼 있을 때만(`.venv/bin/python -m playwright install webkit`). 없으면 건너뛴다."""
    if not Path(playwright_driver.webkit.executable_path).exists():
        missing_engine("webkit")
    instance = playwright_driver.webkit.launch(headless=True)
    yield instance
    instance.close()


@pytest.fixture(scope="session")
def server_url():
    with static_server() as url:
        yield url


@pytest.fixture
def page(browser):
    current = browser.new_page()
    yield current
    current.close()


@pytest.fixture
def smoke_target(request):
    if request.param == "file":
        return playwright_smoke.DEMO_FILE.resolve().as_uri(), "file"
    return request.getfixturevalue("server_url"), "server"
