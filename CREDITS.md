# 素材来源

游戏运行时不联网，所有文件都在仓库里。

## Poly Haven（CC0 1.0 公有领域）

来自 https://polyhaven.com ，按 [CC0 1.0](https://creativecommons.org/publicdomain/zero/1.0/) 发布，可以商用、修改，无需署名（这里仍然列出作者，便于核对）。

处理方式：
- 模型取 1k 版本的 glTF，用 gltf-transform 合成 GLB，贴图缩到 512 像素并转成 WebP。
- 地砖和台面贴图缩到 512 像素的 WebP。
- HDRI 用 1k 版本。

| 素材 | 类型 | 作者 | 地址 | 用途 |
|---|---|---|---|---|
| Brass Pan 01 | 模型 | Rico Cilliers | https://polyhaven.com/a/brass_pan_01 | 下锅用的煎锅 |
| Metal Trash Can | 模型 | GurJas Studios | https://polyhaven.com/a/metal_trash_can | 垃圾桶（模型里有两个桶，只用一个） |
| Pot Enamel 01 | 模型 | Kuutti Siitonen | https://polyhaven.com/a/pot_enamel_01 | 灶上的汤锅 |
| Wall Clock | 模型 | PierreB3D | https://polyhaven.com/a/wall_clock | 墙上的钟 |
| Vintage Electric Kettle | 模型 | SV Garip | https://polyhaven.com/a/vintage_electric_kettle | 搁板上的水壶 |
| Jug 01 | 模型 | Kuutti Siitonen | https://polyhaven.com/a/jug_01 | 搁板上的奶壶 |
| Wooden Spoon | 模型 | Ronnie Barter | https://polyhaven.com/a/wooden_spoon | 搁板上的木勺 |
| Interior Tiles | 贴图 | Charlotte Baglioni | https://polyhaven.com/a/interior_tiles | 地砖 |
| Wood Table 001 | 贴图 | Dimitrios Savva（摄影）、Rico Cilliers（处理） | https://polyhaven.com/a/wood_table_001 | 木台面、搁板、出菜口台面 |
| Comfy Café | HDRI | Sergej Majboroda | https://polyhaven.com/a/comfy_cafe | 环境光与反射 |

## 程序生成（本仓库代码画的，无外部素材）

- `src/kitchen3d.js` 里生成：
  - 机器人学徒
  - 四种食材（肉、鱼、青菜、野蘑菇，以及它们坏了的样子）
  - 客人和四位误区人物
  - 传送带、信号灯、灶台、橱柜、墙砖、窗户、出菜口门帘
  - 蒸汽、火星、对错标记
- `assets/ui/` 里的食材图和头像，是用 `tools/render-ui.js` 从同一个 3D 场景渲染出来的。

## 字体（SIL Open Font License 1.1）

| 字体 | 用途 | 来源 | 许可证 |
|---|---|---|---|
| ZCOOL KuaiLe（站酷快乐体） | 标题、按钮、标记 | https://github.com/google/fonts/tree/main/ofl/zcoolkuaile | `assets/fonts/OFL-ZCOOLKuaiLe.txt` |
| Noto Sans SC | 正文、规则卡、标签 | https://github.com/google/fonts/tree/main/ofl/notosanssc | `assets/fonts/OFL-NotoSansSC.txt` |

两款字体都用 fonttools 裁成只含游戏用字的 woff2 子集。Noto Sans SC 的保留字体名称是“Source”，子集沿用 Noto Sans SC 的名字，没有用到保留名称。以后加字或做英文、日文版时，需要重新裁子集。

## 程序库（MIT）

three.js 0.170.0 打包在 `kitchen.js` 里，许可证见 `assets/LICENSE-three.txt`。esbuild 只在构建时使用。
