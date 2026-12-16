# Brothforge Workshop · Character Field

[简体中文](README.zh-CN.md)

`@brothforge/dsh-particles` · v1.0.1 for DeepSeek Harness (DSH) 0.3.0-rc.2.

An otherwise blank character field that reveals a small halo and fading wakes as the pointer moves. Set the primary, secondary, and neutral character streams and their size independently. Reduced motion leaves the field blank.

## Install or upgrade

Download `brothforge-dsh-particles-1.0.1.tgz` from [Releases](https://github.com/33smeowtastic/dsh-brothforge-particles/releases/tag/v1.0.1). Install and enable it in the DSH plugin manager.

On first activation, DSH installs and enables the bundled Workshop Shell or reuses an existing installation. If you have an older shell, install [Workshop Shell v1.1.0](https://github.com/33smeowtastic/dsh-brothforge-workshop-shell/releases/tag/v1.1.0) separately to get the updated settings panel. The desktop pet is an optional, separate plugin. Disabling or removing this plugin leaves the shell installed.

## Build from source

Use Node.js 22 or newer, npm and tar. Check out Workshop Shell v1.1.0 in a sibling folder named `dsh-brothforge-workshop-shell` and run `npm ci` and `npm pack` there first. Then run the following in this repository.

```sh
npm ci
npm test
node ../dsh-brothforge-workshop-shell/integration/stage-companion.mjs ../dsh-brothforge-workshop-shell/dist/brothforge-workshop-shell-1.1.0.tgz .
npm pack
```

## License

Software is MIT. Names, marks, and branded visual assets have separate rights. See [LICENSE](LICENSE).

Bundled images, artwork, branding and audio are not covered by MIT. See the bilingual [bundled asset terms](NOTICE.md).
