"""Check every configured SereneAI feed through the Vite development proxy."""

import concurrent.futures
import json
from pathlib import Path
import sys
import urllib.parse
import urllib.request
import xml.etree.ElementTree as ET

CATALOG = Path(__file__).resolve().parents[1] / 'src/assets/sources_ai.json'
ATOM = '{http://www.w3.org/2005/Atom}'


def check_source(source):
    query = urllib.parse.urlencode({'url': source['url']})
    with urllib.request.urlopen(f'http://127.0.0.1:3000/api/feed?{query}', timeout=25) as response:
        document = ET.fromstring(response.read())

    entries = document.findall(f'{ATOM}entry') + document.findall('./channel/item')
    if not entries:
        raise ValueError('No entries in the feed')
    return len(entries)


def main():
    sources = json.loads(CATALOG.read_text(encoding='utf-8'))['sources']
    if len(sources) < 60 or len({source['url'] for source in sources}) != len(sources):
        print('Expected at least 60 distinct SereneAI feed URLs.', file=sys.stderr)
        return 1

    failures = []
    entries = 0
    with concurrent.futures.ThreadPoolExecutor(max_workers=6) as pool:
        checks = {pool.submit(check_source, source): source['name'] for source in sources}
        for result in concurrent.futures.as_completed(checks):
            try:
                entries += result.result()
            except (OSError, ET.ParseError, ValueError) as error:
                failures.append(f'{checks[result]}: {error}')

    for failure in sorted(failures):
        print(failure, file=sys.stderr)
    print(f'{len(sources) - len(failures)}/{len(sources)} feeds returned entries ({entries} entries).')
    return int(bool(failures))


if __name__ == '__main__':
    raise SystemExit(main())
