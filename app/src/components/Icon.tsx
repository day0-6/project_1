import Svg, { Circle, Path, Rect } from "react-native-svg";

export type IconName =
  | "search" | "plus" | "chevronRight" | "chevronLeft" | "chevronDown" | "back" | "heart" | "more" | "photo"
  | "pencil" | "sun" | "pin" | "home" | "chat" | "calendar" | "send" | "shuffle" | "lines" | "close" | "edit" | "check" | "brush";

type Props = { name: IconName; size?: number; color?: string; filled?: boolean; strokeWidth?: number };

/** 디자인의 선 아이콘 (24×24 기준) */
export function Icon({ name, size = 22, color = "#111111", filled = false, strokeWidth = 2 }: Props) {
  const p = { stroke: color, strokeWidth, strokeLinecap: "round" as const, strokeLinejoin: "round" as const, fill: "none" };
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24">
      {name === "search" ? (<><Circle cx={11} cy={11} r={7} {...p} /><Path d="M20 20l-3.5-3.5" {...p} /></>) : null}
      {name === "plus" ? <Path d="M12 5v14M5 12h14" {...p} /> : null}
      {name === "chevronRight" ? <Path d="M9 5l7 7-7 7" {...p} /> : null}
      {name === "chevronLeft" || name === "back" ? <Path d="M15 5l-7 7 7 7" {...p} /> : null}
      {name === "chevronDown" ? <Path d="M6 9l6 6 6-6" {...p} /> : null}
      {name === "heart" ? <Path d="M12 20s-7-4.4-7-10a4 4 0 0 1 7-2.6A4 4 0 0 1 19 10c0 5.6-7 10-7 10z" {...p} fill={filled ? color : "none"} /> : null}
      {name === "more" ? (<><Circle cx={5} cy={12} r={1.8} fill={color} /><Circle cx={12} cy={12} r={1.8} fill={color} /><Circle cx={19} cy={12} r={1.8} fill={color} /></>) : null}
      {name === "photo" ? (<><Rect x={3} y={5} width={18} height={14} rx={2} {...p} /><Circle cx={9} cy={10} r={1.6} {...p} /><Path d="M21 16l-5-5-9 8" {...p} /></>) : null}
      {name === "pencil" ? (<><Path d="M4 20l4-1L19 8a2.1 2.1 0 0 0-3-3L5 16l-1 4z" {...p} /><Path d="M14 7l3 3" {...p} /></>) : null}
      {name === "edit" ? <Path d="M4 20h4L19 9l-4-4L4 16v4z" {...p} /> : null}
      {name === "sun" ? (<><Circle cx={12} cy={12} r={4} {...p} /><Path d="M12 2v2M12 20v2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M2 12h2M20 12h2M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4" {...p} /></>) : null}
      {name === "pin" ? (<><Path d="M12 21s-7-6.2-7-11a7 7 0 0 1 14 0c0 4.8-7 11-7 11z" {...p} /><Circle cx={12} cy={10} r={2.5} {...p} /></>) : null}
      {name === "home" ? (<><Rect x={4} y={4} width={7} height={9} rx={2} {...p} /><Rect x={13} y={4} width={7} height={5} rx={2} {...p} /><Rect x={4} y={15} width={7} height={5} rx={2} {...p} /><Rect x={13} y={11} width={7} height={9} rx={2} {...p} /></>) : null}
      {name === "chat" ? (<><Path d="M5 5h14a1 1 0 0 1 1 1v9a1 1 0 0 1-1 1H10l-4 3.5V16H5a1 1 0 0 1-1-1V6a1 1 0 0 1 1-1z" {...p} /><Path d="M8.5 10.5h7" {...p} /></>) : null}
      {name === "calendar" ? (<><Rect x={4} y={5} width={16} height={15} rx={3} {...p} /><Path d="M4 10h16M9 3v4M15 3v4" {...p} /></>) : null}
      {name === "send" ? <Path d="M12 19V5M6 11l6-6 6 6" {...p} /> : null}
      {name === "shuffle" ? <Path d="M4 7h3c4 0 6 10 10 10h3M4 17h3c1.6 0 2.8-1.6 3.9-3.6M13.1 9.6C14.2 7.6 15.4 7 17 7h3M17 4l3 3-3 3M17 14l3 3-3 3" {...p} /> : null}
      {name === "lines" ? <Path d="M4 6h16M4 12h10M4 18h6" {...p} /> : null}
      {name === "close" ? <Path d="M6 6l12 12M18 6L6 18" {...p} /> : null}
      {name === "check" ? <Path d="M5 12.5l4.5 4.5L19 7.5" {...p} /> : null}
      {name === "brush" ? (<><Path d="M9.5 14.5L19 5a2 2 0 0 0-3-3l-9.5 9.5" {...p} /><Path d="M6.5 11.5c-2 0-3.5 1.6-3.5 3.6 0 1.6-.5 2.9-1.5 3.9 3.5.5 8-.5 8-4.5z" {...p} /></>) : null}
    </Svg>
  );
}
