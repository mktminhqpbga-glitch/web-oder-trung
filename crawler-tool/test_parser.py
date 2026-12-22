import io
import json
import os
from unittest import TestCase
from unittest.mock import patch

from parser import parse_product, ProductUnavailableError

URL = 'https://detail.1688.com/offer/1230099.html'


class ParserTest(TestCase):
    @patch.dict(os.environ, {}, clear=True)
    def test_no_fake_item_when_unconfigured(self):
        with self.assertRaises(ProductUnavailableError):
            parse_product(URL)
        for url in ['https://1688.com.invalid/a', 'https://example.com', 'https://user@1688.com/a']:
            with self.assertRaises(ValueError):
                parse_product(url)

    @patch.dict(os.environ, {'PRODUCT_DEMO': 'true', 'PRODUCT_API_URL': ''})
    def test_explicit_demo(self):
        for domain in ['1688', 'taobao', 'tmall']:
            item = parse_product(f'https://{domain}.com/item')
            self.assertEqual(item['platform'], domain)
            self.assertEqual(item['fallback_reason'], 'demo')
            self.assertIn('[TEST]', item['title_vi'])

    @patch.dict(os.environ, {'PRODUCT_DEMO': 'true', 'PRODUCT_API_URL': 'https://provider.invalid/item'})
    @patch('parser.build_opener')
    def test_provider_contract_no_fallback_on_failure(self, opener):
        request = opener.return_value.open
        data = dict(price_cny=29.9, title_cn='测试', title_vi='TEST', description_vi='Mô tả TEST',
                    skus=[dict(name='TEST')], images=['//img.alicdn.com/a.jpg', 'https://invalid.test/b.jpg'])
        request.return_value = io.BytesIO(json.dumps(data).encode())
        result = parse_product(URL)
        self.assertFalse(result['fallback_used'])
        self.assertEqual(result['description_vi'], data['description_vi'])
        self.assertEqual(result['images'], ['https://img.alicdn.com/a.jpg'])
        self.assertEqual(json.loads(request.call_args.args[0].data), dict(url=URL, platform='1688'))
        for price in [None, 0, -1, True, float('nan')]:
            request.return_value = io.BytesIO(json.dumps(dict(data, price_cny=price)).encode())
            with self.assertRaises(ProductUnavailableError):
                parse_product(URL)
        request.side_effect = TimeoutError
        with self.assertRaises(ProductUnavailableError):
            parse_product(URL)
