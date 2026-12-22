import json
import math
import os
import re
from urllib.request import Request, build_opener, HTTPRedirectHandler
from http.client import HTTPException
from html import unescape
from urllib.parse import unquote, urlsplit, urlunsplit


PLATFORMS = {
    "1688.com": "1688",
    "taobao.com": "taobao",
    "tmall.com": "tmall",
}

CATEGORIES = (
    "fashion",
    "home_living",
    "accessories",
    "electronics",
    "mother_baby",
    "general",
)

CDN_HOST = re.compile(r"(?:[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?\.)*alicdn\.com")
IMAGE_PATH = re.compile(
    r"\.(?:avif|bmp|gif|ico|jpe?g|png|svg|tiff?|webp)(?:_[a-z0-9.!_-]+)?$",
    re.IGNORECASE,
)
EMBEDDED_URL = re.compile(r"""(?<![\w:/])(?:https?://|//)[^\s"'<>\\]+""", re.IGNORECASE)


class ProductUnavailableError(Exception):
    """The product source rejected the request or could not be reached."""


def extract_alicdn_images(raw_urls_or_html: str | list[str]) -> list[str]:
    """Extract image links in their original order and normalize them to HTTPS."""
    if isinstance(raw_urls_or_html, str):
        candidates = EMBEDDED_URL.findall(unescape(raw_urls_or_html))
    else:
        candidates = (unescape(url) for url in raw_urls_or_html if isinstance(url, str))

    images = {}
    for candidate in candidates:
        url = candidate.strip().rstrip(",")
        if url.startswith("//"):
            url = f"https:{url}"
        if re.search(r"""[\s\x00-\x1f\x7f<>"'\\]""", url):
            continue
        try:
            parts = urlsplit(url)
            host = (parts.hostname or "").rstrip(".")
            port = parts.port
        except ValueError:
            continue

        if (
            parts.scheme not in {"http", "https"}
            or not CDN_HOST.fullmatch(host)
            or parts.username is not None
            or port not in {None, {"http": 80, "https": 443}[parts.scheme]}
            or not IMAGE_PATH.search(unquote(parts.path))
        ):
            continue

        normalized = urlunsplit(("https", host, parts.path, parts.query, ""))
        images[normalized] = None
    return list(images)


class NoRedirect(HTTPRedirectHandler):
    def redirect_request(self, *args):
        return None


def fetch_product_details(url: str, platform: str) -> dict | None:
    endpoint = os.getenv("PRODUCT_API_URL", "").strip()
    if not endpoint:
        if os.getenv("PRODUCT_DEMO") == "true":
            return None
        raise ProductUnavailableError("Chưa cấu hình nguồn sản phẩm.")

    try:
        if urlsplit(endpoint).scheme != "https":
            raise ValueError
        headers = {"Content-Type": "application/json"}
        if key := os.getenv("PRODUCT_API_KEY"):
            headers["Authorization"] = f"Bearer {key}"
        payload = json.dumps({"url": url, "platform": platform}).encode()
        request = Request(endpoint, data=payload, headers=headers)
        with build_opener(NoRedirect).open(request, timeout=3) as response:
            raw = response.read(1_000_001)
        if len(raw) > 1_000_000:
            raise ValueError
        data = json.loads(raw)
        price = data["price_cny"]
        if (type(price) not in (int, float) or not math.isfinite(price) or price <= 0
                or any(not isinstance(data[k], str) or not data[k].strip()
                       for k in ("title_cn", "title_vi"))
                or not isinstance(data["images"], list)
                or not isinstance(data["skus"], list)
                or any(not isinstance(s, dict) or not isinstance(s.get("name"), str)
                       or not s["name"].strip() for s in data["skus"])):
            raise ValueError
        return {key: data[key] for key in ("title_cn", "title_vi", "price_cny",
                                          "images", "skus", "description_cn", "description_vi") if key in data}
    except (OSError, HTTPException, ValueError, KeyError, TypeError, OverflowError) as error:
        raise ProductUnavailableError("Nguồn sản phẩm không khả dụng hoặc sai định dạng.") from error


def parse_product(url: str, category: str | None = None) -> dict:
    try:
        parts = urlsplit(url)
        hostname = (parts.hostname or "").rstrip(".")
        port = parts.port
    except ValueError as error:
        raise ValueError("URL sản phẩm không hợp lệ.") from error

    if (
        parts.scheme not in {"http", "https"}
        or not hostname
        or parts.username is not None
        or port == 0
        or any(character.isspace() for character in url)
    ):
        raise ValueError("URL sản phẩm phải là URL HTTP hoặc HTTPS hợp lệ.")

    platform = next(
        (
            platform
            for domain, platform in PLATFORMS.items()
            if hostname == domain or hostname.endswith(f".{domain}")
        ),
        "unknown",
    )

    if category is None:
        category = "general"
    if category not in CATEGORIES:
        raise ValueError("Ngành hàng không hợp lệ.")

    if platform == "unknown" or port is not None or chr(92) in url:
        raise ValueError("Chỉ hỗ trợ link 1688, Taobao và Tmall trên cổng mặc định.")
    details = fetch_product_details(url, platform)
    fallback_reason = "demo" if details is None else None
    if details is None:
        title_cn, title_vi, price = {
            "1688": ("帆布购物袋", "Túi vải canvas", 29.90),
            "taobao": ("陶瓷杯", "Cốc gốm", 38),
            "tmall": ("无线耳机", "Tai nghe không dây", 129),
        }[platform]
        details = {
            "title_cn": title_cn,
            "title_vi": f"[TEST] {title_vi}",
            "price_cny": price,
            "description_vi": "Sản phẩm thử nghiệm, chưa đối chiếu nguồn.",
            "images": [],
            "skus": [{"name": "Màu kem"}, {"name": "Màu đen"}],
        }

    return {
        **details,
        "platform": platform,
        "category": category,
        "source_url": url,
        "images": extract_alicdn_images(details["images"]),
        "fallback_used": fallback_reason is not None,
        "blocked_or_unfetchable": False,
        "fallback_reason": fallback_reason,
    }
