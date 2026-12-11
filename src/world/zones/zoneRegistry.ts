import type { ZoneDefinition } from '../../data/zones';
import { BEDROOM_ZONE } from './bedroomZone';

/**
 * Registry of every loadable zone in PixelWorld, keyed by `ZoneDefinition.id`.
 *
 * Zone exits (`ZoneExitDef.targetZoneId`) resolve against this map: a target
 * present here is reachable; a missing one is "locked" and interacting shows
 * its `lockedMessage` instead. Registering a new zone's definition here is the
 * single hook point zone 2 needs — actual load/unload/fade transitions remain
 * future ZoneManager work (see `.notes/05-future-plans.md`).
 */
export const ZONE_REGISTRY: Record<string, ZoneDefinition> = {
  [BEDROOM_ZONE.id]: BEDROOM_ZONE,
};

export function getZoneById(zoneId: string): ZoneDefinition | undefined {
  return ZONE_REGISTRY[zoneId];
}
