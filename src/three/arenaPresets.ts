import * as THREE from 'three';
import { ArenaPresetId, PillarId, RoomEntityData, SGX_PILLARS } from '../types/room';

// Official One Piece Devil Fruit GLBs
export const DEVIL_FRUIT_GLBS = {
  gomu: 'https://static.wixstatic.com/3d/fe81a7_671d80a702e24ca28b2b3b3fe936de2f.glb',
  ope: 'https://static.wixstatic.com/3d/fe81a7_25ae6c9870b849de9299c8752be38376.glb',
  mera: 'https://static.wixstatic.com/3d/fe81a7_b0f4340e6ae6485fa974813fa445c6e6.glb',
};

function makeEntity(
  partial: Omit<
    RoomEntityData,
    | 'targetPos'
    | 'velocity'
    | 'rot'
    | 'targetRot'
    | 'hitRadius'
    | 'state'
    | 'isHeartless'
    | 'isScanned'
    | 'isLevitating'
    | 'cutPlanesLocal'
    | 'sliceDepth'
    | 'lastSlicedAt'
    | 'teleportKey'
    | 'shockTimestamp'
    | 'structuralIntegrity'
  > & { hitRadius?: number; velocity?: THREE.Vector3 }
): RoomEntityData {
  return {
    ...partial,
    targetPos: partial.pos.clone(),
    velocity: partial.velocity ? partial.velocity.clone() : new THREE.Vector3(),
    rot: new THREE.Quaternion(),
    targetRot: new THREE.Quaternion(),
    hitRadius: partial.hitRadius ?? 2.05,
    state: 'intact',
    isHeartless: false,
    isScanned: false,
    isLevitating: false,
    cutPlanesLocal: [],
    sliceDepth: 0,
    lastSlicedAt: -10,
    teleportKey: 0,
    shockTimestamp: 0,
    structuralIntegrity: 100,
  };
}

const BRAND_PILLAR_ORDER: PillarId[] = [
  'SGX.Story',
  'SGX.Showcase',
  'SGX.Spark',
  'SGX.Stage',
  'SGX.System',
  'SGX.Synthesize',
];

