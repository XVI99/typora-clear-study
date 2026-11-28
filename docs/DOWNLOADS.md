# 下载与兼容说明

## 清简增强包

下载 [最新 Windows 发布包](https://github.com/XVI99/typora-clear-study/releases/latest) 并完整解压。尚未安装兼容 Typora 时，先运行附带的 `typora-setup-x64(1).exe`；安装完成后保存文档并关闭 Typora，再双击 `启动清简Typora.exe`。

GitHub 的 Code → Download ZIP 包含清简启动器和源码，不包含 Typora 安装包。启动器会为已安装的兼容版本自动配置界面与编辑增强。

## 附带的安装包

2026-11-28 按用户指定，将本地安装程序原样加入 v1.5.0 的 Windows Release ZIP：

- 文件：`typora-setup-x64(1).exe`
- 产品元数据版本：`0.9.96`
- 大小：`59,976,491` 字节
- SHA256：`01e49168cf7ff0f2c8e42f22cc1a8681ad97ef805c6e8d08bac785a8b65cd34a`

本次核验了文件元数据、归档完整性以及入包前后的 SHA256；未在新系统上重装测试。清简增强的现有验证仍以本机已安装的 Typora 0.9.96 为准。

## Typora 原程序

目前实际验证的资源版本为 **0.9.96**。已有这一版本时，在启动器中选择其 `Typora.exe` 即可，不需要重新下载。

截至 2026-11-28，实测以下旧官方地址均返回 HTTP 404：

- `https://typora.io/windows/dev_release.html`
- `https://typora.io/windows/typora-update-x64-0914.exe`
- `https://download.typora.io/windows/typora-update-x64-0914.exe`

网上常见的 `https://github.com/iuxt/src/releases/tag/2.0` 存档页面也返回 HTTP 404。目前没有确认可用的 0.9.96 官方下载链接；上面附带的文件来自用户提供的本地安装包。

[Typora 官网](https://typora.io/)提供当前版本，但本项目尚未验证这些版本。启动器遇到其他资源版本会停止自动配置；后续适配通过后再扩大支持范围。

清简启动器、主题与增强脚本由本项目提供；附带的 Typora 安装程序保留原始内容。Typora 的许可与激活仍由其原程序按[官方条款](https://support.typora.io/License-Agreement/)处理。
