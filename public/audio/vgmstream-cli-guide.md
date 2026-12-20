# vgmstream-cli 使用指南

[vgmstream](https://github.com/vgmstream/vgmstream) 是一个开源的流式音频解码库，支持数百种游戏音频格式。本项目用它从 Don't Starve Together 的 FMOD 音频包（`.fsb`）中提取并解码音效为标准 WAV 文件。

---

## 常用命令

### 查看文件信息

显示 FSB 文件中第一个子音频流的详细信息（采样率、声道数、编码格式、流数量等）：

```bash
vgmstream-cli -s 0 -F <file.fsb>
```

`-s 0` 表示"显示信息但不实际解码"，`-F` 强制只输出信息。输出中的 `stream count` 字段即为该 FSB 包含的子音频总数。

### 搜索子音频流

按关键词搜索 FSB 中的子音频名称，并输出每个匹配流的信息：

```bash
vgmstream-cli -S <keyword> <file.fsb>
```

该命令会遍历所有子音频流，逐个输出信息。搜索关键词匹配的是流的内部名称（即 FMOD 事件中的短名称，如 `HUD_craft_up_v2`）。

> **注意**：`-S` 不会过滤输出，而是在遍历全部流的同时打印信息。对于包含上千个流的 FSB 文件，输出量很大，建议配合 `grep` 使用：

```bash
vgmstream-cli -S "" <file.fsb> 2>&1 | grep "stream name:.*craft_up"
```

### 提取指定子音频

通过流索引号提取单个子音频为 WAV 文件：

```bash
vgmstream-cli -s <index> -o <output.wav> <file.fsb>
```

- `<index>`：流的编号（从 1 开始，对应 `-F` 输出中的 `stream index`）
- `-o`：输出文件路径

### 提取全部子音频

不指定 `-s` 时默认提取第一个流。要批量提取，可以循环调用：

```bash
for i in $(seq 1 <count>); do
  vgmstream-cli -s $i -o "output_$i.wav" <file.fsb>
done
```

---

## DST 实战示例

### 从 sfx.fsb 提取 `dontstarve/HUD/craft_up`

1. 确认目标流的索引号：

```bash
vgmstream-cli -S "" data/DST/data/sound/sfx.fsb 2>&1 | grep "craft_up"
```

输出中会看到类似：

```
stream index: 64
stream name: HUD_craft_up_v2
```

2. 按索引提取为 WAV：

```bash
vgmstream-cli -s 64 -o public/audio/craft_up.wav data/DST/data/sound/sfx.fsb
```

输出确认：

```
sample rate: 44100 Hz
channels: 1
encoding: Custom Vorbis
stream name: HUD_craft_up_v2
play duration: 4399 samples (0:00.100 seconds)
```

生成的 `craft_up.wav` 为 PCM 16-bit mono 44100 Hz 标准 WAV，可直接被浏览器 `<audio>` 标签播放。

---

## DST 音频资源位置

| 文件 | 说明 |
|---|---|
| `data/DST/data/sound/*.fsb` | FMOD 音频包（FSB5 格式），包含实际的音频数据 |
| `data/DST/data/sound/*.fev` | FMOD 事件定义文件，描述事件名到 FSB 流的映射关系 |

FSB 文件中的流名称（如 `HUD_craft_up_v2`）是 FMOD 事件路径中的最后一段。完整的事件路径（如 `dontstarve/HUD/craft_up`）由 FEV 文件定义，其中 `dontstarve` 是项目名，`HUD` 是事件组，`craft_up` 是事件名。

### 常用 FSB 文件

- `sfx.fsb` — HUD 音效、脚步声、攻击音效等（约 1287 个流）
- `common.fsb` — 通用音效
- `together.fsb` — DST 联机版特有音效
- `music_frontend.fsb` — 前端音乐
- `forest.fsb` / `cave_AMB.fsb` — 环境音效
