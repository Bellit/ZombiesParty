/**
 * Zonas a las que se sale desde la base. Cada una tiene su mapa, su duración, sus
 * zombis (unos tipos pesan más), su botín extra, sus misiones y su historia; la
 * historia de una zona abre la siguiente.
 */
import { buildFarmMap } from './farm-map';
import type { ItemId } from './items';
import { buildTownMap, type MapDef } from './map';
import { buildIndustrialMap } from './industrial-map';
import { buildHospitalMap } from './hospital-map';
import { buildPoliceMap } from './police-map';
import { buildMallMap } from './mall-map';
import { buildMilitaryMap } from './military-map';
import {
  FARM_MISSIONS, FARM_STORY, HOSPITAL_MISSIONS, HOSPITAL_STORY, INDUSTRIAL_MISSIONS, INDUSTRIAL_STORY, MALL_MISSIONS, MALL_STORY, MILITARY_MISSIONS, MILITARY_STORY,
  type MissionDef, POLICE_MISSIONS, POLICE_STORY, TOWN_MISSIONS, TOWN_STORY,
} from './missions';
import type { ZombieKind } from './types';

export type ZoneId = 'pueblo' | 'granja' | 'poligono' | 'comisaria' | 'hospital' | 'centro' | 'militar';
export const ZONE_ORDER: ZoneId[] = ['pueblo', 'granja', 'poligono', 'comisaria', 'hospital', 'centro', 'militar'];

export interface ZoneDef {
  label: string;
  /** Una línea para el mapa de zonas. */
  about: string;
  danger: string;
  loot: string;
  /** Segundos hasta la horda. */
  duration: number;
  /** null: todavía no está hecha (sale en el mapa como «próximamente»). */
  build: (() => MapDef) | null;
  missions: MissionDef[];
  story: MissionDef[];
  /** Peso extra de cada tipo de zombi al elegir qué sale. */
  kinds: Partial<Record<ZombieKind, number>>;
  /** Tipos que salen con chaleco en esta zona, y cuánta vida más tienen. */
  armored?: Partial<Record<ZombieKind, number>>;
  /** Botín extra en todo lo que se rebusca. */
  extra: { item: ItemId; chance: number; min: number; max: number }[];
  /** Posición en el mapa de zonas (en %). */
  pos: { x: number; y: number };
  /** Lo peligrosa que es, de 1 a 5 (calaveras en la ficha). */
  threat: number;
  /** Zombis al empezar y nuevos cada minuto (si no, los de siempre: 16 y 3). */
  crowd?: { start: number; perMinute: number };
}