export function createArenaEntities(preset: ArenaPresetId): RoomEntityData[] {
  // 1. FRUTAS DEL DIABLO + PILAR SYNTHESIZE (Guild Hall Trophy)
  if (preset === 'devil_fruits') {
    return [
      makeEntity({
        id: 'df-gomu',
        name: 'GOMU GOMU NO MI',
        subtitle: 'Paramecia // Modelo Nika',
        category: 'devil_fruit',
        subtype: 'gomu',
        pillar: 'SGX.Spark',
        glbUrl: DEVIL_FRUIT_GLBS.gomu,
        pos: new THREE.Vector3(-6.2, 0.5, -0.4),
        scale: 2.35,
        color: '#8755FF',
        accentColor: '#00DDFF',
        massKg: 42.5,
      }),
      makeEntity({
        id: 'df-ope',
        name: 'OPE OPE NO MI',
        subtitle: 'Fruta Suprema // Dominio Quirúrgico',
        category: 'devil_fruit',
        subtype: 'ope',
        pillar: 'SGX.Showcase',
        glbUrl: DEVIL_FRUIT_GLBS.ope,
        pos: new THREE.Vector3(0, 0.8, 2.0),
        scale: 3.1,
        color: '#FF0055',
        accentColor: '#FDCC0D',
        massKg: 50.0,
      }),
      makeEntity({
        id: 'df-mera',
        name: 'MERA MERA NO MI',
        subtitle: 'Logia // Llama Termo-Espacial',
        category: 'devil_fruit',
        subtype: 'mera',
        pillar: 'SGX.Stage',
        glbUrl: DEVIL_FRUIT_GLBS.mera,
        pos: new THREE.Vector3(6.2, 0.5, -0.4),
        scale: 2.5,
        color: '#FF6600',
        accentColor: '#FDCC0D',
        massKg: 38.0,
      }),
      makeEntity({
        id: 'pillar-synthesize-apex',
        name: 'SGX.SYNTHESIZE // PILAR 06',
        subtitle: '06 // Synthesizers · Acabado Guild Hall',
        category: 'sgx_pillar',
        subtype: 'SGX.Synthesize',
        pillar: 'SGX.Synthesize',
        glbUrl: SGX_PILLARS['SGX.Synthesize'].glbUrl,
        pos: new THREE.Vector3(0, 3.8, -2.8),
        scale: 2.45,
        color: '#FFFFFF',
        accentColor: '#FDCC0D',
        massKg: 120.0,
      }),
    ];
  }

  // 2. LOS 6 PILARES DEL GUILD HALL (Orden Oficial de Marca + Ope Ope no Mi Central)
  if (preset === 'six_pillars') {
    const entities: RoomEntityData[] = BRAND_PILLAR_ORDER.map((key, idx) => {
      const info = SGX_PILLARS[key];
      const angle = (idx / BRAND_PILLAR_ORDER.length) * Math.PI * 2;
      const radius = 7.4;
      return makeEntity({
        id: `pillar-${info.index}`,
        name: `${info.id.toUpperCase()} // ${info.index}`,
        subtitle: `${info.guildRole} · Guild Hall Finish`,
        category: 'sgx_pillar',
        subtype: key,
        pillar: key,
        glbUrl: info.glbUrl,
        pos: new THREE.Vector3(Math.cos(angle) * radius, 0.7, Math.sin(angle) * 3.4),
        scale: 2.5,
        color: info.color,
        accentColor: key === 'SGX.Stage' ? '#00DDFF' : '#FDCC0D',
        massKg: 85.0 + idx * 10,
      });
    });

    entities.push(
      makeEntity({
        id: 'df-ope-center',
        name: 'OPE OPE NO MI // CORE',
        subtitle: 'Centro Quirúrgico del Guild Hall',
        category: 'devil_fruit',
        subtype: 'ope',
        pillar: 'SGX.Showcase',
        glbUrl: DEVIL_FRUIT_GLBS.ope,
        pos: new THREE.Vector3(0, 0.8, 1.5),
        scale: 3.1,
        color: '#FF0055',
        accentColor: '#00DDFF',
        massKg: 95.0,
      })
    );

    return entities;
  }

  // 3. FORMACIÓN GUILD HALL (6 Pilares en Hilera Oficial + Ope Ope & Mera Mera)
  if (preset === 'highbot_squad') {
    return BRAND_PILLAR_ORDER.map((key, idx) => {
      const info = SGX_PILLARS[key];
      const x = (idx - 2.5) * 3.1;
      const z = idx % 2 === 0 ? 1.2 : -1.8;
      const y = idx % 2 === 0 ? 0.4 : 1.9;
      return makeEntity({
        id: `hall-pillar-${info.index}`,
        name: `${info.id.toUpperCase()} // ${info.index}`,
        subtitle: `${info.guildRole} · Trofeo Guild Hall`,
        category: 'sgx_pillar',
        subtype: key,
        pillar: key,
        glbUrl: info.glbUrl,
        pos: new THREE.Vector3(x, y, z),
        scale: 2.55,
        color: info.color,
        accentColor: '#FDCC0D',
        massKg: 95.0,
      });
    });
  }

  // 4. Default: 'grand_line_sgx' — Las 3 Frutas del Diablo + 3 Pilares del Guild Hall en 3 capas Z
  return [
    makeEntity({
      id: 'df-gomu',
      name: 'GOMU GOMU NO MI',
      subtitle: 'Paramecia // Elasticidad Cinética',
      category: 'devil_fruit',
      subtype: 'gomu',
      pillar: 'SGX.Spark',
      glbUrl: DEVIL_FRUIT_GLBS.gomu,
      pos: new THREE.Vector3(-6.4, 0.3, 0.4),
      scale: 2.35,
      color: '#8844FF',
      accentColor: '#00DDFF',
      massKg: 42.5,
    }),
    makeEntity({
      id: 'df-ope',
      name: 'OPE OPE NO MI',
      subtitle: 'Fruta Suprema // Control Quirúrgico Total',
      category: 'devil_fruit',
      subtype: 'ope',
      pillar: 'SGX.Showcase',
      glbUrl: DEVIL_FRUIT_GLBS.ope,
      pos: new THREE.Vector3(0, 0.7, 2.0),
      scale: 3.1,
      color: '#FF0055',
      accentColor: '#FDCC0D',
      massKg: 50.0,
    }),
    makeEntity({
      id: 'df-mera',
      name: 'MERA MERA NO MI',
      subtitle: 'Logia // Ignición de Plasma',
      category: 'devil_fruit',
      subtype: 'mera',
      pillar: 'SGX.Stage',
      glbUrl: DEVIL_FRUIT_GLBS.mera,
      pos: new THREE.Vector3(6.4, 0.3, 0.4),
      scale: 2.5,
      color: '#FF5500',
      accentColor: '#FDCC0D',
      massKg: 38.0,
    }),
    makeEntity({
      id: 'pillar-showcase-main',
      name: 'SGX.SHOWCASE // PILAR 02',
      subtitle: '02 // Showcasers · Acabado Guild Hall',
      category: 'sgx_pillar',
      subtype: 'SGX.Showcase',
      pillar: 'SGX.Showcase',
      glbUrl: SGX_PILLARS['SGX.Showcase'].glbUrl,
      pos: new THREE.Vector3(-4.2, 1.8, -2.5),
      scale: 2.5,
      color: '#00DDFF',
      accentColor: '#FDCC0D',
      massKg: 115.0,
    }),
    makeEntity({
      id: 'pillar-stage-main',
      name: 'SGX.STAGE // PILAR 04',
      subtitle: '04 // Stagers · Acabado Guild Hall',
      category: 'sgx_pillar',
      subtype: 'SGX.Stage',
      pillar: 'SGX.Stage',
      glbUrl: SGX_PILLARS['SGX.Stage'].glbUrl,
      pos: new THREE.Vector3(4.2, 1.8, -2.5),
      scale: 2.5,
      color: '#FDCC0D',
      accentColor: '#00DDFF',
      massKg: 110.0,
    }),
    makeEntity({
      id: 'pillar-spark-apex',
      name: 'SGX.SPARK // PILAR 03',
      subtitle: '03 // Sparkers · Acabado Guild Hall',
      category: 'sgx_pillar',
      subtype: 'SGX.Spark',
      pillar: 'SGX.Spark',
      glbUrl: SGX_PILLARS['SGX.Spark'].glbUrl,
      pos: new THREE.Vector3(0, 4.3, -3.2),
      scale: 2.45,
      color: '#B87000',
      accentColor: '#FDCC0D',
      massKg: 125.0,
    }),
  ];
}

