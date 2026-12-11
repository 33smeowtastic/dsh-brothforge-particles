# 骨汤工坊 · 字符背景

[English](README.md)

`@brothforge/dsh-particles` · 适用于 DeepSeek Harness（DSH）的本地开源候选 v1.0.0。

字符背景默认留白，指针经过时才显现局部光晕和自然淡出的尾迹。可分别设置主题色、副主题色、普通色字符及字号。「减少动态效果」时不绘制字符。

## 构建与安装

```sh
npm ci
npm test
node <设置壳源码目录>/integration/stage-companion.mjs <设置壳.tgz> .
npm pack
```

在隔离 Profile 中，通过 DSH 原生插件管理器添加本地安装包。DSH 0.2.2-rc.5 安装第三方包时默认停用，安装后点击「立即启用」。功能启动后会由 DSH 自动安装并启用随包提供的共享设置壳，已有壳时直接复用。停用或卸载本插件后，左侧「骨汤工坊」仍可用；插件启用期间也可从 DSH 原生配置进入。

## 许可

源码采用 MIT。名称、标识与品牌视觉素材另有权利边界，请见 [LICENSE](LICENSE)。不附带字体、第三方图片或录制音效。

内置图片、盘面、标识及音频不属于 MIT 授权范围。适用条款及字体例外见[内置素材说明](NOTICE.md)。
