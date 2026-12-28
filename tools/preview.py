"""Локальный предпросмотр сайта с разрешённым списком файлов."""
import argparse
import json
import re
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from urllib.parse import unquote, urlsplit
import io
import route_preview

ROOT = Path(__file__).resolve().parents[1]
SECTION_PATHS = re.findall(r'data-section-path="(/[a-z-]+)"', (ROOT / "index.html").read_text())
PAGES = dict.fromkeys(["/", "/find", *SECTION_PATHS], "index.html")
FILES = {
    *PAGES.values(),
    "favicon.svg", "data/editorial/actor-forms.json", "data/editorial/stories.json", "data/editorial/extremes.json",
    "research/oscars-output/graph.json", "research/oscars-output/challenges.json",
    "media/catalog/actors.json", "media/catalog/films.json", "media/catalog/names.json",
}
for folder, suffixes in (
    ("css", {".css"}),
    ("js", {".js"}),
    ("media/catalog/fonts", {".woff2", ".txt"}),
    ("media/catalog/editorial", {".webp", ".png"}),
    ("media/catalog/editorial/color", {".jpg", ".jpeg", ".png", ".webp"}),
):
    if (ROOT / folder).is_dir():
        FILES.update(
            path.relative_to(ROOT).as_posix()
            for path in (ROOT / folder).iterdir()
            if path.suffix in suffixes and path.is_file()
        )


MEDIA_ALLOWED = {item.get("local") for catalog in ("actors", "films") for item in json.loads((ROOT / "media/catalog" / f"{catalog}.json").read_text()).values()}


class PreviewServer(ThreadingHTTPServer):
    request_queue_size = 64


class PreviewHandler(SimpleHTTPRequestHandler):
    def __init__(self, *args, **kwargs):
        super().__init__(*args, directory=ROOT, **kwargs)

    def send_head(self):
        path = unquote(urlsplit(self.path).path)
        if path.startswith(('/route/','/preview/')):
            prefix='preview' if path.startswith('/preview/') else 'route'
            route=route_preview.parse(path,prefix)
            if route is None:
                self.send_error(404); return None
            try:
                payload=route_preview.image(*route) if prefix=='preview' else route_preview.page(path,route)
            except ImportError:
                self.send_error(503,'Install Pillow to enable image previews');return None
            self.send_response(200)
            self.send_header('Content-Type','image/png' if prefix=='preview' else 'text/html; charset=utf-8')
            self.send_header('Content-Length',str(len(payload)))
            self.send_header('Cache-Control','public, max-age=3600' if prefix=='preview' else 'no-cache')
            self.end_headers();return io.BytesIO(payload)
        name = PAGES.get(path.rstrip("/") or "/", path.lstrip("/"))
        if name.startswith(("media/catalog/people/", "media/movies/")):
            allowed = Path(name).suffix.lower() in {".jpg", ".jpeg", ".png", ".webp"} and name in MEDIA_ALLOWED
        else:
            allowed = name in FILES
        target = ROOT / name
        if not allowed or not target.resolve().is_relative_to(ROOT) or not target.is_file():
            self.send_error(404)
            return None
        self.path = "/" + name
        return super().send_head()


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--port", type=int, default=8765)
    options = parser.parse_args()
    with PreviewServer(("127.0.0.1", options.port), PreviewHandler) as server:
        print(f"http://127.0.0.1:{server.server_port}/", flush=True)
        try:
            server.serve_forever()
        except KeyboardInterrupt:
            pass


if __name__ == "__main__":
    main()
