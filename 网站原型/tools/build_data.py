"""校验 data/src/*.json，通过的生成 data/courses/<id>.js 和 data/catalog.js。
用法：python -I tools/build_data.py <网站原型目录> [只校验的课程id ...]
退出码：有错误时为 1。警告不影响上线，错误会让该课程不上线。"""
import json, re, sys, pathlib

root = pathlib.Path(sys.argv[1])
only = set(sys.argv[2:])
SRC, OUT = root / 'data/src', root / 'data/courses'
GROUPS = ['理论法学', '公法', '民商法', '刑事法', '诉讼法', '经济社会法', '国际法', '职业伦理']
HINT_WORDS = ['单选', '多选', '选出两项', '选出三项', '有几项', '不定项', '选两个', '选三个']


def check(c, errs, warns):
    E = lambda m: errs.append(m)
    W = lambda m: warns.append(m)
    for k in ['id', 'name', 'group', 'intro', 'source', 'boards', 'lessons']:
        if k not in c: E(f'缺少字段 {k}')
    if errs: return
    if c['group'] not in GROUPS: E(f"group 必须是 {GROUPS} 之一，现在是 {c['group']}")
    if len(c['intro']) > 60: W(f"intro 超过 60 字（{len(c['intro'])}）")
    order, ids = [], set()
    for bi, b in enumerate(c['boards'], 1):
        if b.get('id') != f'b{bi}': E(f"第 {bi} 个板块 id 应为 b{bi}，现在是 {b.get('id')}")
        if not b.get('points'): E(f"板块 {b.get('name')} 没有知识点")
        for pj, p in enumerate(b.get('points', []), 1):
            want = f'p{bi}{pj:02d}'
            if p.get('id') != want: E(f"{b['name']} 第 {pj} 个知识点 id 应为 {want}，现在是 {p.get('id')}")
            for k in ['name', 'core', 'law']:
                if not p.get(k): E(f"{p.get('id')} 缺少 {k}")
            if len(p.get('core', '')) > 70: W(f"{p['id']} core 超过 70 字")
            if p.get('id') in ids: E(f"知识点 id 重复：{p['id']}")
            ids.add(p.get('id')); order.append(p.get('id'))
        if not any(p.get('id') in c['lessons'] for p in b.get('points', [])):
            E(f"板块 {b['name']} 没有任何精讲知识点（每个板块至少 1 个）")
    if not 3 <= len(c['boards']) <= 12: W(f"板块数 {len(c['boards'])}，建议 6–10 个")
    pos = {pid: i for i, pid in enumerate(order)}
    for pid, L in c['lessons'].items():
        tag = f'精讲 {pid}'
        if pid not in pos: E(f'{tag} 不在知识树里'); continue
        check_lesson(tag, pid, L, pos, E, W)
    for x in c.get('checklist', []):
        if not isinstance(x, str): E('checklist 每一项都必须是字符串')


def check_quiz(tag, q, E, W):
    if not q or not q.get('q'): E(f'{tag} 缺少题目'); return
    pts = q.get('points') or []
    if not 1 <= len(pts) <= 4: E(f'{tag} 评分要点应为 1–4 条，现在 {len(pts)} 条')
    for p in pts:
        if not p.get('text'): E(f'{tag} 有评分要点缺 text')
        kw = p.get('kw')
        if not kw or not all(isinstance(g, list) and g and all(isinstance(w, str) and w.strip() for w in g) for g in kw):
            E(f"{tag} 要点“{p.get('text', '')[:15]}”的 kw 格式不对：应为非空的同义词组列表")
        elif sum(len(g) for g in kw) < 2:
            W(f"{tag} 要点“{p['text'][:15]}”同义词太少，容易误判")


def check_case(tag, cs, E, W, need_link):
    if not cs: E(f'{tag} 缺少'); return
    t = cs.get('type')
    if t not in ('real', 'class', 'adapted'): E(f'{tag} type 必须是 real / class / adapted'); return
    for k in ['title', 'story', 'source'] + (['focus', 'result', 'link'] if need_link else []):
        if not cs.get(k): E(f'{tag} 缺少 {k}')
    if len(cs.get('story', '')) > 220: E(f"{tag} 案情超过 200 字（{len(cs['story'])}）")
    if t == 'real':
        if not cs.get('caseNo'): E(f'{tag} 是真实案例，必须写 caseNo')
        if not str(cs.get('url', '')).startswith('http'): E(f'{tag} 是真实案例，必须写来源 url')
    if t == 'adapted':
        if re.search(r'（\d{4}）[^（）]{1,12}号', cs.get('story', '')):
            E(f'{tag} 改编情景的案情里不能出现案号')
        if re.search(r'[一-龥]{2,6}(市|县|区|省)[一-龥]{0,8}人民法院', cs.get('story', '') + cs.get('result', '')):
            W(f'{tag} 改编情景里出现了具体法院名，请确认是否需要删掉')


