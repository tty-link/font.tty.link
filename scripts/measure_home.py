"""Measure the product example locally. Timing samples are observations, never a release threshold."""

import argparse
import json
from pathlib import Path
from statistics import median
from urllib.parse import urlsplit, unquote

from playwright.sync_api import sync_playwright


DIST = Path(__file__).resolve().parents[1] / "dist"
# Input is dispatched in a frame. The next callback is an opportunity to paint, not a display timestamp.
RUN = """async ({target, pairs}) => {
    const field = document.querySelector(".pk-edit input");
    const sample = document.querySelector(".pk-heart");
    const words = ["봄날의 꿈", "여름의 빛"];
    const raf = () => new Promise(resolve => requestAnimationFrame(resolve));
    const result = {handler: [], frame: []};
    document.querySelector('[data-role="move"]').click();
    const suppress = document.createElement("style");
    if (target === "plain") {
        suppress.textContent = ".pk-heart [part~=jongseong] { animation:none !important; color:inherit !important }";
    }
    document.head.append(suppress);
    await raf();
    for (let i = 0; i < 2 * (pairs + 2); i++) {
        const time = await raf();
        const begin = performance.now();
        field.value = words[i % 2];
        field.dispatchEvent(new Event("input", {bubbles:true}));
        const elapsed = performance.now() - begin;
        const next = await raf();
        if (sample.querySelector(".font-kku").dataset.source !== field.value) throw Error("wrong sample");
        if (i >= 4) {
            result.handler.push(elapsed);
            result.frame.push(next - time);
        }
    }
    result.nodes = sample.querySelectorAll("*").length;
    result.animations = sample.getAnimations({subtree:true}).length;
    suppress.remove();
    if ((target === "plain") !== (result.animations === 0)) throw Error("unexpected motion");
    return result;
}"""


def summarize(values):
    return {"median_ms": round(median(values), 2), "p95_ms": round(sorted(values)[(len(values) * 95 - 1) // 100], 2)}


def measure(browser, pairs):
    page = browser.new_page(viewport={"width": 1360, "height": 860}, reduced_motion="no-preference")
    loaded = set()

    page.goto((DIST / "index.html").as_uri() + "#world=universe")
    page.wait_for_selector(".wh-window .font-kku")
    # Firefox may omit file:// requests from the protocol. Count the same direct resources on all engines.
    for ref in page.evaluate("""() => [location.href, ...Array.from(
        document.querySelectorAll('script[src],link[rel="stylesheet"]'), n => n.src || n.href)]"""):
        u = urlsplit(ref)
        if u.scheme == "file":
            loaded.add(Path(unquote(u.path)))
    first = {path for path in loaded if path.is_file() and path.is_relative_to(DIST)}
    stats = {
        "version": browser.version,
        "document_and_direct_scripts_styles": len(first),
        "uncompressed_bytes_on_disk": sum(path.stat().st_size for path in first),
    }
    page.locator(".pk-rule-stage").scroll_into_view_if_needed()
    page.wait_for_selector(".pk-rule-stage.pk-active .font-kku")
    for target in ("plain", "motion"):
        data = page.evaluate(RUN, {"target": target, "pairs": pairs})
        stats[target] = {
            "updates": len(data["handler"]),
            "input_callback": summarize(data["handler"]),
            "frame_interval": summarize(data["frame"]),
            "dom_elements_in_sample": data["nodes"],
            "animations": data["animations"],
        }
    page.close()
    return stats


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--pairs", type=int, default=24, help="measured repetitions of the same two titles per mode")
    parser.add_argument("--engines", nargs="+", default=["chromium", "firefox", "webkit"],
                        choices=["chromium", "firefox", "webkit"])
    args = parser.parse_args()
    if args.pairs < 1:
        parser.error("At least one pair of updates is required.")
    with sync_playwright() as manager:
        for engine in args.engines:
            instance = getattr(manager, engine).launch()
            print(json.dumps({engine: measure(instance, args.pairs)}), flush=True)
            instance.close()
