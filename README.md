# Brothforge Workshop · Character Field

[简体中文](README.zh-CN.md)

`@brothforge/dsh-particles` · Local open-source candidate v1.0.0 for DeepSeek Harness (DSH).

An otherwise blank character field that reveals a small halo and fading wakes as the pointer moves. Set the primary, secondary, and neutral character streams and their size independently. Reduced motion leaves the field blank.

## Build and install

```sh
npm ci
npm test
node <workshop-shell-source>/integration/stage-companion.mjs <workshop-shell.tgz> .
npm pack
```

Add the archive through the DSH plugin manager in an isolated Profile. DSH 0.2.2-rc.5 installs third-party bundles disabled. Select **Enable now** after installing. On activation, the bundle uses DSH's manager to install and enable the included Workshop Shell, or reuses the existing shell. The shell stays available when this bundle is disabled or removed. The bundle's native DSH configuration page remains available while enabled.

## License

Software is MIT. Names, marks, and branded visual assets have separate rights. See [LICENSE](LICENSE). No fonts, third-party images, or recorded audio are bundled.

Bundled images, artwork, branding and audio are not covered by MIT. See the bilingual [bundled asset terms](NOTICE.md).
