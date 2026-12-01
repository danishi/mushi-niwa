import { SPECIES, SPECIES_ORDER } from '../../data/species';
import { VISITORS, VISITOR_ORDER, type VisitorId } from '../../data/visitors';
import type { RacerRef } from '../../sim/race';
import { useGame } from '../../state/game';
import { useProgress } from '../../state/progress';

/** レーンの 色（HUD の カードと 3D の 目じるしを そろえて、どの 子が どれか わかる ように） */
export const LANE_COLORS = ['#e5533d', '#2a7fd0', '#f2b705', '#3a9a46'] as const;

export function racerName(r: RacerRef): string {
  return r.kind === 'species' ? SPECIES[r.id].name : VISITORS[r.id].name;
}

export function racerKana(r: RacerRef): string {
  return r.kind === 'species' ? SPECIES[r.id].kana : VISITORS[r.id].kana;
}

/** えらぶ 4 ひきの もと：ずかんに のって いる 子（育てた 虫・見つけた おきゃくさん）と、ぜんぶの 子 */
export function racePools(): { known: RacerRef[]; all: RacerRef[] } {
  const met = useGame.getState().met;
  const found = useProgress.getState().visitors.filter((v): v is VisitorId => v in VISITORS);
  return {
    known: [...met.map((id): RacerRef => ({ kind: 'species', id })), ...found.map((id): RacerRef => ({ kind: 'visitor', id }))],
    all: [...SPECIES_ORDER.map((id): RacerRef => ({ kind: 'species', id })), ...VISITOR_ORDER.map((id): RacerRef => ({ kind: 'visitor', id }))],
  };
}
