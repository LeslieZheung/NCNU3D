import { createSkyState, skyAt } from './sky';
import { live } from '../state/store';

/** 目前畫面上的天色（TimeDriver 每幀更新；其他元件在 useFrame 讀取） */
export const skyNow = skyAt(live.hour, createSkyState());
