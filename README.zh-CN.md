# 骨汤工坊 · 字符背景

[English](README.md)

`@brothforge/dsh-particles` · v1.0.1，适用于 DeepSeek Harness（DSH）0.3.0-rc.2。

字符背景默认留白，指针经过时才显现局部光晕和自然淡出的尾迹。可分别设置主题色、副主题色、普通色字符及字号。「减少动态效果」时不绘制字符。

## 安装与升级

从 [Releases](https://github.com/33smeowtastic/dsh-brothforge-particles/releases/tag/v1.0.1) 下载 `brothforge-dsh-particles-1.0.1.tgz`，在 DSH 的插件管理器中安装并启用。

首次启用时，DSH 会安装并启用随包提供的「骨汤工坊」共享设置壳。已有设置壳会直接复用。如仍在使用旧版，请单独安装 [共享设置壳 v1.1.0](https://github.com/33smeowtastic/dsh-brothforge-workshop-shell/releases/tag/v1.1.0)，即可使用新版配置面板。桌宠需要单独安装。停用或卸载本插件会保留共享设置壳。

## 从源码构建

使用 Node.js 22 或更新版本、npm 和 tar。将共享设置壳 v1.1.0 源码放在相邻的 `dsh-brothforge-workshop-shell` 目录，先在该目录运行 `npm ci` 和 `npm pack`。然后在本仓库运行以下命令。

```sh
npm ci
npm test
node ../dsh-brothforge-workshop-shell/integration/stage-companion.mjs ../dsh-brothforge-workshop-shell/dist/brothforge-workshop-shell-1.1.0.tgz .
npm pack
```

## 许可

源码采用 MIT。名称、标识与品牌视觉素材另有权利边界，请见 [LICENSE](LICENSE)。

内置图片、盘面、标识及音频不属于 MIT 授权范围。适用条款及字体例外见[内置素材说明](NOTICE.md)。