def check_lesson(tag, pid, L, pos, E, W):
    pt = L.get('point') or {}
    if not pt.get('core') or not pt.get('law'): E(f'{tag} point 缺少 core 或 law')
    if not 1 <= len(pt.get('items') or []) <= 6: E(f'{tag} point.items 应为 1–6 条')
    if not L.get('reframe'): E(f'{tag} 缺少 reframe')
    d = L.get('daily')
    if not d or not d.get('title') or not d.get('text'): E(f'{tag} 缺少生活例子 daily')
    elif len(d['text']) > 160: W(f"{tag} 生活例子超过 120 字（{len(d['text'])}）")
    lk = L.get('lawKeys')
    if not lk: E(f'{tag} 缺少法条重点 lawKeys')
    for k in lk or []:
        if not k.get('law') or not k.get('text'): E(f'{tag} lawKeys 每条都要有 law 和 text')
        for m in k.get('marks') or []:
            if m not in k.get('text', ''): E(f"{tag} lawKeys 高亮词“{m}”不在条文原文里")
    v = L.get('video')
    if not v or not v.get('keyword'): E(f'{tag} 缺少 video.keyword')
    elif v.get('url') and not str(v['url']).startswith('http'): E(f'{tag} video.url 格式不对')
    check_case(f'{tag} 案例一', L.get('caseA'), E, W, True)
    check_quiz(f'{tag} 案例一简答题', (L.get('caseA') or {}).get('quiz'), E, W)
    check_quiz(f'{tag} 换个问法', L.get('retry'), E, W)
    cb = L.get('caseB')
    check_case(f'{tag} 案例二', cb, E, W, False)
    if not cb: return
    inv = cb.get('involves') or []
    if pid not in inv: E(f'{tag} 案例二 involves 必须包含本知识点 {pid}')
    bad = [x for x in inv if x not in pos]
    if bad: E(f'{tag} 案例二 involves 里有不存在的知识点：{bad}')
    if pos[pid] > 3 and not any(pos.get(x, 1e9) < pos[pid] for x in inv if x != pid):
        E(f'{tag} 案例二必须串联至少一个排在前面的知识点')
    ch = cb.get('choice') or {}
    q = ch.get('q', '')
    if not q: E(f'{tag} 案例二缺少选择题题干')
    for w in HINT_WORDS:
        if w in q: E(f'{tag} 选择题题干不能提示“{w}”')
    opts = ch.get('options') or []
    if not 4 <= len(opts) <= 5: E(f'{tag} 选择题应有 4–5 个选项，现在 {len(opts)} 个')
    if not any(o.get('correct') for o in opts): E(f'{tag} 选择题没有正确选项')
    if opts and all(o.get('correct') for o in opts): W(f'{tag} 选择题所有选项都正确')
    keys = [o.get('key') for o in opts]
    if keys != [chr(65 + i) for i in range(len(opts))]: E(f'{tag} 选项 key 应依次为 A、B、C……')
    for o in opts:
        vs = o.get('variants') or []
        if len(vs) != 3 or not all(isinstance(s, str) and s.strip() for s in vs):
            E(f"{tag} 选项 {o.get('key')} 必须有 3 种说法"); continue
        if len(set(vs)) < 3: E(f"{tag} 选项 {o.get('key')} 的 3 种说法有重复")
    if not ch.get('explain'): E(f'{tag} 选择题缺少解析 explain')


def stats(c):
    pts = [p for b in c['boards'] for p in b['points']]
    ls = c['lessons'].values()
    return {
        'boards': len(c['boards']), 'points': len(pts), 'lessons': len(c['lessons']),
        'real': sum(1 for L in ls for k in ('caseA', 'caseB') if (L.get(k) or {}).get('type') == 'real'),
    }


def extra(cid):
    return {'lawText': (OUT.parent / 'laws' / f'{cid}.js').exists()}


def main():
    files = sorted(SRC.glob('*.json'))
    OUT.mkdir(parents=True, exist_ok=True)
    catalog, bad = [], 0
    for f in files:
        cid = f.stem
        try:
            c = json.loads(f.read_text(encoding='utf-8'))
        except Exception as e:
            print(f'[{cid}] JSON 解析失败：{e}'); bad += 1; continue
        if only and cid not in only:
            if (OUT / f'{cid}.js').exists(): catalog.append({**{k: c[k] for k in ('id', 'name', 'group', 'intro')}, **stats(c), **extra(cid)})
            continue
        errs, warns = [], []
        if c.get('id') != cid: errs.append(f"id（{c.get('id')}）和文件名（{cid}）不一致")
        check(c, errs, warns)
        for w in warns: print(f'[{cid}] 警告：{w}')
        for e in errs: print(f'[{cid}] 错误：{e}')
        if errs:
            bad += 1
            print(f'[{cid}] ✗ {len(errs)} 个错误，未生成')
            continue
        (OUT / f'{cid}.js').write_text(
            'window.COURSES = window.COURSES || {};\nCOURSES[' + json.dumps(cid) + '] = ' +
            json.dumps(c, ensure_ascii=False) + ';\n', encoding='utf-8')
        s = stats(c)
        catalog.append({**{k: c[k] for k in ('id', 'name', 'group', 'intro')}, **s, **extra(cid)})
        print(f"[{cid}] ✓ {s['boards']} 板块 / {s['points']} 知识点 / {s['lessons']} 精讲 / 真实案例 {s['real']} 个")
    catalog.sort(key=lambda x: (GROUPS.index(x['group']) if x['group'] in GROUPS else 99, x['id']))
    (root / 'data/catalog.js').write_text(
        'window.CATALOG = ' + json.dumps({'groups': GROUPS, 'courses': catalog}, ensure_ascii=False, indent=1) + ';\n',
        encoding='utf-8')
    print(f'目录：{len(catalog)} 门课程；未通过 {bad} 门')
    sys.exit(1 if bad else 0)


if __name__ == '__main__':
    main()
