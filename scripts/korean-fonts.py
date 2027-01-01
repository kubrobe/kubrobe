"""Cut the Korean fonts down to the characters the Korean pages use. Build the site first, then:

  pip install fonttools brotli
  python3 scripts/korean-fonts.py PretendardVariable.woff2 GowunBatang-Regular.ttf

Both fonts are under the SIL Open Font License: github.com/orioncactus/pretendard, github.com/yangheeryu/Gowun-Batang
"""
import glob, re, sys
from fontTools import subset

hangul = lambda s: ''.join(sorted({c for c in s if 0xAC00 <= ord(c) <= 0xD7A3 or 0x3130 <= ord(c) <= 0x318F}))
read = lambda f: open(f, encoding='utf8').read()
pages = ''.join(map(read, glob.glob('dist/ko/**/*.html', recursive=True)))
serif = ''.join(re.findall(r'<em[^>]*kb-em[^>]*>(.*?)</em>', pages, re.S)) + ''.join(re.findall(r'\*([^*"]+)\*', read('src/i18n/ko.json')))


def cut(source, text, out):
    options = subset.Options(flavor='woff2', layout_features=['kern', 'liga', 'calt'], name_IDs=[0, 1, 2, 13, 14])
    font = subset.load_font(source, options)
    s = subset.Subsetter(options)
    s.populate(text=hangul(text))
    s.subset(font)
    subset.save_font(font, 'src/assets/fonts/' + out, options)
    print(out, len(hangul(text)), 'characters')


cut(sys.argv[1], pages + read('src/i18n/ko.json') + read('src/i18n/lines.ts'), 'pretendard-kubro.woff2')
cut(sys.argv[2], serif, 'gowun-batang-kubro.woff2')
