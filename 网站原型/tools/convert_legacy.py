"""一次性脚本：把旧版 js/data-tree.js + js/data-lessons-*.js 转成 data/src/xzss.json。
只做格式转换，不改任何文字。用法：python -I tools/convert_legacy.py <网站原型目录>"""
import json, re, sys, pathlib

root = pathlib.Path(sys.argv[1])


def js_to_json(src):
    out, i, n = [], 0, len(src)
    while i < n:
        c = src[i]
        if c == "'":
            j, buf = i + 1, []
            while src[j] != "'":
                if src[j] == '\\':
                    buf.append(src[j + 1]); j += 2; continue
                buf.append(src[j]); j += 1
            out.append(json.dumps(''.join(buf), ensure_ascii=False)); i = j + 1
        elif src.startswith('//', i):
            while i < n and src[i] != '\n':
                i += 1
        else:
            out.append(c); i += 1
    s = ''.join(out)
    s = re.sub(r'([{,]\s*)([A-Za-z_]\w*)\s*:', r'\1"\2":', s)
    s = re.sub(r',(\s*[}\]])', r'\1', s)
    return s


def obj_after(src, marker):
    k = src.index(marker) + len(marker)
    k = src.index('{', k)
    depth, j, q = 0, k, None
    while True:
        ch = src[j]
        if q:
            if ch == '\\': j += 1
            elif ch == q: q = None
        elif ch in "'\"": q = ch
        elif ch == '{': depth += 1
        elif ch == '}':
            depth -= 1
            if depth == 0: return src[k:j + 1]
        j += 1


tree_src = (root / 'tools/legacy/data-tree.js').read_text(encoding='utf-8')
course = json.loads(js_to_json(obj_after(tree_src, 'window.COURSE =')))

legacy = {}
for f in sorted((root / 'tools/legacy').glob('data-lessons-*.js')):
    src = f.read_text(encoding='utf-8')
    for m in re.finditer(r'LESSONS\.(p\d+)\s*=', src):
        legacy[m.group(1)] = json.loads(js_to_json(obj_after(src, m.group(0))))

lessons = {}
for pid, L in legacy.items():
    c = dict(L['case'])
    lessons[pid] = {
        'caseId': L.get('caseId'),
        'point': L['point'],
        'reframe': L['reframe'],
        'caseA': {**c, 'link': L['link'], 'quiz': L['quiz'][0]},
        'retry': L['quiz'][1],
    }

out = {
    'id': course['id'], 'name': course['name'], 'group': '公法',
    'intro': '民告官的规则：哪些事能告、去哪告、谁告谁、怎么审、怎么判。',
    'source': course['source'], 'verified': course['verified'],
    'boards': course['boards'], 'lessons': lessons, 'checklist': [],
}
dst = root / 'data/src/xzss.json'
dst.parent.mkdir(parents=True, exist_ok=True)
dst.write_text(json.dumps(out, ensure_ascii=False, indent=1), encoding='utf-8')
print('boards', len(out['boards']), 'points', sum(len(b['points']) for b in out['boards']), 'lessons', len(lessons))


