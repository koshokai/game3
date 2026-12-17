# 素材来源（v2：现代 3D 卡通厨房）

运行时不联网，所有文件都在本目录里。

## Poly Haven（CC0 1.0 公有领域）

全部来自 https://polyhaven.com ，按 [CC0 1.0](https://creativecommons.org/publicdomain/zero/1.0/) 发布，可以商用、修改，无需署名（这里仍然列出作者，便于核对）。

处理方式：
- 模型取 1k 版本的 glTF，用 gltf-transform 合成 GLB，贴图缩到 512 像素并转成 WebP。
- 地砖和台面贴图缩到 512 像素的 WebP。
- HDRI 用 1k 版本。

| 素材 | 类型 | 作者 | 地址 | 用途 |
|---|---|---|---|---|
| Yellow Onion | 模型 | Kuutti Siitonen | https://polyhaven.com/a/yellow_onion | 洋葱（蔬菜），切片用的是同一个模型加剖切面 |
| Food Apple 01 | 模型 | Oliver Harries | https://polyhaven.com/a/food_apple_01 | 坏苹果（调成褐色） |
| Russian Food Cans 01 | 模型 | Kosan Aziz | https://polyhaven.com/a/russian_food_cans_01 | 罐头（没见过的食材） |
| Wooden Cutting Board | 模型 | Kuutti Siitonen | https://polyhaven.com/a/wooden_cutting_board | 砧板 |
| Pot Enamel 01 | 模型 | Kuutti Siitonen | https://polyhaven.com/a/pot_enamel_01 | 灶上的锅 |
| Wooden Bowl 01 | 模型 | Oliver Harries | https://polyhaven.com/a/wooden_bowl_01 | 出菜的碗 |
| Metal Trash Can | 模型 | GurJas Studios | https://polyhaven.com/a/metal_trash_can | 垃圾桶（模型里有两个桶，只用一个） |
| Wall Clock | 模型 | PierreB3D | https://polyhaven.com/a/wall_clock | 墙上的钟 |
| Vintage Electric Kettle | 模型 | SV Garip | https://polyhaven.com/a/vintage_electric_kettle | 搁板上的水壶 |
| Jug 01 | 模型 | Kuutti Siitonen | https://polyhaven.com/a/jug_01 | 搁板上的奶壶 |
| Wooden Spoon | 模型 | Ronnie Barter | https://polyhaven.com/a/wooden_spoon | 搁板上的木勺 |
| Interior Tiles | 贴图 | Charlotte Baglioni | https://polyhaven.com/a/interior_tiles | 地砖 |
| Wood Table 001 | 贴图 | Dimitrios Savva（摄影）、Rico Cilliers（处理） | https://polyhaven.com/a/wood_table_001 | 木台面、搁板 |
| Comfy Café | HDRI | Sergej Majboroda | https://polyhaven.com/a/comfy_cafe | 环境光与反射 |

## 程序生成（本仓库代码画的，无外部素材）

机器人学徒（身体、头、屏幕表情、厨师帽、手臂、夹爪）、刀、传送带、信号灯、电磁炉、橱柜、窗户、墙砖、计时器、蒸汽、气泡。

## 字体（SIL Open Font License 1.1）

| 字体 | 用途 | 来源 | 许可证 |
|---|---|---|---|
| ZCOOL KuaiLe（站酷快乐体） | 标题、问号 | https://github.com/google/fonts/tree/main/ofl/zcoolkuaile | `fonts/OFL-ZCOOLKuaiLe.txt` |
| Noto Sans SC | 程序积木、字幕、标签 | https://github.com/google/fonts/tree/main/ofl/notosanssc | `fonts/OFL-NotoSansSC.txt` |

两款字体都用 fonttools 裁成只含样品用字的 woff2 子集。Noto Sans SC 的保留字体名称是“Source”，子集沿用 Noto Sans SC 的名字，没有用到保留名称。

## 程序库（MIT）

three.js 0.170.0 打包在 `app.js` 里，许可证见 `vendor/LICENSE-three.txt`。打包工具 esbuild 和 gltf-transform 只在构建时使用，不随样品分发。
