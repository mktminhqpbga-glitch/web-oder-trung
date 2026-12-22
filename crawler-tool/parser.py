import re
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
SAMPLE_IMAGE = "https://img.alicdn.com/tfs/TB1UDHOcwoQMeJjy0FpXXcTxpXa-286-118.png"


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


def fetch_product_details(url: str, platform: str) -> dict | None:
    # Gắn Playwright hoặc API tại đây. Adapter trả thông tin sản phẩm khi thành công
    # và phát sinh ProductUnavailableError khi bị chặn hoặc nguồn không phản hồi.
    return None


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

    try:
        details = fetch_product_details(url, platform) if platform != "unknown" else None
    except (ProductUnavailableError, ConnectionError, TimeoutError):
        details = None
        fallback_reason = "source_unavailable"
    else:
        fallback_reason = "crawler_not_configured" if details is None else None

    if details is None and platform == "1688":
        return {"source_url": url, "platform": platform, "category": category,
                "fallback_used": True, "fallback_reason": fallback_reason,
                "blocked_or_unfetchable": True}

    if details is None:
        details = {
            "title_cn": "帆布购物袋",
            "title_vi": "Túi vải canvas",
            "price_cny": 29.90,
            "images": [SAMPLE_IMAGE],
            "skus": [{"name": "Màu kem"}, {"name": "Màu đen"}],
        }

    return {
        **details,
        "platform": platform,
        "category": category,
        "source_url": url,
        "images": extract_alicdn_images(details["images"]),
        "fallback_used": fallback_reason is not None,
        "blocked_or_unfetchable": fallback_reason == "source_unavailable",
        "fallback_reason": fallback_reason,
    }
