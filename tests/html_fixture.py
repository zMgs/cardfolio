"""Prepare trusted local test fixtures only; never use as a production sanitizer."""
from html.parser import HTMLParser

class FixtureHTML(HTMLParser):
    def __init__(self):
        super().__init__(convert_charrefs=False)
        self.parts = []
        self.in_script = False

    def handle_starttag(self, tag, attrs):
        if tag == 'script':
            self.in_script = True
        elif not self.in_script and not self.omit(tag, attrs):
            self.parts.append(self.get_starttag_text())

    @staticmethod
    def omit(tag, attrs):
        return tag == 'link' or (tag == 'meta' and
            (dict(attrs).get('http-equiv') or '').lower() == 'content-security-policy')

    def handle_startendtag(self, tag, attrs):
        if not self.in_script and tag != 'script' and not self.omit(tag, attrs):
            self.parts.append(self.get_starttag_text())

    def handle_endtag(self, tag):
        if tag == 'script':
            self.in_script = False
        elif not self.in_script and tag not in ('link', 'meta'):
            self.parts.append(f'</{tag}>')

    def handle_data(self, data):
        if not self.in_script:
            self.parts.append(data)

    def handle_entityref(self, name):
        self.handle_data(f'&{name};')

    def handle_charref(self, name):
        self.handle_data(f'&#{name};')

    def handle_comment(self, data):
        self.handle_data(f'<!--{data}-->')

    def handle_decl(self, decl):
        self.handle_data(f'<!{decl}>')

    def handle_pi(self, data):
        self.handle_data(f'<?{data}>')


def fixture_html(source):
    parser = FixtureHTML()
    parser.feed(source)
    parser.close()
    return ''.join(parser.parts)
