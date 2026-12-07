import * as THREE from 'three';

export type EntityCategory = 'devil_fruit' | 'sgx_pillar' | 'sgx_hardware' | 'heart_cube' | 'guild_artifact';

export type PillarId =
  | 'SGX.Story'
  | 'SGX.Showcase'
  | 'SGX.Spark'
  | 'SGX.Stage'
  | 'SGX.System'
  | 'SGX.Synthesize';

export type ArenaPresetId = 'grand_line_sgx' | 'devil_fruits' | 'six_pillars' | 'highbot_squad';

export type CameraPresetId = 'orbital' | 'surgeon' | 'tactical_top' | 'kroom_close';

export type InteractionMode = 'blade' | 'orbit' | 'telekinesis';

export type SgxCharacterLookId = 'orig' | 'toon' | 'holo' | 'chrome' | 'blue' | 'clay';

export type SgxImpactPresetId =
  | 'golpe-duro'
  | 'rayo-sgx'
  | 'engranajes'
  | 'red-hex'
  | 'reactor'
  | 'lock-on';

export type OpeAbilityId =
  | 'ROOM'
  | 'KROOM'
  | 'AMPUTATE'
  | 'SHAMBLES'
  | 'MES'
  | 'TAKT'
  | 'GAMMA_KNIFE'
  | 'SCAN'
  | 'BLITZ_SLICE';

export interface RoomEntityData {
  id: string;
  name: string;
  subtitle: string;
  category: EntityCategory;
  subtype: string;
  pillar?: PillarId;
  glbUrl?: string;
  pos: THREE.Vector3;
  targetPos: THREE.Vector3;
  velocity: THREE.Vector3;
  rot: THREE.Quaternion;
  targetRot: THREE.Quaternion;
  scale: number;
  hitRadius: number;
  color: string;
  accentColor: string;
  state: 'intact' | 'halved' | 'extracted' | 'levitating' | 'purged';
  isHeartless: boolean;
  isScanned: boolean;
  isLevitating: boolean;
  /** Supports multi-axis slicing up to sliceDepth = 2 (up to 4 clean spatial fragments) */
  cutPlanesLocal: THREE.Plane[];
  sliceDepth: number;
  lastSlicedAt: number;
  teleportKey: number;
  shockTimestamp: number;
  structuralIntegrity: number;
  massKg: number;
  isBlitzTarget?: boolean;
  isFragment?: boolean;
  bornAt?: number;
}

export interface SurgicalMission {
  id: string;
  code: string;
  title: string;
  instruction: string;
  pillar: PillarId;
  xpReward: number;
  requiredAction: OpeAbilityId | 'TARGET_LOCK' | 'GUILD_DISCOVERY';
  completed: boolean;
}

export interface GuildRankInfo {
  rank: number;
  title: string;
  minXp: number;
  pillarColor: string;
}

export const SGX_PILLARS: Record<
  PillarId,
  { id: PillarId; index: string; color: string; guildRole: string; domain: string; glbUrl: string }
> = {
  'SGX.Story': {
    id: 'SGX.Story',
    index: '01',
    color: '#32527B',
    guildRole: 'Storytellers',
    domain: 'Narrativa, lore, cultura y patrimonio',
    glbUrl: '/models/pillar-story.glb',
  },
  'SGX.Showcase': {
    id: 'SGX.Showcase',
    index: '02',
    color: '#00DDFF',
    guildRole: 'Showcasers',
    domain: 'Presentación 3D/XR de productos y lugares',
    glbUrl: '/models/pillar-showcase.glb',
  },
  'SGX.Spark': {
    id: 'SGX.Spark',
    index: '03',
    color: '#B87000',
    guildRole: 'Sparkers',
    domain: 'Interacción, juego, física y simulación',
    glbUrl: '/models/pillar-spark.glb',
  },
  'SGX.Stage': {
    id: 'SGX.Stage',
    index: '04',
    color: '#FDCC0D',
    guildRole: 'Stagers',
    domain: 'Espectáculo en vivo y virtual, visualizers',
    glbUrl: '/models/pillar-stage.glb',
  },
  'SGX.System': {
    id: 'SGX.System',
    index: '05',
    color: '#888888',
    guildRole: 'Systematizers',
    domain: 'Apps, captura, IA y automatización',
    glbUrl: '/models/pillar-system.glb',
  },
  'SGX.Synthesize': {
    id: 'SGX.Synthesize',
    index: '06',
    color: '#FFFFFF',
    guildRole: 'Synthesizers',
    domain: 'Convergencia multi-pilar e I+D espacial',
    glbUrl: '/models/pillar-synthesize.glb',
  },
};

