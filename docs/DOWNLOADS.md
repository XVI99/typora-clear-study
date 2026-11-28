# 下载与兼容说明

## 清简增强包

下载 [最新 Windows 发布包](https://github.com/XVI99/typora-clear-study/releases/latest)，完整解压后双击 `启动清简Typora.exe`。GitHub 的 Code → Download ZIP 也包含这个启动器及所需文件。

这个包需要已经安装的兼容 Typora。它自动配置并启动该程序，提供我们自己的界面和编辑增强。

## Typora 原程序

目前实际验证的资源版本为 **0.9.96**。已有这一版本时，在启动器中选择其 `Typora.exe` 即可，不需要重新下载。

截至 2026-11-28，实测以下旧官方地址均返回 HTTP 404：

- `https://typora.io/windows/dev_release.html`
- `https://typora.io/windows/typora-update-x64-0914.exe`
- `https://download.typora.io/windows/typora-update-x64-0914.exe`

网上常见的 `https://github.com/iuxt/src/releases/tag/2.0` 存档页面也返回 HTTP 404。目前没有确认可用的 0.9.96 官方下载链接，不能承诺未安装 Typora 的电脑仅下载本包就能使用。

[Typora 官网](https://typora.io/)提供当前版本，但本项目尚未验证这些版本。启动器遇到其他资源版本会停止自动配置；后续适配通过后再扩大支持范围。

本项目没有取得 Typora 原程序的再分发授权，发布包因此提供自有启动器、主题与增强脚本。Typora 的许可与激活仍由其原程序按[官方条款](https://support.typora.io/License-Agreement/)处理。
