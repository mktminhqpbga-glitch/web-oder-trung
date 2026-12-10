from urllib.parse import urlsplit


PLATFORMS = {
    "1688.com": "1688",
    "taobao.com": "taobao",
    "tmall.com": "tmall",
}


def parse_product(url: str) -> dict:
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

    # Gắn logic lấy dữ liệu qua Playwright hoặc API theo từng nền tảng tại đây.
    # Bộ phân tích mẫu chỉ đọc URL và không gửi yêu cầu đến trang sản phẩm.
    return {
        "platform": platform,
        "source_url": url,
        "title_cn": "帆布购物袋",
        "title_vi": "Túi vải canvas",
        "price_cny": 29.90,
        "images": [],
        "skus": [{"name": "Màu kem"}, {"name": "Màu đen"}],
    }
