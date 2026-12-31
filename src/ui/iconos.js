// Un ícono de línea por modo y por ataque.
import { ArrowUpFromLine, Bomb, Cable, CloudHail, CloudLightning, CloudRain, Expand, Fan, Flame, FlameKindling, Grab, HandMetal, HeartPulse, Layers, Lock, Move, MoveUp, Repeat2, Shell, Shuffle, Slice, Snowflake, Spline, Sun, Swords, Target, Telescope, Tornado, Waves, X, Zap, Activity, Grid3x3, Drama } from 'lucide-react';
export const DE_MODO = { corta: Slice, mueve: Move, goma: HandMetal, hilo: Spline, candela: Flame, trinca: Swords, honda: Target, temporal: CloudLightning };
export const DE_ATAQUE = {
  corta: Slice, mes: HeartPulse, shambles: Shuffle, rebana: Layers, cruza: X, gamma: Sun, calambre: Zap, levanta: ArrowUpFromLine, scan: Telescope, kroom: Waves,
  cantazo: HandMetal, rafaga: CloudHail, gancho: MoveUp, mayor: Expand, enreda: Cable, trasmallo: Grid3x3, titere: Drama, aprieta: Grab,
  fogonazo: Flame, llamarada: FlameKindling, columna: ArrowUpFromLine, apaga: CloudRain, tranca: Lock, molino: Fan, ciclon: Tornado, tira: Target, municion: Repeat2, racimo: Bomb,
  truenazo: Zap, escarcha: Snowflake, temblor: Activity, huracan: Shell,
};
