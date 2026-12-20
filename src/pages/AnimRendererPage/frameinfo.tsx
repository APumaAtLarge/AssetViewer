import React, { useContext, useEffect, useMemo, useState } from 'react'
import { Button, Tooltip } from '@blueprintjs/core'
import style from './frameinfo.module.css'
import animstateContext from './globalanimstate'
import type { Element, Frame } from '../../components/AnimCore_Canvas/animcore'
import { getImgIndex } from '../../components/AnimCore_Canvas/animcore'

export const FRAME_INFO_WIDTH = 320
export const FRAME_INFO_COLLAPSED_WIDTH = 28

const hashName = (h: number): string => {
  const s = window.hash && window.hash.get(h)
  return typeof s === "string" ? s : `#${h}`
}

const fmt = (v: number, digits = 2): string => {
  const s = v.toFixed(digits)
  return s === `-${(0).toFixed(digits)}` ? (0).toFixed(digits) : s
}

/** 把仿射矩阵 [a b c d tx ty] 拆成 平移/旋转/缩放/斜切/翻转，方便阅读
 *  x' = a*x + c*y + tx,  y' = b*x + d*y + ty  （屏幕坐标，y 轴向下）
 */
function decompose(m: Element["matrix"]) {
  let [a, b, c, d] = m
  const flip = a * d - b * c < 0
  if (flip) { a = -a; b = -b } // 先水平翻转，剩下的部分就没有负缩放了
  const det = a * d - b * c
  const sx = Math.hypot(a, b)
  const sy = sx === 0 ? 0 : det / sx
  const rot = Math.atan2(b, a) * 180 / Math.PI
  const skew = det === 0 ? 0 : Math.atan2(a * c + b * d, det) * 180 / Math.PI
  return { tx: m[4], ty: m[5], sx, sy, rot, skew, flip }
}

type Row = {
  key: string,
  el: Element,
  symbol: string,
  layer: string,
  buildFrame: number | null, // 实际取到的 build 帧号，null 表示材质里找不到
  visible: boolean,
  parts: ReturnType<typeof decompose>,
  prev?: ReturnType<typeof decompose> & { imgindex: number },
  isNew: boolean,
}

/** 同一帧里可能有多个相同 symbol+layer 的元素，按出现次序区分 */
function keyed(frame: Frame | undefined): Map<string, Element> {
  const map = new Map<string, Element>()
  const count: Record<string, number> = {}
  frame?.forEach(el => {
    const base = `${el.imghash}:${el.layerhash}`
    const n = count[base] = (count[base] || 0) + 1
    map.set(`${base}:${n}`, el)
  })
  return map
}