// Blitz Mode Spawner — launches ONLY Devil Fruits & Guild Hall SGX Pillars in anti-gravity arcs!
let blitzCounter = 0;

export function spawnBlitzWaveEntity(nowSec: number): RoomEntityData {
  blitzCounter++;
  const pool: Array<{
    name: string;
    subtitle: string;
    category: 'devil_fruit' | 'sgx_pillar';
    subtype: string;
    pillar: PillarId;
    glbUrl: string;
    color: string;
    accentColor: string;
    scale: number;
  }> = [
    {
      name: 'OPE OPE NO MI',
      subtitle: 'BLITZ // FRUTA SUPREMA',
      category: 'devil_fruit',
      subtype: 'ope',
      pillar: 'SGX.Showcase',
      glbUrl: DEVIL_FRUIT_GLBS.ope,
      color: '#FF0055',
      accentColor: '#FDCC0D',
      scale: 2.6,
    },
    {
      name: 'SGX.STAGE // PILAR 04',
      subtitle: 'BLITZ // TROFEO GUILD HALL',
      category: 'sgx_pillar',
      subtype: 'SGX.Stage',
      pillar: 'SGX.Stage',
      glbUrl: SGX_PILLARS['SGX.Stage'].glbUrl,
      color: '#FDCC0D',
      accentColor: '#00DDFF',
      scale: 2.35,
    },
    {
      name: 'MERA MERA NO MI',
      subtitle: 'BLITZ // LOGIA DE PLASMA',
      category: 'devil_fruit',
      subtype: 'mera',
      pillar: 'SGX.Stage',
      glbUrl: DEVIL_FRUIT_GLBS.mera,
      color: '#FF5500',
      accentColor: '#FDCC0D',
      scale: 2.3,
    },
    {
      name: 'SGX.SHOWCASE // PILAR 02',
      subtitle: 'BLITZ // TROFEO GUILD HALL',
      category: 'sgx_pillar',
      subtype: 'SGX.Showcase',
      pillar: 'SGX.Showcase',
      glbUrl: SGX_PILLARS['SGX.Showcase'].glbUrl,
      color: '#00DDFF',
      accentColor: '#FDCC0D',
      scale: 2.35,
    },
    {
      name: 'SGX.SPARK // PILAR 03',
      subtitle: 'BLITZ // TROFEO GUILD HALL',
      category: 'sgx_pillar',
      subtype: 'SGX.Spark',
      pillar: 'SGX.Spark',
      glbUrl: SGX_PILLARS['SGX.Spark'].glbUrl,
      color: '#B87000',
      accentColor: '#FDCC0D',
      scale: 2.35,
    },
    {
      name: 'SGX.SYNTHESIZE // PILAR 06',
      subtitle: 'BLITZ // TROFEO GUILD HALL',
      category: 'sgx_pillar',
      subtype: 'SGX.Synthesize',
      pillar: 'SGX.Synthesize',
      glbUrl: SGX_PILLARS['SGX.Synthesize'].glbUrl,
      color: '#FFFFFF',
      accentColor: '#00DDFF',
      scale: 2.35,
    },
  ];

  const choice = pool[blitzCounter % pool.length];
  const spawnX = (Math.random() - 0.5) * 11;
  const vx = -spawnX * 0.28 + (Math.random() - 0.5) * 1.6;
  const vy = 7.4 + Math.random() * 2.2;

  return {
    ...makeEntity({
      id: `blitz-${blitzCounter}`,
      name: choice.name,
      subtitle: choice.subtitle,
      category: choice.category,
      subtype: choice.subtype,
      pillar: choice.pillar,
      glbUrl: choice.glbUrl,
      pos: new THREE.Vector3(spawnX, -4.6, (Math.random() - 0.5) * 2.5),
      velocity: new THREE.Vector3(vx, vy, 0),
      scale: choice.scale,
      hitRadius: 2.3,
      color: choice.color,
      accentColor: choice.accentColor,
      massKg: 45,
    }),
    isBlitzTarget: true,
    bornAt: nowSec,
  };
}
