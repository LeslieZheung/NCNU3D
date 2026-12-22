import type { P2 } from '../lib/geo';
import raw from './campus.json';

export type BuildingStyle = 'cream' | 'brick' | 'stone' | 'salmon' | 'band' | 'gym' | 'utility' | 'wood' | 'temple';
export type RoofType = 'hip' | 'flat' | 'gable';

export interface Building {
  id: number | string;
  name: string;
  levels: number;
  est: boolean;
  style: BuildingStyle;
  roof: RoofType;
  tower: number;
  generated?: boolean;
  poly: P2[];
}

export type AreaKind =
  | 'lawn' | 'park' | 'forest' | 'court' | 'field' | 'track' | 'water'
  | 'parking' | 'paved' | 'residential' | 'plaza';

export interface Area {
  kind: AreaKind;
  name: string;
  sport?: string;
  big?: boolean;
  /** 整平（原住民保留地這種本來就是平地的草地） */
  flat?: boolean;
  poly: P2[];
}

export type RoadKind = 'main' | 'service' | 'plaza' | 'foot';
export interface Road {
  kind: RoadKind; name: string; w: number; pts: P2[];
  /** 機車道（暨大入口機車道、機車道） */
  moto?: boolean;
  /** 校外道路（桃米路接口） */
  ext?: boolean;
  /** 路面兩側紅色邊線（學生餐廳北邊那條，照街景） */
  edge?: 'red';
  /** 人行道鋪面：brick＝灰褐色磚（學生餐廳北邊那條路的人行道） */
  pave?: 'brick';
  /** 照 w 的寬度畫（步道預設一律 3.2 公尺） */
  wide?: boolean;
}
/** 島外延伸的坡道半島（機車道下半段＋桃米路接口）：沿折線、半徑 r 公尺 */
/** 島往外接的一塊：沿 pts 折線、半徑 r 公尺；k＝跟島接起來的圓滑程度（預設 14） */
export interface Peninsula {
  name: string; r: number; pts: P2[]; k?: number;
  /** 一整塊面（多邊形）：距離＝到多邊形的有號距離（裡面為負），pts 照樣放外框（算範圍用） */
  poly?: P2[];
}
/** off＝離路中心幾公尺（兩側各一排，預設 4）、step＝每幾公尺一棵（預設 10） */
export interface TreeRow { species: 'cherry' | 'broadleaf' | 'cypress'; name: string; pts: P2[]; off?: number; step?: number }
export interface Poi { kind: 'fountain' | 'artwork'; name: string; x: number; z: number }
export interface Label { text: string; at: P2; dy: number }

export interface CampusData {
  meta: { name: string; origin: [number, number]; units: string; sources: string[] };
  boundary: P2[];
  peninsulas?: Peninsula[];
  elevation: { n: number; x0: number; x1: number; z0: number; z1: number; values: number[] };
  buildings: Building[];
  areas: Area[];
  roads: Road[];
  treeRows: TreeRow[];
  pois: Poi[];
  labels: Label[];
}

export const campus = raw as unknown as CampusData;
