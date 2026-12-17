# 素材来源

样品里的画面元素全部来自公有领域的博物馆藏画，字体为 SIL 开源字体许可（OFL），渲染库为 MIT 许可。运行时不联网，所有文件都在本目录里。

## 画作（大都会艺术博物馆，CC0 公有领域）

全部取自 The Metropolitan Museum of Art 的 Open Access 计划，接口返回 `isPublicDomain: true`，按 [CC0 1.0](https://creativecommons.org/publicdomain/zero/1.0/) 发布，可以商用、修改，无需署名（这里仍然列出，便于核对）。

| 作品 | 画家 | 年代 | 馆藏页 | 样品里的用途 | 许可 |
|---|---|---|---|---|---|
| Eggplants in a Basket | Totoya Hokkei | 19th century | https://www.metmuseum.org/art/collection/search/54165 | 茄子（食材）、台面上的竹篮茄子、墨溅的墨色质感 | CC0 |
| Tobiuo and Ishimochi Fish, from the series Uozukushi (Every Variety of Fish) | Utagawa Hiroshige | 1840s | https://www.metmuseum.org/art/collection/search/55906 | 鱼（变质的食材） | CC0 |
| Lobster and Vegetables | Kubo Shunman | 19th century | https://www.metmuseum.org/art/collection/search/54766 | 龙虾（没见过的食材）；规则纸签和画面颗粒的纸张质感 | CC0 |
| Vase and Kitchen Knife | Totoya Hokkei | 1816 | https://www.metmuseum.org/art/collection/search/54799 | 灶上的铁锅 | CC0 |
| New Year's Sake and Sushi | Ryūryūkyo Shinsai | ca. 1810 | https://www.metmuseum.org/art/collection/search/54455 | 搁板上的寿司与茶碗 | CC0 |
| Ema (Votive Painting) of a Chinese Lion and Peony Tree | Unidentified artist | 1631 | https://www.metmuseum.org/art/collection/search/36108 | 墙上的绘马 | CC0 |
| Bamboo Grove | Unidentified artist | second half 17th century | https://www.metmuseum.org/art/collection/search/735202 | 圆窗外的竹林 | CC0 |
| Flowers of Spring and Autumn | Ogata Kōrin | shortly after 1701 | https://www.metmuseum.org/art/collection/search/53421 | 柳杉木板的木纹：机关木人、梁柱、台面、木桶、托盘 | CC0 |
| Cabbage | Ma Shida | 未注明 | https://www.metmuseum.org/art/collection/search/36051 | 旧纸的质感：墙面、灶台、布料 | CC0 |
| Tea Ceremony Apparatus | Shibata Zeshin | 未注明 | https://www.metmuseum.org/art/collection/search/57205 | 金纸质感：齿轮、铜箍、眼眶等黄铜部件 | CC0 |

处理方式：
- `assets/cut/` 是抠出来的画中物件。用 `tools/cutout.py` 估计每一处的局部纸色，墨越浓越不透明，纸变成透明，再把颜料色从纸色里分离出来。
- `assets/tex/` 是直接裁下来的质感图，没有做抠图。
- `tools/cut-all.sh` 和 `tools/textures.py` 记录了每一张图的裁切范围，可以从原图重新生成。

## 字体（SIL Open Font License 1.1）

| 字体 | 用途 | 来源 | 许可证 |
|---|---|---|---|
| Ma Shan Zheng（马善政毛笔楷书） | 标题、规则卡、印章、数字 | https://github.com/google/fonts/tree/main/ofl/mashanzheng | `fonts/OFL-MaShanZheng.txt` |
| Noto Serif SC | 字幕等正文 | https://github.com/google/fonts/tree/main/ofl/notoserifsc | `fonts/OFL-NotoSerifSC.txt` |

两款字体都用 fonttools（pyftsubset）裁成只含样品用字的子集，存为 woff2。两款字体的版权声明里都没有声明保留字体名称（Reserved Font Name）；许可证原文随附，字体不单独出售。

## 程序库（MIT）

| 库 | 版本 | 文件 | 许可证 |
|---|---|---|---|
| PixiJS | 8.23.0 | `vendor/pixi.min.js` | `vendor/LICENSE-pixi.txt` |
| pixi-filters | 6.1.5 | `vendor/pixi-filters.js` | `vendor/LICENSE-pixi-filters.txt` |
