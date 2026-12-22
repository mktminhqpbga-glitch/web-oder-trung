import unittest
from unittest.mock import patch

from parser import ProductUnavailableError, parse_product


class PreviewTests(unittest.TestCase):
    url = "https://detail.1688.com/offer/77777777.html"

    def assert_no_listing(self, result):
        self.assertTrue(result["blocked_or_unfetchable"])
        self.assertEqual(result["platform"], "1688")
        for field in ("price_cny", "title_cn", "title_vi", "images", "skus"):
            self.assertNotIn(field, result)

    def test_unconfigured_1688_has_no_invented_listing(self):
        with patch("parser.fetch_product_details", return_value=None):
            result = parse_product(self.url)
        self.assertEqual(result["fallback_reason"], "crawler_not_configured")
        self.assert_no_listing(result)

    def test_blocked_1688_has_no_invented_listing(self):
        with patch("parser.fetch_product_details", side_effect=ProductUnavailableError):
            result = parse_product(self.url)
        self.assertEqual(result["fallback_reason"], "source_unavailable")
        self.assert_no_listing(result)


if __name__ == "__main__":
    unittest.main()
