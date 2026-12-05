import type { PlatformId } from '../types/platform';
import { discordParser } from './discordParser';
import { spotifyParser } from './spotifyParser';
import type { PlatformParser } from './types';
import { samsungHealthParser } from './samsungHealthParser';
import { googleParser } from './googleParser';

/**
 * Registro modular de parsers.
 * Para añadir una nueva plataforma (ej. Samsung Health o Discord),
 * implementa PlatformParser en src/parsers/<plataforma>Parser.ts y regístrala aquí.
 */
export const PARSER_REGISTRY: Partial<Record<PlatformId, PlatformParser>> = {
  spotify: spotifyParser,
  'samsung-health': samsungHealthParser,
  discord: discordParser,
  google: googleParser,
};

export function getPlatformParser(platformId: PlatformId): PlatformParser | null {
  return PARSER_REGISTRY[platformId] ?? null;
}