export const ZONES: Record<ZoneId, ZoneDef> = {
  pueblo: {
    label: 'El pueblo',
    about: 'Casas, súper, comisaría y gasolinera. Un poco de todo.',
    danger: 'Zombis de todo tipo',
    loot: 'Variado',
    duration: 420,
    build: buildTownMap,
    missions: TOWN_MISSIONS,
    story: TOWN_STORY,
    kinds: {},
    extra: [],
    pos: { x: 30, y: 62 },
    threat: 1,
  },
  granja: {
    label: 'La granja',
    about: 'Una finca grande con campos, establo, invernadero y frutales.',
    danger: 'Muchos corredores',
    loot: 'Comida, fruta y tela',
    duration: 420,
    build: buildFarmMap,
    missions: FARM_MISSIONS,
    story: FARM_STORY,
    kinds: { runner: 3 },
    extra: [
      { item: 'food', chance: 0.3, min: 1, max: 2 },
      { item: 'cloth', chance: 0.25, min: 1, max: 3 },
      { item: 'fruit', chance: 0.3, min: 1, max: 2 },
    ],
    pos: { x: 16, y: 32 },
    threat: 1,
  },
  poligono: {
    label: 'El polígono',
    about: 'Naves con estanterías, oficinas, camiones, contenedores y un desguace en laberinto. Ojo con los bidones rojos: explotan.',
    danger: 'Explosivos y bidones',
    loot: 'Metal, electrónica y planos de armas',
    duration: 480,
    build: buildIndustrialMap,
    missions: INDUSTRIAL_MISSIONS,
    story: INDUSTRIAL_STORY,
    kinds: { exploder: 3 },
    extra: [
      { item: 'metal', chance: 0.3, min: 1, max: 3 },
      { item: 'parts', chance: 0.2, min: 1, max: 2 },
      { item: 'chemicals', chance: 0.1, min: 1, max: 1 },
    ],
    pos: { x: 44, y: 22 },
    threat: 2,
    crowd: { start: 18, perMinute: 3 },
  },
  comisaria: {
    label: 'La comisaría central',
    about: 'Dos plantas de comisaría (calabozos, armería y despachos), un patio con coches patrulla y furgones, y calles con tiendas y pisos.',
    danger: 'Brutos con chaleco',
    loot: 'Armas y munición',
    duration: 540,
    build: buildPoliceMap,
    missions: POLICE_MISSIONS,
    story: POLICE_STORY,
    kinds: { brute: 3 },
    armored: { brute: 1.6 },
    extra: [
      { item: 'ammo', chance: 0.25, min: 3, max: 8 },
      { item: 'shells', chance: 0.1, min: 1, max: 3 },
      { item: 'rifleAmmo', chance: 0.08, min: 1, max: 3 },
    ],
    pos: { x: 66, y: 36 },
    threat: 3,
    crowd: { start: 18, perMinute: 3 },
  },
  hospital: {
    label: 'El hospital',
    about: 'Tres plantas (urgencias y farmacia, habitaciones, quirófanos), un sótano a oscuras y el aparcamiento de ambulancias. En los quirófanos, el doctor.',
    danger: 'Escupidores, chillones y un jefe',
    loot: 'Medicinas y químicos',
    duration: 600,
    build: buildHospitalMap,
    missions: HOSPITAL_MISSIONS,
    story: HOSPITAL_STORY,
    kinds: { spitter: 3, screamer: 1.5 },
    extra: [
      { item: 'bandage', chance: 0.15, min: 1, max: 1 },
      { item: 'chemicals', chance: 0.25, min: 1, max: 2 },
      { item: 'adrenaline', chance: 0.03, min: 1, max: 1 },
    ],
    pos: { x: 54, y: 74 },
    threat: 3,
    crowd: { start: 20, perMinute: 3 },
  },
  centro: {
    label: 'El centro comercial',
    about: 'Un edificio enorme de dos plantas: hipermercado, patio de comidas, tiendas de ropa, deportes y electrónica. El almacén y el cine, a oscuras. Delante, el aparcamiento.',
    danger: 'Muchos zombis dentro, corredores y explosivos',
    loot: 'Comida, ropa, mochilas y electrónica',
    duration: 540,
    build: buildMallMap,
    missions: MALL_MISSIONS,
    story: MALL_STORY,
    kinds: { walker: 1.5, runner: 2.5, exploder: 1.5 },
    extra: [
      { item: 'food', chance: 0.06, min: 1, max: 1 },
      { item: 'cloth', chance: 0.25, min: 1, max: 3 },
      { item: 'fruit', chance: 0.03, min: 1, max: 1 },
      { item: 'parts', chance: 0.1, min: 1, max: 2 },
    ],
    pos: { x: 80, y: 76 },
    threat: 4,
    crowd: { start: 24, perMinute: 4 },
  },
  militar: {
    label: 'La base militar',
    about: 'Un recinto vallado en el bosque: cuarteles, comandancia, hangar, arsenal y un búnker a oscuras. Allí se encerró el coronel.',
    danger: 'Soldados con casco y chaleco (aguantan más) y un jefe',
    loot: 'Munición, granadas, chalecos y planos de armas',
    duration: 600,
    build: buildMilitaryMap,
    missions: MILITARY_MISSIONS,
    story: MILITARY_STORY,
    kinds: { brute: 2, runner: 3 },
    armored: { walker: 1.5, runner: 1.4, brute: 1.6 },
    extra: [
      { item: 'ammo', chance: 0.4, min: 6, max: 12 },
      { item: 'rifleAmmo', chance: 0.18, min: 2, max: 5 },
      { item: 'shells', chance: 0.12, min: 1, max: 3 },
      { item: 'grenade', chance: 0.03, min: 1, max: 1 },
      { item: 'bolts', chance: 0.05, min: 1, max: 3 },
    ],
    pos: { x: 86, y: 22 },
    threat: 5,
    crowd: { start: 24, perMinute: 4 },
  },
};

/** Zona que abre la historia de cada zona al terminarla. */
export function nextZone(z: ZoneId): ZoneId | null {
  return ZONE_ORDER[ZONE_ORDER.indexOf(z) + 1] ?? null;
}

export const isZone = (z: string | undefined): z is ZoneId => !!z && z in ZONES;
