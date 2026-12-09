/**
 * Garaje de la base: tus vehículos. Uno te lleva a cada salida (gasta gasolina del
 * almacén) y espera aparcado en la entrada: su maletero guarda botín y es una salida
 * más, pero los zombis que lo oyen lo golpean. Si lo destrozan, se repara en el garaje.
 */
import type { Cost } from './base';
import type { LootKind } from './types';

export type OwnVehicleId = 'car' | 'van' | 'truck';
export const OWN_VEHICLE_ORDER: OwnVehicleId[] = ['car', 'van', 'truck'];

export interface OwnVehicleDef {
  label: string;
  /** Objeto con el que se dibuja aparcado. */
  kind: LootKind;
  /** Casillas del maletero. */
  slots: number;
  /** Gasolina que gasta cada salida. */
  fuel: number;
  hp: number;
  /** Nivel del garaje que hace falta. */
  level: number;
}

export const OWN_VEHICLES: Record<OwnVehicleId, OwnVehicleDef> = {
  car: { label: 'Coche', kind: 'ownCar', slots: 10, fuel: 2, hp: 300, level: 1 },
  van: { label: 'Furgoneta', kind: 'ownVan', slots: 20, fuel: 3, hp: 450, level: 2 },
  truck: { label: 'Camión', kind: 'ownTruck', slots: 35, fuel: 5, hp: 650, level: 3 },
};

/** Reparar un vehículo destrozado. */
export const VEHICLE_REPAIR: Cost = { metal: 30, parts: 8 };

/** Los zombis que andan cerca (sin perseguirte) van a por él. */
export const OWN_VEHICLE_SEEN = 6;

/** Radio de su salida (la puerta del conductor, a dos casillas). */
export const OWN_EXIT_R = 0.9;

export const isOwnVehicle = (k: string): boolean => k === 'ownCar' || k === 'ownVan' || k === 'ownTruck';