export const SGX_GUILD_RANKS: GuildRankInfo[] = [
  { rank: 1, title: 'APRENDIZ SGX', minXp: 0, pillarColor: '#888888' },
  { rank: 2, title: 'SPARKER TÁCTICO', minXp: 250, pillarColor: '#B87000' },
  { rank: 3, title: 'SHOWCASER ESPACIAL', minXp: 600, pillarColor: '#00DDFF' },
  { rank: 4, title: 'STAGER DE DOMINIO', minXp: 1100, pillarColor: '#FDCC0D' },
  { rank: 5, title: 'STORYTELLER DEL ROOM', minXp: 1750, pillarColor: '#32527B' },
  { rank: 6, title: 'SYSTEMATIZER OPE', minXp: 2500, pillarColor: '#00DDFF' },
  { rank: 7, title: 'SYNTHESIZER KROOM', minXp: 3500, pillarColor: '#FFFFFF' },
  { rank: 8, title: 'CIRUJANO HIGHGINEER', minXp: 5000, pillarColor: '#FDCC0D' },
];

export const INITIAL_MISSIONS: SurgicalMission[] = [
  {
    id: 'm1',
    code: 'OP-01',
    title: 'CORTE EXÓTICO KIKOKU',
    instruction: 'Arrastra la espada Kikoku a través de cualquier Fruta del Diablo o modelo SGX para picarlo en 3D.',
    pillar: 'SGX.Spark',
    xpReward: 300,
    requiredAction: 'AMPUTATE',
    completed: false,
  },
  {
    id: 'm2',
    code: 'OP-02',
    title: 'EXTRACCIÓN DE NÚCLEO MES',
    instruction: 'Extrae el Cubo Reactor de una Fruta o Highbot usando la técnica quirúrgica MES [3].',
    pillar: 'SGX.System',
    xpReward: 400,
    requiredAction: 'MES',
    completed: false,
  },
  {
    id: 'm3',
    code: 'OP-03',
    title: 'PERMUTACIÓN SHAMBLES',
    instruction: 'Fija 2 o más objetivos en el ROOM y ejecuta SHAMBLES [2] para permutar sus coordenadas.',
    pillar: 'SGX.Stage',
    xpReward: 450,
    requiredAction: 'SHAMBLES',
    completed: false,
  },
  {
    id: 'm4',
    code: 'OP-04',
    title: 'DESPERTAR KROOM & SHOCK WILLE',
    instruction: 'Activa KROOM [K] y descarga GAMMA KNIFE [5] o corta con la hoja alargada dorada.',
    pillar: 'SGX.Synthesize',
    xpReward: 600,
    requiredAction: 'GAMMA_KNIFE',
    completed: false,
  },
  {
    id: 'm5',
    code: 'OP-05',
    title: 'MODO BLITZ // SURGEON OF DEATH',
    instruction: 'Activa MODO BLITZ [B] y pica en el aire un objetivo lanzado con Kikoku en tu mano.',
    pillar: 'SGX.Showcase',
    xpReward: 750,
    requiredAction: 'BLITZ_SLICE',
    completed: false,
  },
];
