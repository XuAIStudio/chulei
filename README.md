# 触类

面向法学本科生的期末复习网站原型：课程知识面板、知识点精讲、自测题和考前一页纸。

目前提供 18 门课程。课程中部分精讲为草稿，法条、史料和案例尚需核对，详见各课程的 `checklist`。本项目为学习原型。

## 本地运行

需要 Python 3。项目为静态 HTML、CSS 和原生 JavaScript，无需安装前端依赖。

```sh
python -m http.server 8765 --directory 网站原型
```

打开 `http://localhost:8765`。

## 修改课程

编辑 `网站原型/data/src/*.json`，然后执行：

```sh
python -I 网站原型/tools/build_data.py 网站原型
```

字段规范见 `网站原型/data/内容规范.md`。`data/catalog.js` 和 `data/courses/*.js` 由脚本生成。

## 网站部署

GitHub Actions 会在推送到 `main` 后校验课程，并将网站运行文件部署到 GitHub Pages。仓库的 Settings → Pages → Source 应选择 GitHub Actions。

学习记录保存在当前浏览器的 localStorage 中。上传资料页面为演示，简答题采用关键词匹配。当前版本不提供登录、服务端存储或大模型调用。