export default function FrameInfoPanel(props: { left: number, collapsed: boolean, onToggle: () => void }) {
  const { left, collapsed, onToggle } = props
  const { animstate } = useContext(animstateContext)
  const [tick, setTick] = useState({ frame: -1, list: null as unknown, build: "" as unknown })

  // 只在帧号 / 动画 / 材质变化时刷新
  useEffect(() => {
    let timer = -1
    const poll = () => {
      setTick(t => {
        const frame = animstate.currentFrame, list = animstate.frameList, build = animstate.build
        return t.frame === frame && t.list === list && t.build === build ? t : { frame, list, build }
      })
      timer = requestAnimationFrame(poll)
    }
    poll()
    return () => cancelAnimationFrame(timer)
  }, [animstate])

  const rows: Row[] = useMemo(() => {
    const list = animstate.frameList || []
    const cur = keyed(list[tick.frame])
    const prev = tick.frame > 0 ? keyed(list[tick.frame - 1]) : null
    return Array.from(cur.entries()).map(([key, el]) => {
      const [sourceBuild, symbol] = animstate.getSourceBuild(el.imghash)
      const imgList = sourceBuild && sourceBuild.symbolMap[symbol]
      let buildFrame: number | null = null
      if (imgList && imgList.length) {
        const img = imgList[getImgIndex(imgList as any, el.imgindex)]
        if (img && img.index + img.duration > el.imgindex) buildFrame = img.index
      }
      const p = prev && prev.get(key)
      return {
        key, el,
        symbol: hashName(el.imghash),
        layer: hashName(el.layerhash),
        buildFrame,
        visible: animstate.shouldRender({ imghash: el.imghash, layerhash: el.layerhash }),
        parts: decompose(el.matrix),
        prev: p ? { ...decompose(p.matrix), imgindex: p.imgindex } : undefined,
        isNew: Boolean(prev) && !p,
      }
    })
  }, [animstate, tick])

  const total = (animstate.frameList || []).length

  if (collapsed) {
    return (
      <div className={style["panel"]} style={{ left, width: FRAME_INFO_COLLAPSED_WIDTH }}>
        <Tooltip content="展开帧说明" placement="right">
          <Button minimal small icon="chevron-right" onClick={onToggle} />
        </Tooltip>
      </div>
    )
  }

  return (
    <div className={style["panel"]} style={{ left, width: FRAME_INFO_WIDTH }}>
      <div className={style["header"]}>
        <span className={style["title"]}>
          帧说明 {total > 0 ? `${tick.frame + 1}/${total}` : ""}
        </span>
        <span className={style["anim-name"]}>{animstate.animation || ""}</span>
        <Button minimal small icon="chevron-left" onClick={onToggle} />
      </div>
      <div className={style["hint"]}>
        按绘制顺序列出，后面的盖在前面的上面。<span className={style["changed"]}>高亮</span> = 与上一帧不同。
        坐标 y 轴向下，正角度为顺时针。
      </div>
      <div className={style["list"]}>
        {rows.length === 0 && <div className={style["empty"]}>当前没有动画帧</div>}
        {rows.map((r, i) => <ElementCard key={r.key} index={i + 1} row={r} />)}
      </div>
    </div>
  )
}

function ElementCard({ index, row }: { index: number, row: Row }) {
  const { el, parts: p, prev } = row
  const ch = (changed: boolean) => (changed && prev) ? style["changed"] : undefined
  const diff = (a: number, b: number | undefined, eps = 0.005) => b !== undefined && Math.abs(a - b) > eps

  return (
    <div className={[style["card"], row.visible ? "" : style["hidden"]].join(" ")}>
      <div className={style["card-head"]}>
        <span className={style["idx"]}>{index}</span>
        <span className={style["symbol"]}>{row.symbol}</span>
        <span className={ch(prev !== undefined && prev.imgindex !== el.imgindex)}>
          图 {el.imgindex}
          {row.buildFrame !== null && row.buildFrame !== el.imgindex && ` → ${row.buildFrame}`}
        </span>
        {row.isNew && <span className={style["tag"]}>新出现</span>}
        {row.buildFrame === null && <span className={style["tag-warn"]}>材质中无此图</span>}
        {!row.visible && <span className={style["tag-warn"]}>已隐藏</span>}
      </div>
      <div className={style["layer"]}>层 {row.layer} · z {fmt(el.z_index)}</div>
      <table className={style["props"]}>
        <tbody>
          <tr>
            <th>平移</th>
            <td className={ch(diff(p.tx, prev?.tx) || diff(p.ty, prev?.ty))}>({fmt(p.tx)}, {fmt(p.ty)})</td>
          </tr>
          <tr>
            <th>缩放</th>
            <td className={ch(diff(p.sx, prev?.sx) || diff(p.sy, prev?.sy))}>
              {fmt(p.sx, 3)} × {fmt(p.sy, 3)}
              {p.flip && <span className={ch(prev !== undefined && prev.flip !== p.flip) || style["flip"]}> 水平翻转</span>}
            </td>
          </tr>
          <tr>
            <th>旋转</th>
            <td className={ch(diff(p.rot, prev?.rot, 0.05))}>{fmt(p.rot, 1)}°</td>
          </tr>
          <tr>
            <th>斜切</th>
            <td className={ch(diff(p.skew, prev?.skew, 0.05))}>{fmt(p.skew, 1)}°</td>
          </tr>
          <tr>
            <th>矩阵</th>
            <td className={style["matrix"]}>[{el.matrix.map(v => fmt(v, 3)).join(", ")}]</td>
          </tr>
        </tbody>
      </table>
    </div>
  )
}
