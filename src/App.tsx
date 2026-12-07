import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import * as THREE from 'three';
import {
  Scissors,
  Repeat,
  HeartPulse,
  ArrowUpCircle,
  Zap,
  ScanLine,
  RotateCcw,
  Volume2,
  VolumeX,
  ChevronDown,
  ChevronUp,
  Crosshair,
  Move,
  Camera,
  Sparkles,
  CheckCircle2,
  Swords,
  Orbit,
  Flame,
  Eye,
  Award,
  Palette,
} from 'lucide-react';
import {
  ArenaPresetId,
  CameraPresetId,
  INITIAL_MISSIONS,
  InteractionMode,
  OpeAbilityId,
  RoomEntityData,
  SgxCharacterLookId,
  SgxImpactPresetId,
  SurgicalMission,
} from './types/room';
import { createArenaEntities } from './three/arenaPresets';
import { SGX_LOOK_CATALOG } from './three/sgxCharacterLooks';
import { OpeRoomEngineBridge, OpeRoomViewport } from './components/OpeRoomViewport';
import { CodexModal } from './components/CodexModal';
import { SgxImpactFrameOverlay, SgxImpactTrigger } from './components/SgxImpactFrameOverlay';
import { SgxPassModal } from './components/SgxPassModal';
import { sgxAudio } from './audio/sgxSoundEngine';
import {
  canSliceEntity,
  computeSlashScore,
  resolveGuildRank,
} from './game/slashEngine';

interface SlashCalloutState {
  id: number;
  text: string;
  sub: string;
  color: string;
}

export function App() {
  const [arenaPreset, setArenaPreset] = useState<ArenaPresetId>('grand_line_sgx');
  const entitiesRef = useRef<RoomEntityData[]>(createArenaEntities('grand_line_sgx'));
  const [entityVersion, setEntityVersion] = useState(1);

  // Core Ope Ope Room & AR Passthrough state
  const [roomActive, setRoomActive] = useState<boolean>(true);
  const [kroomActive, setKroomActive] = useState<boolean>(false);
  const [blitzMode, setBlitzMode] = useState<boolean>(false);
  const [arMode, setArMode] = useState<boolean>(false);
  const [targetIds, setTargetIds] = useState<string[]>(['df-ope', 'df-gomu']);
  const [hoveredEntityId, setHoveredEntityId] = useState<string | null>(null);

  // Surgical Calibration, 3D Depth & Controls (Default to Hand-Locked Kikoku Blade Mode)
  const [cutAngleDeg, setCutAngleDeg] = useState<number>(35);
  const [bladeDepthOffset, setBladeDepthOffset] = useState<number>(0);
  const [depthTelemetry, setDepthTelemetry] = useState<{
    bladeZ: number;
    lockedTargetName: string | null;
  }>({
    bladeZ: 2.0,
    lockedTargetName: 'OPE OPE NO MI',
  });
  const [showCutPreview, setShowCutPreview] = useState<boolean>(true);
  const [interactionMode, setInteractionMode] = useState<InteractionMode>('blade');
  const [characterLook, setCharacterLook] = useState<SgxCharacterLookId>('orig');
  const [cameraPreset, setCameraPreset] = useState<CameraPresetId>('orbital');
  const [liteMode, setLiteMode] = useState<boolean>(false);
  const [audioMuted, setAudioMuted] = useState<boolean>(false);
  const [handTrackingEnabled, setHandTrackingEnabled] = useState<boolean>(false);
  const [handStatus, setHandStatus] = useState<{
    leftTracked: boolean;
    rightTracked: boolean;
    gestureLabel: string;
  }>({
    leftTracked: false,
    rightTracked: false,
    gestureLabel: 'KIKOKU EN MANO // ARRASTRA PARA PICAR',
  });

  // UI & Game Progression State
  const [isDockCollapsed, setIsDockCollapsed] = useState<boolean>(false);
  const [isCodexOpen, setIsCodexOpen] = useState<boolean>(false);
  const [isPassOpen, setIsPassOpen] = useState<boolean>(false);
  const [statusLog, setStatusLog] = useState<string>(
    'KIKOKU EN MANO // LÁSER DE PROFUNDIDAD 3D ACTIVO (RUEDA DEL MOUSE = PROFUNDIDAD Z)'
  );
  const [flashColor, setFlashColor] = useState<string | null>(null);
  const [slashCallout, setSlashCallout] = useState<SlashCalloutState | null>(null);
  const [impactTrigger, setImpactTrigger] = useState<SgxImpactTrigger | null>(null);
  const [xp, setXp] = useState<number>(350);
  const [totalCuts, setTotalCuts] = useState<number>(0);
  const [extractedCores, setExtractedCores] = useState<number>(0);
  const [comboCount, setComboCount] = useState<number>(1);
  const [missions, setMissions] = useState<SurgicalMission[]>(INITIAL_MISSIONS);

  const bridgeRef = useRef<OpeRoomEngineBridge | null>(null);
  const sliceCounterRef = useRef<number>(1);
  const calloutTimerRef = useRef<number | null>(null);
  const comboTimerRef = useRef<number | null>(null);
  const comboRef = useRef<number>(1);
  comboRef.current = comboCount;

  // Current SGX Guild Rank based on XP
  const currentGuildRank = useMemo(() => resolveGuildRank(xp), [xp]);

  const activeMission = useMemo(
    () => missions.find((m) => !m.completed) || missions[missions.length - 1],
    [missions]
  );

  const triggerScreenFlash = useCallback((colorHex: string) => {
    setFlashColor(colorHex);
    window.setTimeout(() => {
      setFlashColor(null);
    }, 260);
  }, []);

  const showSlashCallout = useCallback((text: string, sub: string, color: string) => {
    const id = Date.now() + Math.random();
    setSlashCallout({ id, text, sub, color });
    if (calloutTimerRef.current) {
      window.clearTimeout(calloutTimerRef.current);
    }
    calloutTimerRef.current = window.setTimeout(() => {
      setSlashCallout(null);
    }, 860);
  }, []);

  const triggerSgxImpactBurst = useCallback(
    (preset: SgxImpactPresetId, label: string, accentColor: string = '#FDCC0D') => {
      setImpactTrigger({
        id: Math.floor(performance.now() * 10 + Math.random() * 1000),
        preset,
        accentColor,
        label,
      });
    },
    []
  );

  // Cycle non-destructive 3D Shader Look (`sgx-character-looks` MCP skill)
  const handleCycleCharacterLook = useCallback(() => {
    setCharacterLook((prev) => {
      const idx = SGX_LOOK_CATALOG.findIndex((item) => item.id === prev);
      const nextInfo = SGX_LOOK_CATALOG[(idx + 1) % SGX_LOOK_CATALOG.length];
      sgxAudio.playTargetLock(true);
      setStatusLog(`SHADER 3D SGX: ${nextInfo.label} // ${nextInfo.badge.toUpperCase()}`);
      return nextInfo.id;
    });
  }, []);

  const bumpComboDecay = useCallback((nextCombo: number) => {
    setComboCount(nextCombo);
    comboRef.current = nextCombo;
    if (comboTimerRef.current) {
      window.clearTimeout(comboTimerRef.current);
    }
    comboTimerRef.current = window.setTimeout(() => {
      setComboCount(1);
      comboRef.current = 1;
    }, 5200);
  }, []);

  const awardXpAndCheckMission = useCallback(
    (action: OpeAbilityId | 'TARGET_LOCK' | 'GUILD_DISCOVERY', basePoints: number) => {
      let bonus = 0;
      setMissions((prev) =>
        prev.map((m) => {
          if (!m.completed && m.requiredAction === action) {
            bonus += m.xpReward;
            sgxAudio.playMissionComplete();
            return { ...m, completed: true };
          }
          return m;
        })
      );
      setXp((prev) => prev + basePoints + bonus);
    },
    []
  );

  // Switch Arena Preset
  const handleSelectArenaPreset = useCallback((preset: ArenaPresetId) => {
    setArenaPreset(preset);
    setBlitzMode(false);
    setBladeDepthOffset(0);
    const fresh = createArenaEntities(preset);
    entitiesRef.current = fresh;
    setTargetIds(fresh.slice(0, 2).map((e) => e.id));
    setEntityVersion((v) => v + 1);
    bridgeRef.current?.triggerRipple(0, 0, true);
    sgxAudio.playRoomActivate(false);
    setStatusLog(`ESCENARIO CARGADO: ${preset.toUpperCase().replace(/_/g, ' ')}`);
  }, []);

  // Toggle Target Lock on a 3D entity
  const handleToggleTarget = useCallback(
    (id: string) => {
      const entity = entitiesRef.current.find((e) => e.id === id);
      if (!entity) return;

      if (entity.category === 'guild_artifact') {
        awardXpAndCheckMission('GUILD_DISCOVERY', 150);
      }

      setTargetIds((prev) => {
        const exists = prev.includes(id);
        sgxAudio.playTargetLock(!exists);
        const next = exists ? prev.filter((item) => item !== id) : [...prev, id];
        setStatusLog(
          exists
            ? `BLANCO LIBERADO: ${entity.name}`
            : `BLANCO FIJADO: ${entity.name} (${next.length} ACTIVOS)`
        );
        return next;
      });
    },
    [awardXpAndCheckMission]
  );

  // 1. Toggle ROOM Domain
  const handleToggleRoom = useCallback(
    (forceState?: boolean) => {
      setRoomActive((prev) => {
        const next = forceState !== undefined ? forceState : !prev;
        if (next) {
          sgxAudio.playRoomActivate(kroomActive);
          bridgeRef.current?.triggerRipple(0, 0, kroomActive);
          setStatusLog('ROOM: DOMINIO QUIRÚRGICO DESPLEGADO');
          awardXpAndCheckMission('ROOM', 40);
        } else {
          sgxAudio.playRoomCollapse();
          setKroomActive(false);
          setStatusLog('ROOM: DOMINIO COLAPSADO');
        }
        return next;
      });
    },
    [awardXpAndCheckMission, kroomActive]
  );

  // 2. Toggle Awakened KROOM Mode
  const handleToggleKroom = useCallback(() => {
    if (!roomActive) {
      setRoomActive(true);
    }
    setKroomActive((prev) => {
      const next = !prev;
      sgxAudio.playRoomActivate(next);
      bridgeRef.current?.triggerRipple(0, 0, true);
      triggerScreenFlash('#FDCC0D');
      if (next) {
        showSlashCallout('KROOM // ANESTHESIA', 'HOJA EXTENDIDA + ENERGÍA DORADA', '#FDCC0D');
        triggerSgxImpactBurst('rayo-sgx', 'KROOM // RAYO SGX', '#FDCC0D');
      }
      setStatusLog(
        next
          ? 'KROOM DESPERTAR: KIKOKU ALARGADA CON REVESTIMIENTO DE PLASMA DORADO'
          : 'KROOM DESACTIVADO // RETORNO A ROOM ESTÁNDAR'
      );
      return next;
    });
  }, [roomActive, showSlashCallout, triggerScreenFlash, triggerSgxImpactBurst]);

  // Toggle Full-Screen AR Passthrough Mode [V]
  const handleToggleArMode = useCallback(() => {
    setArMode((prev) => {
      const next = !prev;
      if (next) {
        setHandTrackingEnabled(true);
        setInteractionMode('blade');
        sgxAudio.playScan();
        showSlashCallout(
          'MODO AR // PASSTHROUGH XR',
          'DOMINIO OPE OPE SUPERPUESTO EN TU ESPACIO CON PROFUNDIDAD 3D',
          '#00DDFF'
        );
        setStatusLog(
          'MODO AR ACTIVO: CÁMARA PASSTHROUGH + PROFUNDIDAD LIDAR 3D + KIKOKU EN MANO'
        );
      } else {
        setStatusLog('MODO LABORATORIO SGX RESTAURADO');
      }
      return next;
    });
  }, [showSlashCallout]);

  // Adjust manual 3D Blade Depth Offset (via mouse wheel in Blade Mode or HUD slider)
  const handleAdjustBladeDepth = useCallback((deltaZ: number) => {
    setBladeDepthOffset((prev) => {
      const next = Number(THREE.MathUtils.clamp(prev + deltaZ, -4.5, 4.5).toFixed(1));
      return next;
    });
  }, []);

  // Core Exotic Multi-Axis Slice Function (Zero-Recompile 60 FPS Architecture)
  const sliceSingleEntity = useCallback(
    (
      entityId: string,
      worldNormal: THREE.Vector3,
      isBlitzTarget: boolean = false,
      silentIfBlocked: boolean = false
    ): boolean => {
      if (!roomActive) {
        if (!silentIfBlocked) {
          setStatusLog('ALERTA: ACTIVA EL DOMINIO ROOM ANTES DE CORTAR');
        }
        return false;
      }

      const nowSec = performance.now() / 1000;
      const target = entitiesRef.current.find((e) => e.id === entityId);
      if (!target || !canSliceEntity(target, nowSec)) {
        return false;
      }

      const cutNormalWorld = worldNormal.clone().normalize();
      if (cutNormalWorld.lengthSq() < 0.01) {
        cutNormalWorld.set(0, 1, 0);
      }

      const invQuat = target.rot.clone().invert();
      const localNormal = cutNormalWorld.clone().applyQuaternion(invQuat).normalize();
      const localPlane = new THREE.Plane(localNormal, 0);
      const inversePlane = new THREE.Plane(localNormal.clone().negate(), 0);

      const prevPlanesA = target.cutPlanesLocal.map((p) => p.clone());
      const prevPlanesB = target.cutPlanesLocal.map((p) => p.clone());
      const nextDepth = target.sliceDepth + 1;

      // Update original half
      target.state = 'halved';
      target.sliceDepth = nextDepth;
      target.lastSlicedAt = nowSec;
      target.structuralIntegrity = Math.max(20, Math.round(target.structuralIntegrity * 0.52));
      target.cutPlanesLocal = [...prevPlanesA, localPlane];

      const pushMag = isBlitzTarget ? 3.8 : 2.35;
      const initialSep = isBlitzTarget ? 0.42 : 0.35;
      const sepVec = cutNormalWorld.clone().multiplyScalar(initialSep);
      target.pos.sub(sepVec);
      target.velocity.addScaledVector(cutNormalWorld, -pushMag);
      if (isBlitzTarget) {
        target.velocity.y += 1.4;
      }

      // Spawn clean complementary fragment marked with isFragment: true for automatic lifecycle pruning
      const fragIndex = sliceCounterRef.current++;
      const fragId = `${target.id}_s${fragIndex}`;
      const fragPos = target.pos.clone().addScaledVector(cutNormalWorld, initialSep * 2.1);
      const fragVel = target.velocity.clone().addScaledVector(cutNormalWorld, pushMag * 2.15);

      const newFrag: RoomEntityData = {
        ...target,
        id: fragId,
        name: `${target.name.replace(/\s*\[[A-Z0-9-]+\]$/, '')} [S-${fragIndex}]`,
        pos: fragPos,
        targetPos: fragPos.clone(),
        velocity: fragVel,
        rot: target.rot.clone(),
        targetRot: target.rot.clone(),
        hitRadius: Math.max(0.95, target.hitRadius * 0.86),
        cutPlanesLocal: [...prevPlanesB, inversePlane],
        sliceDepth: nextDepth,
        lastSlicedAt: nowSec,
        teleportKey: 0,
        isFragment: true,
        bornAt: nowSec,
      };
      entitiesRef.current.push(newFrag);

      // Strict cap on total active entities (10 max) so multi-cutting high-poly Devil Fruits stays locked at 60 FPS!
      while (entitiesRef.current.length > 10) {
        const blitzIdx = entitiesRef.current.findIndex((e) => e.isBlitzTarget);
        if (blitzIdx !== -1) {
          entitiesRef.current.splice(blitzIdx, 1);
          continue;
        }
        const oldestFragIdx = entitiesRef.current.findIndex((e) => e.isFragment);
        if (oldestFragIdx !== -1) {
          entitiesRef.current.splice(oldestFragIdx, 1);
          continue;
        }
        break;
      }

      bridgeRef.current?.triggerSlashEffect(
        target.pos.clone().add(sepVec),
        cutNormalWorld,
        target.color,
        kroomActive
      );
      bridgeRef.current?.triggerRipple(target.pos.x, target.pos.z, kroomActive);

      const { nextCombo, xpAward, callout } = computeSlashScore(
        comboRef.current,
        kroomActive,
        isBlitzTarget
      );
      bumpComboDecay(nextCombo);
      sgxAudio.playExoticSlash(nextCombo, kroomActive);

      awardXpAndCheckMission('AMPUTATE', xpAward);
      if (isBlitzTarget) {
        awardXpAndCheckMission('BLITZ_SLICE', 0);
      }
      if (kroomActive) {
        awardXpAndCheckMission('GAMMA_KNIFE', 0);
      }

      const depthLabel = nextDepth >= 2 ? 'CUARTOS ESPACIALES' : 'CORTE LIMPIO';
      showSlashCallout(
        `${callout} ×${nextCombo}`,
        `${target.name} // ${depthLabel} (+${xpAward} XP)`,
        kroomActive ? '#FDCC0D' : '#00DDFF'
      );

      if (kroomActive || nextCombo >= 4) {
        triggerScreenFlash(kroomActive ? '#FDCC0D' : '#00DDFF');
        triggerSgxImpactBurst(
          kroomActive ? 'rayo-sgx' : 'engranajes',
          `${callout} ×${nextCombo}`,
          kroomActive ? '#FDCC0D' : '#00DDFF'
        );
      }

      setTotalCuts((c) => c + 1);
      setEntityVersion((v) => v + 1);
      setStatusLog(
        `${callout}: ${target.name} SECCIONADO (${depthLabel}) · COMBO ×${nextCombo} (+${xpAward} XP)`
      );
      return true;
    },
    [
      awardXpAndCheckMission,
      bumpComboDecay,
      kroomActive,
      roomActive,
      showSlashCallout,
      triggerScreenFlash,
      triggerSgxImpactBurst,
    ]
  );

  const handleDirectBladeSlice = useCallback(
    (entityId: string, worldNormal: THREE.Vector3, isBlitzTarget: boolean) => {
      sliceSingleEntity(entityId, worldNormal, isBlitzTarget, true);
    },
    [sliceSingleEntity]
  );

  // 3. AMPUTATE Button / [1] Shortcut
  const handleAmputate = useCallback(
    (customNormal?: THREE.Vector3) => {
      if (!roomActive) {
        setStatusLog('ALERTA: ACTIVA EL DOMINIO ROOM ANTES DE EJECUTAR AMPUTATE');
        return;
      }

      const nowSec = performance.now() / 1000;
      const sliceablePool = entitiesRef.current.filter((e) => canSliceEntity(e, nowSec));
      const lockedSliceable = sliceablePool.filter((e) => targetIds.includes(e.id));
      const activeTargets =
        lockedSliceable.length > 0
          ? lockedSliceable.map((e) => e.id)
          : sliceablePool.slice(0, 1).map((e) => e.id);

      const rad = THREE.MathUtils.degToRad(cutAngleDeg);
      const cutNormalWorld =
        customNormal?.clone().normalize() ||
        new THREE.Vector3(-Math.sin(rad), Math.cos(rad), 0).normalize();

      let slicedCount = 0;
      activeTargets.forEach((tId) => {
        if (sliceSingleEntity(tId, cutNormalWorld, false, true)) {
          slicedCount++;
        }
      });

      if (slicedCount === 0) {
        setStatusLog('AMPUTATE: TODOS LOS OBJETIVOS YA ESTÁN EN CUARTOS — PULSA [R] PARA RECONSTRUIR');
      }
    },
    [cutAngleDeg, roomActive, sliceSingleEntity, targetIds]
  );

  // 4. SHAMBLES (Spatial Coordinate Permutation)
  const handleShambles = useCallback(() => {
    if (!roomActive) {
      setStatusLog('ALERTA: ACTIVA EL DOMINIO ROOM PARA PERMUTAR CON SHAMBLES');
      return;
    }

    let pool = entitiesRef.current.filter((e) => targetIds.includes(e.id));
    if (pool.length < 2 && entitiesRef.current.length >= 2) {
      pool = entitiesRef.current.slice(0, 2);
    }

    if (pool.length < 2) {
      setStatusLog('SHAMBLES: SE REQUIEREN AL MENOS 2 ENTIDADES EN EL ROOM');
      return;
    }

    const firstPos = pool[0].pos.clone();
    for (let i = 0; i < pool.length; i++) {
      const current = pool[i];
      const next = i === pool.length - 1 ? { pos: firstPos } : pool[i + 1];

      bridgeRef.current?.triggerLightningEffect(
        current.pos,
        next.pos,
        kroomActive ? '#FDCC0D' : '#00DDFF'
      );
      bridgeRef.current?.triggerRipple(current.pos.x, current.pos.z, false);

      current.pos.copy(next.pos);
      current.targetPos.copy(next.pos);
      current.velocity.set(0, 0, 0);
      current.teleportKey = (current.teleportKey || 0) + 1;
    }

    sgxAudio.playShambles();
    triggerScreenFlash('#00DDFF');
    triggerSgxImpactBurst('red-hex', 'SHAMBLES // WARP', '#00DDFF');
    showSlashCallout('SHAMBLES', `PERMUTACIÓN ESPACIAL ×${pool.length}`, '#00DDFF');
    awardXpAndCheckMission('SHAMBLES', pool.length * 75);
    setStatusLog(`SHAMBLES: PERMUTACIÓN ESPACIAL COMPLETADA ENTRE ${pool.length} OBJETIVOS`);
  }, [awardXpAndCheckMission, kroomActive, roomActive, showSlashCallout, targetIds, triggerScreenFlash, triggerSgxImpactBurst]);

  // 5. MES (Scalpel / Reactor Heart Cube Extraction)
  const handleMes = useCallback(() => {
    if (!roomActive) {
      setStatusLog('ALERTA: ACTIVA EL DOMINIO ROOM ANTES DE EJECUTAR MES');
      return;
    }

    const activeTargets =
      targetIds.length > 0
        ? targetIds
        : entitiesRef.current
            .filter((e) => !e.isHeartless && e.category !== 'heart_cube')
            .slice(0, 1)
            .map((e) => e.id);

    let extractedCount = 0;
    activeTargets.forEach((tId, idx) => {
      const target = entitiesRef.current.find(
        (e) => e.id === tId && e.category !== 'heart_cube' && !e.isHeartless
      );
      if (target) {
        target.isHeartless = true;
        target.state = 'extracted';
        const heartId = `${target.id}_heart`;

        if (!entitiesRef.current.some((e) => e.id === heartId)) {
          const heartPos = target.pos
            .clone()
            .add(new THREE.Vector3((idx - 0.5) * 1.4, 1.35, 1.8));
          entitiesRef.current.push({
            id: heartId,
            name: `NÚCLEO // ${target.name}`,
            subtitle: 'Cubo Reactor Extraído (MES)',
            category: 'heart_cube',
            subtype: 'heart_cube',
            pillar: target.pillar,
            pos: heartPos,
            targetPos: heartPos.clone(),
            velocity: new THREE.Vector3(),
            rot: new THREE.Quaternion(),
            targetRot: new THREE.Quaternion(),
            scale: 1.0,
            hitRadius: 1.1,
            color: target.color,
            accentColor: '#00DDFF',
            state: 'extracted',
            isHeartless: false,
            isScanned: true,
            isLevitating: true,
            cutPlanesLocal: [],
            sliceDepth: 0,
            lastSlicedAt: 0,
            teleportKey: 0,
            shockTimestamp: 0,
            structuralIntegrity: 100,
            massKg: 12.0,
          });
          bridgeRef.current?.triggerRipple(heartPos.x, heartPos.z, true);
          extractedCount++;
        }
      }
    });

    if (extractedCount > 0) {
      sgxAudio.playMes();
      setExtractedCores((c) => c + extractedCount);
      setEntityVersion((v) => v + 1);
      triggerSgxImpactBurst('reactor', 'MES // NÚCLEO EXTRAÍDO', '#00DDFF');
      showSlashCallout('MES // ESCALPELO', `${extractedCount} CUBO(S) REACTOR EXTRAÍDOS`, '#00DDFF');
      awardXpAndCheckMission('MES', extractedCount * 110);
      setStatusLog(`MES: ${extractedCount} NÚCLEO(S) REACTOR EXTRAÍDOS EN CUBO DE CONTENCIÓN`);
    } else {
      setStatusLog('MES: EL OBJETIVO YA TIENE SU NÚCLEO EXTRAÍDO');
    }
  }, [awardXpAndCheckMission, roomActive, showSlashCallout, targetIds, triggerSgxImpactBurst]);

  // 6. TAKT (Gravitational Levitation Spires)
  const handleTakt = useCallback(() => {
    if (!roomActive) {
      setStatusLog('ALERTA: ACTIVA EL DOMINIO ROOM PARA LEVITACIÓN TAKT');
      return;
    }

    const pool =
      targetIds.length > 0
        ? entitiesRef.current.filter((e) => targetIds.includes(e.id))
        : entitiesRef.current;

    let levitated = 0;
    pool.forEach((ent, i) => {
      ent.isLevitating = !ent.isLevitating;
      ent.velocity.set(0, 0, 0);
      if (ent.isLevitating) {
        ent.pos.y = 2.6 + (i % 3) * 0.9;
        levitated++;
      } else {
        ent.pos.y = 0.6;
      }
      bridgeRef.current?.triggerRipple(ent.pos.x, ent.pos.z, false);
    });

    sgxAudio.playTakt();
    setEntityVersion((v) => v + 1);
    awardXpAndCheckMission('TAKT', 70);
    setStatusLog(
      levitated > 0
        ? `TAKT: ${levitated} ENTIDADES SUSPENDIDAS EN CAMPO ANTI-GRAVEDAD`
        : 'TAKT: GRAVEDAD ESTÁNDAR RESTAURADA'
    );
  }, [awardXpAndCheckMission, roomActive, targetIds]);

  // 7. GAMMA KNIFE & COUNTER SHOCK
  const handleGammaKnife = useCallback(() => {
    if (!roomActive) {
      setStatusLog('ALERTA: ACTIVA EL DOMINIO ROOM PARA DESCARGAR GAMMA KNIFE');
      return;
    }

    const pool =
      targetIds.length > 0
        ? entitiesRef.current.filter((e) => targetIds.includes(e.id))
        : entitiesRef.current.slice(0, 2);

    const origin = new THREE.Vector3(0, 4.5, 6);
    pool.forEach((ent) => {
      ent.shockTimestamp = performance.now() / 1000;
      ent.structuralIntegrity = Math.max(10, ent.structuralIntegrity - 35);
      bridgeRef.current?.triggerLightningEffect(origin, ent.pos, '#00DDFF');
      bridgeRef.current?.triggerLightningEffect(
        ent.pos.clone().add(new THREE.Vector3(-2, 2, 0)),
        ent.pos.clone().add(new THREE.Vector3(2, -2, 0)),
        '#FDCC0D'
      );
      bridgeRef.current?.triggerSlashEffect(ent.pos, new THREE.Vector3(0, 1, 0), ent.color, true);
      bridgeRef.current?.triggerRipple(ent.pos.x, ent.pos.z, true);
    });

    sgxAudio.playGammaKnife();
    triggerScreenFlash('#FDCC0D');
    triggerSgxImpactBurst('rayo-sgx', 'GAMMA KNIFE // DESCARGA', '#FDCC0D');
    showSlashCallout('GAMMA KNIFE', `DESCARGA INTERNA SOBRE ${pool.length} BLANCO(S)`, '#FDCC0D');
    awardXpAndCheckMission('GAMMA_KNIFE', pool.length * 125);
    setStatusLog(
      `GAMMA KNIFE: DESCARGA DE ALTA FRECUENCIA EJECUTADA SOBRE ${pool.length} OBJETIVO(S)`
    );
  }, [awardXpAndCheckMission, roomActive, showSlashCallout, targetIds, triggerScreenFlash, triggerSgxImpactBurst]);

  // 8. SCAN (360° Diagnostic Laser Curtain)
  const handleScan = useCallback(() => {
    sgxAudio.playScan();
    bridgeRef.current?.triggerScanWave();
    triggerSgxImpactBurst('lock-on', 'SCAN // TELEMETRÍA 360°', '#00DDFF');
    entitiesRef.current.forEach((ent) => {
      ent.isScanned = true;
    });
    const allIds = entitiesRef.current.map((e) => e.id);
    setTargetIds(allIds);
    setEntityVersion((v) => v + 1);
    awardXpAndCheckMission('SCAN', 60);
    setStatusLog(
      `SCAN: CORTINA DE TELEMETRÍA COMPLETADA // ${allIds.length} ENTIDADES ANALIZADAS Y FIJADAS`
    );
  }, [awardXpAndCheckMission, triggerSgxImpactBurst]);

  // 9. Toggle BLITZ Mode
  const handleToggleBlitz = useCallback(() => {
    setBlitzMode((prev) => {
      const next = !prev;
      if (next) {
        if (!roomActive) setRoomActive(true);
        setInteractionMode('blade');
        sgxAudio.playRoomActivate(true);
        bridgeRef.current?.triggerRipple(0, 0, true);
        showSlashCallout(
          'MODO BLITZ // ACTIVADO',
          'PICA FRUTAS Y MODELOS SGX EN EL AIRE CON KIKOKU',
          '#FDCC0D'
        );
        setStatusLog('MODO BLITZ ACTIVO: OLEADA AÉREA DE FRUTAS DEL DIABLO Y MODELOS SGX');
      } else {
        setStatusLog('MODO BLITZ DETENIDO // LABORATORIO QUIRÚRGICO ESTABLE');
      }
      return next;
    });
  }, [roomActive, showSlashCallout]);

  // 10. Re-Assemble / Reset Current Arena
  const handleResetArena = useCallback(() => {
    setBlitzMode(false);
    setBladeDepthOffset(0);
    const fresh = createArenaEntities(arenaPreset);
    entitiesRef.current = fresh;
    setTargetIds(fresh.slice(0, 2).map((e) => e.id));
    setEntityVersion((v) => v + 1);
    sgxAudio.playRoomActivate(false);
    bridgeRef.current?.triggerRipple(0, 0, true);
    setStatusLog('RE-ENSAMBLAJE COMPLETO: GEOMETRÍAS Y NÚCLEOS RESTAURADOS AL 100%');
  }, [arenaPreset]);

  // MediaPipe Hand Gesture Callback
  const handleHandGestureCommand = useCallback(
    (
      cmd: 'ROOM_ON' | 'ROOM_OFF' | 'KROOM_TOGGLE' | 'AMPUTATE' | 'MES' | 'SHAMBLES',
      palmNormal?: THREE.Vector3
    ) => {
      if (cmd === 'ROOM_ON') handleToggleRoom(true);
      else if (cmd === 'ROOM_OFF') handleToggleRoom(false);
      else if (cmd === 'KROOM_TOGGLE') handleToggleKroom();
      else if (cmd === 'AMPUTATE') handleAmputate(palmNormal);
      else if (cmd === 'MES') handleMes();
      else if (cmd === 'SHAMBLES') handleShambles();
    },
    [handleAmputate, handleMes, handleShambles, handleToggleKroom, handleToggleRoom]
  );

  // Global Keyboard Shortcuts
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.target instanceof HTMLInputElement || e.target instanceof HTMLTextAreaElement) return;
      if (e.code === 'Space') {
        e.preventDefault();
        handleToggleRoom();
      } else if (e.key === '1') {
        handleAmputate();
      } else if (e.key === '2') {
        handleShambles();
      } else if (e.key === '3') {
        handleMes();
      } else if (e.key === '4') {
        handleTakt();
      } else if (e.key === '5') {
        handleGammaKnife();
      } else if (e.key === '6') {
        handleScan();
      } else if (e.key === 'k' || e.key === 'K') {
        handleToggleKroom();
      } else if (e.key === 'b' || e.key === 'B') {
        handleToggleBlitz();
      } else if (e.key === 'v' || e.key === 'V') {
        handleToggleArMode();
      } else if (e.key === 'e' || e.key === 'E') {
        setInteractionMode('blade');
        setStatusLog('MODO ESPADA KIKOKU: ARRASTRA SOBRE CUALQUIER MODELO PARA PICAR EN 3D');
      } else if (e.key === 'o' || e.key === 'O') {
        setInteractionMode('orbit');
        setStatusLog('MODO ÓRBITA 360°: ARRASTRA PARA ROTAR CÁMARA, CLIC PARA FIJAR BLANCO');
      } else if (e.key === 'm' || e.key === 'M') {
        setInteractionMode('telekinesis');
        setStatusLog('MODO MOVER 3D: ARRASTRA CUALQUIER FRUTA O MODELO SGX POR EL ROOM');
      } else if (e.key === 'l' || e.key === 'L') {
        handleCycleCharacterLook();
      } else if (e.key === 'p' || e.key === 'P') {
        setIsPassOpen((prev) => !prev);
      } else if (e.key === 'Escape') {
        setIsPassOpen(false);
        setIsCodexOpen(false);
      } else if (e.key === 'r' || e.key === 'R') {
        handleResetArena();
      } else if (e.key === 'h' || e.key === 'H') {
        setIsDockCollapsed((prev) => !prev);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [
    handleAmputate,
    handleCycleCharacterLook,
    handleGammaKnife,
    handleMes,
    handleResetArena,
    handleScan,
    handleShambles,
    handleTakt,
    handleToggleArMode,
    handleToggleBlitz,
    handleToggleKroom,
    handleToggleRoom,
  ]);

  const inspectedEntity = useMemo(() => {
    if (hoveredEntityId) {
      return entitiesRef.current.find((e) => e.id === hoveredEntityId) || null;
    }
    if (targetIds.length > 0) {
      return entitiesRef.current.find((e) => e.id === targetIds[0]) || null;
    }
    return entitiesRef.current[0] || null;
  }, [hoveredEntityId, targetIds, entityVersion]);

  const entityCount = entitiesRef.current.length;

  const activeLookInfo = useMemo(
    () => SGX_LOOK_CATALOG.find((item) => item.id === characterLook) || SGX_LOOK_CATALOG[0],
    [characterLook]
  );

  return (
    <div
      data-state={roomActive ? (kroomActive ? 'kroom' : 'room') : 'idle'}
      data-arena={arenaPreset}
      data-interaction-mode={interactionMode}
      data-look={characterLook}
      data-ar={arMode ? 'on' : 'off'}
      data-blitz={blitzMode ? 'on' : 'off'}
      data-blade-z={depthTelemetry.bladeZ}
      data-entity-count={entityCount}
      data-xp={xp}
      data-combo={comboCount}
      className="relative w-full h-screen overflow-hidden bg-[#050505] text-white select-none"
    >
      {/* 12-16 FPS Spatialgineers Impact Frame Burst Overlay (`sgx-impact-frames` skill) */}
      <SgxImpactFrameOverlay trigger={impactTrigger} />

      {/* Screen Flash Overlay */}
      {flashColor && (
        <div
          className="fixed inset-0 z-30 pointer-events-none sgx-flash-overlay"
          style={{ backgroundColor: flashColor }}
        />
      )}

      {/* Kinetic Anime Slash Callout */}
      {slashCallout && (
        <div
          key={slashCallout.id}
          className="fixed top-24 left-1/2 -translate-x-1/2 z-20 pointer-events-none text-center px-6 py-2 bg-[#050505]/85 border-l-4 border-r-4"
          style={{ borderColor: slashCallout.color }}
        >
          <div
            className="sgx-type-title-md tracking-widest uppercase"
            style={{
              color: slashCallout.color,
              textShadow: `0 0 18px ${slashCallout.color}`,
            }}
          >
            {slashCallout.text}
          </div>
          <div className="sgx-type-telemetry text-[11px] text-white mt-0.5">
            {slashCallout.sub}
          </div>
        </div>
      )}

      {/* =====================================================================
          1. TOP BAR CONTRACT (3 Zones: 1-line Brand · 5 Concise Nav Links · AR / Hand Action)
         ===================================================================== */}
      <header className="fixed top-0 inset-x-0 z-20 flex items-center justify-between gap-6 px-5 py-3 bg-[#050505]/90 border-b border-[#32527B]/60">
        {/* Zone 1: Single text element Brand Wordmark */}
        <a
          href="#top"
          onClick={(e) => {
            e.preventDefault();
            handleSelectArenaPreset('grand_line_sgx');
          }}
          className="sgx-type-title-sm tracking-wider text-white whitespace-nowrap shrink-0"
        >
          SGX ROOM // OPE OPE ENGINE
        </a>

        {/* Zone 2: 5 concise single-line navigation links */}
        <nav className="hidden md:flex items-center gap-6 text-xs font-semibold uppercase tracking-wider text-[#888888]">
          <button
            onClick={() => handleSelectArenaPreset('grand_line_sgx')}
            className={`hover:text-white transition-colors whitespace-nowrap shrink-0 cursor-pointer pb-0.5 ${
              arenaPreset === 'grand_line_sgx'
                ? 'text-[#FDCC0D] border-b border-[#FDCC0D]'
                : ''
            }`}
          >
            Lab Grand Line
          </button>
          <button
            onClick={() => handleSelectArenaPreset('devil_fruits')}
            className={`hover:text-white transition-colors whitespace-nowrap shrink-0 cursor-pointer pb-0.5 ${
              arenaPreset === 'devil_fruits'
                ? 'text-[#FDCC0D] border-b border-[#FDCC0D]'
                : ''
            }`}
          >
            Frutas del Diablo
          </button>
          <button
            onClick={() => handleSelectArenaPreset('six_pillars')}
            className={`hover:text-white transition-colors whitespace-nowrap shrink-0 cursor-pointer pb-0.5 ${
              arenaPreset === 'six_pillars'
                ? 'text-[#FDCC0D] border-b border-[#FDCC0D]'
                : ''
            }`}
          >
            6 Pilares SGX
          </button>
          <button
            onClick={() => handleSelectArenaPreset('highbot_squad')}
            className={`hover:text-white transition-colors whitespace-nowrap shrink-0 cursor-pointer pb-0.5 ${
              arenaPreset === 'highbot_squad'
                ? 'text-[#FDCC0D] border-b border-[#FDCC0D]'
                : ''
            }`}
          >
            Trofeos Guild Hall
          </button>
          <button
            onClick={() => setIsCodexOpen(true)}
            className="hover:text-[#00DDFF] transition-colors whitespace-nowrap shrink-0 cursor-pointer pb-0.5"
          >
            Códice & Summit
          </button>
        </nav>

        {/* Zone 3: Primary Spatial AR / SGX Pass / Camera Action */}
        <div className="flex items-center gap-2 shrink-0">
          <button
            onClick={() => setIsPassOpen(true)}
            className="sgx-btn sgx-btn--sm whitespace-nowrap shrink-0"
            data-testid="open-sgx-pass-btn"
          >
            <Award className="w-3.5 h-3.5" />
            SGX PASS [P]
          </button>

          <button
            onClick={handleToggleArMode}
            className={`sgx-btn sgx-btn--sm whitespace-nowrap shrink-0 ${
              arMode ? 'is-active' : 'sgx-btn--cyan'
            }`}
          >
            <Eye className="w-3.5 h-3.5" />
            {arMode ? 'MODO AR: ACTIVO [V]' : 'MODO AR [V]'}
          </button>

          <button
            onClick={() => {
              setHandTrackingEnabled((prev) => {
                const next = !prev;
                if (next) setInteractionMode('blade');
                setStatusLog(
                  next
                    ? 'CÁMARA IA ACTIVA // KIKOKU SE FIJA A TU MANO DERECHA PARA PICAR EN EL AIRE'
                    : 'MODO ESPADA CON MOUSE ACTIVO // ARRASTRA PARA CORTAR EN 3D'
                );
                return next;
              });
            }}
            className={`sgx-btn sgx-btn--sm whitespace-nowrap shrink-0 ${
              handTrackingEnabled ? 'is-active' : 'sgx-btn--ghost'
            }`}
          >
            <Camera className="w-3.5 h-3.5" />
            {handTrackingEnabled ? 'MANO IA: ON' : 'MANO IA'}
          </button>
        </div>
      </header>

      {/* =====================================================================
          2. SLIM TOP TELEMETRY STRIP (Includes Live 3D Blade Depth & Target Lock)
         ===================================================================== */}
      <div className="fixed top-14 left-5 z-10 pointer-events-none flex flex-wrap items-center gap-3 text-xs bg-[#050505]/85 border border-[#32527B]/50 px-3.5 py-2">
        <span
          className={`sgx-led ${
            !roomActive
              ? 'sgx-led--off'
              : kroomActive || blitzMode || arMode
              ? 'sgx-led--action'
              : ''
          }`}
        />
        <span className="sgx-type-telemetry text-[#00DDFF]">
          {arMode ? 'AR XR: ACTIVO' : roomActive ? (kroomActive ? 'KROOM: DESPERTAR' : 'ROOM: ACTIVO') : 'ROOM: INACTIVO'}
        </span>
        <span aria-hidden="true" className="text-[#888888]">
          ·
        </span>
        <span className="sgx-type-telemetry text-[#FDCC0D]">
          Z-DEPTH: {depthTelemetry.bladeZ >= 0 ? `+${depthTelemetry.bladeZ}` : depthTelemetry.bladeZ}m
          {depthTelemetry.lockedTargetName ? ` [LOCK: ${depthTelemetry.lockedTargetName}]` : ''}
        </span>
        <span aria-hidden="true" className="text-[#888888]">
          ·
        </span>
        <span className="sgx-type-telemetry text-white">
          ENTIDADES: {entityCount}
        </span>
        <span aria-hidden="true" className="text-[#888888]">
          ·
        </span>
        <span className="sgx-type-telemetry text-[#FDCC0D]">
          {currentGuildRank.title} ({xp} XP · ×{comboCount})
        </span>
        <span aria-hidden="true" className="text-[#888888] hidden xl:inline">
          ·
        </span>
        <span className="sgx-type-telemetry text-[#d6d6d6] hidden xl:inline max-w-[320px] truncate">
          {statusLog}
        </span>
      </div>

      {/* =====================================================================
          3. 100% UNOBSTRUCTED 3D / AR VIEWPORT
         ===================================================================== */}
      <main className="w-full h-full">
        <OpeRoomViewport
          entitiesRef={entitiesRef}
          entityVersion={entityVersion}
          roomActive={roomActive}
          kroomActive={kroomActive}
          blitzMode={blitzMode}
          arMode={arMode}
          liteMode={liteMode}
          characterLook={characterLook}
          cutAngleDeg={cutAngleDeg}
          bladeDepthOffset={bladeDepthOffset}
          showCutPreview={showCutPreview}
          interactionMode={interactionMode}
          handTrackingEnabled={handTrackingEnabled}
          targetIds={targetIds}
          onToggleTarget={handleToggleTarget}
          onHoverEntity={setHoveredEntityId}
          onSliceEntityDirect={handleDirectBladeSlice}
          onBlitzWaveSpawned={() => setEntityVersion((v) => v + 1)}
          onFragmentPruned={() => setEntityVersion((v) => v + 1)}
          onAdjustBladeDepth={handleAdjustBladeDepth}
          onDepthTelemetryChange={setDepthTelemetry}
          onHandGestureCommand={handleHandGestureCommand}
          onHandStatusChange={setHandStatus}
          bridgeRef={bridgeRef}
        />
      </main>

      {/* =====================================================================
          4. UNIFIED COLLAPSIBLE BOTTOM CONTROL DOCK
         ===================================================================== */}
      <section
        aria-label="Consola Quirúrgica Ope Ope"
        className="fixed bottom-4 left-1/2 -translate-x-1/2 z-20 w-[min(1060px,96vw)] transition-transform duration-200"
      >
        {/* Mission Strip + Collapse Handle */}
        <div className="flex items-center justify-between gap-2 mb-1.5 px-1">
          <div className="flex items-center gap-2 bg-[#050505]/90 border border-[#32527B]/60 px-3 py-1 text-xs min-w-0">
            <CheckCircle2 className="w-3.5 h-3.5 text-[#FDCC0D] shrink-0" />
            <span className="sgx-type-telemetry text-[#FDCC0D] shrink-0">
              {activeMission.code}:
            </span>
            <span className="sgx-type-hud text-white truncate max-w-[320px] sm:max-w-[560px]">
              {activeMission.instruction}
            </span>
          </div>

          <button
            onClick={() => setIsDockCollapsed((prev) => !prev)}
            className="sgx-btn sgx-btn--sm sgx-btn--ghost whitespace-nowrap shrink-0"
          >
            {isDockCollapsed ? (
              <>
                <ChevronUp className="w-3.5 h-3.5" /> MOSTRAR CONTROLES [H]
              </>
            ) : (
              <>
                <ChevronDown className="w-3.5 h-3.5" /> MODO ZEN [H]
              </>
            )}
          </button>
        </div>

        {/* Main Hardware Console Dock */}
        {!isDockCollapsed && (
          <div className="sgx-panel sgx-panel--solid p-3.5 space-y-3">
            {/* Row 1: Inspected Target Telemetry + Hand Tracking Status + Camera Presets */}
            <div className="flex flex-wrap lg:flex-nowrap items-center justify-between gap-3 pb-2.5 border-b border-[#333333]">
              <div className="flex items-center gap-2 text-xs min-w-0">
                <span className="sgx-type-hud text-[#888888] shrink-0">BLANCO:</span>
                {inspectedEntity ? (
                  <>
                    <span className="sgx-type-hud font-bold text-white whitespace-nowrap shrink-0">
                      {inspectedEntity.name}
                    </span>
                    <span aria-hidden="true" className="text-[#888888] shrink-0">
                      ·
                    </span>
                    <span className="sgx-type-telemetry text-[#00DDFF] truncate max-w-[230px]">
                      {inspectedEntity.subtitle}
                    </span>
                    <span aria-hidden="true" className="text-[#888888] shrink-0">
                      ·
                    </span>
                    <span className="sgx-type-telemetry text-[#FDCC0D] whitespace-nowrap shrink-0">
                      Z:{inspectedEntity.pos.z >= 0 ? `+${inspectedEntity.pos.z.toFixed(1)}` : inspectedEntity.pos.z.toFixed(1)}m · CORTES {inspectedEntity.sliceDepth}/2
                    </span>
                  </>
                ) : (
                  <span className="sgx-type-telemetry text-[#888888] truncate">
                    ARRASTRA KIKOKU SOBRE UNA FRUTA O MODELO SGX
                  </span>
                )}
              </div>

              {(handTrackingEnabled || arMode) && (
                <div className="flex items-center gap-2 text-xs shrink-0">
                  <span
                    className={`sgx-led ${
                      handStatus.leftTracked || handStatus.rightTracked || arMode
                        ? 'sgx-led--action'
                        : 'sgx-led--off'
                    }`}
                  />
                  <span className="sgx-type-telemetry text-[#00DDFF]">
                    {handStatus.gestureLabel}
                  </span>
                </div>
              )}

              {/* Camera View Presets */}
              <div className="flex items-center gap-1.5 shrink-0">
                {(
                  [
                    { id: 'orbital', label: 'ORBITAL' },
                    { id: 'surgeon', label: 'CIRUJANO' },
                    { id: 'tactical_top', label: 'CENITAL' },
                    { id: 'kroom_close', label: 'KROOM' },
                  ] as { id: CameraPresetId; label: string }[]
                ).map((cam) => (
                  <button
                    key={cam.id}
                    onClick={() => {
                      setCameraPreset(cam.id);
                      bridgeRef.current?.setCameraPreset(cam.id);
                    }}
                    className={`sgx-btn sgx-btn--sm ${
                      cameraPreset === cam.id ? 'is-active' : 'sgx-btn--ghost'
                    }`}
                  >
                    {cam.label}
                  </button>
                ))}
              </div>
            </div>

            {/* Row 2: Ope Ope no Mi Primary Surgical Switches */}
            <div className="grid grid-cols-2 sm:grid-cols-5 lg:grid-cols-10 gap-1.5">
              <button
                onClick={() => handleToggleRoom()}
                className={`sgx-btn sgx-btn--sm sgx-btn--cyan ${
                  roomActive ? 'is-active' : ''
                }`}
              >
                <Crosshair className="w-3.5 h-3.5" />
                {roomActive ? 'ROOM: ON' : 'ROOM'}
              </button>

              <button
                onClick={handleToggleKroom}
                className={`sgx-btn sgx-btn--sm ${kroomActive ? 'is-active' : ''}`}
              >
                <Sparkles className="w-3.5 h-3.5" />
                KROOM [K]
              </button>

              <button
                onClick={() => handleAmputate()}
                disabled={!roomActive}
                className="sgx-btn sgx-btn--sm"
              >
                <Scissors className="w-3.5 h-3.5" />
                AMPUTATE [1]
              </button>

              <button
                onClick={handleShambles}
                disabled={!roomActive}
                className="sgx-btn sgx-btn--sm sgx-btn--cyan"
              >
                <Repeat className="w-3.5 h-3.5" />
                SHAMBLES [2]
              </button>

              <button
                onClick={handleMes}
                disabled={!roomActive}
                className="sgx-btn sgx-btn--sm"
              >
                <HeartPulse className="w-3.5 h-3.5" />
                MES [3]
              </button>

              <button
                onClick={handleTakt}
                disabled={!roomActive}
                className="sgx-btn sgx-btn--sm sgx-btn--cyan"
              >
                <ArrowUpCircle className="w-3.5 h-3.5" />
                TAKT [4]
              </button>

              <button
                onClick={handleGammaKnife}
                disabled={!roomActive}
                className="sgx-btn sgx-btn--sm"
              >
                <Zap className="w-3.5 h-3.5" />
                GAMMA [5]
              </button>

              <button
                onClick={handleScan}
                className="sgx-btn sgx-btn--sm sgx-btn--ground"
              >
                <ScanLine className="w-3.5 h-3.5" />
                SCAN [6]
              </button>

              <button
                onClick={handleToggleBlitz}
                className={`sgx-btn sgx-btn--sm ${blitzMode ? 'is-active' : ''}`}
              >
                <Flame className="w-3.5 h-3.5" />
                {blitzMode ? 'BLITZ: ON' : 'BLITZ [B]'}
              </button>

              <button
                onClick={handleToggleArMode}
                className={`sgx-btn sgx-btn--sm sgx-btn--cyan ${arMode ? 'is-active' : ''}`}
              >
                <Eye className="w-3.5 h-3.5" />
                {arMode ? 'AR: ON' : 'AR [V]'}
              </button>
            </div>

            {/* Row 3: Hand Mode Selector (ESPADA / ÓRBITA / MOVER), 3D Depth Slider, Cut Angle & Utilities */}
            <div className="flex flex-wrap lg:flex-nowrap items-center justify-between gap-2.5 pt-2 border-t border-[#333333]">
              {/* Tactile 3-Way Hand Mode Selector */}
              <div className="flex items-center gap-1 shrink-0">
                <button
                  onClick={() => {
                    setInteractionMode('blade');
                    setStatusLog(
                      'MODO ESPADA KIKOKU: ARRASTRA PARA CORTAR EN 3D (RUEDA MOUSE = PROFUNDIDAD Z)'
                    );
                  }}
                  className={`sgx-btn sgx-btn--sm ${
                    interactionMode === 'blade' ? 'is-active' : 'sgx-btn--ghost'
                  }`}
                >
                  <Swords className="w-3.5 h-3.5" />
                  ESPADA [E]
                </button>
                <button
                  onClick={() => {
                    setInteractionMode('orbit');
                    setStatusLog('MODO ÓRBITA 360°: ROTA CÁMARA O HAZ CLIC PARA FIJAR BLANCO');
                  }}
                  className={`sgx-btn sgx-btn--sm ${
                    interactionMode === 'orbit' ? 'sgx-btn--cyan is-active' : 'sgx-btn--ghost'
                  }`}
                >
                  <Orbit className="w-3.5 h-3.5" />
                  ÓRBITA [O]
                </button>
                <button
                  onClick={() => {
                    setInteractionMode('telekinesis');
                    setStatusLog('MODO MOVER 3D: ARRASTRA ENTIDADES LIBREMENTE CON TELEQUINESIS');
                  }}
                  className={`sgx-btn sgx-btn--sm ${
                    interactionMode === 'telekinesis'
                      ? 'sgx-btn--cyan is-active'
                      : 'sgx-btn--ghost'
                  }`}
                >
                  <Move className="w-3.5 h-3.5" />
                  MOVER [M]
                </button>
              </div>

              {/* 3D Blade Z-Depth Slider (plus auto-depth ray lock) */}
              <div className="flex items-center gap-1.5 w-[168px] shrink-0">
                <span className="sgx-type-caption text-[#888888] whitespace-nowrap">
                  PROF. Z:
                </span>
                <input
                  type="range"
                  min={-4.0}
                  max={4.0}
                  step={0.2}
                  value={bladeDepthOffset}
                  onChange={(e) => setBladeDepthOffset(Number(e.target.value))}
                  className="sgx-range"
                  aria-label="Offset de profundidad 3D de la espada"
                />
                <span className="sgx-type-telemetry text-[#FDCC0D] w-10 text-right shrink-0">
                  {bladeDepthOffset >= 0 ? `+${bladeDepthOffset.toFixed(1)}` : bladeDepthOffset.toFixed(1)}m
                </span>
              </div>

              {/* Surgical Cut Plane Angle Slider */}
              <div className="flex items-center gap-1.5 w-[155px] shrink-0">
                <span className="sgx-type-caption text-[#888888] whitespace-nowrap">
                  CORTE:
                </span>
                <input
                  type="range"
                  min={0}
                  max={180}
                  value={cutAngleDeg}
                  onChange={(e) => setCutAngleDeg(Number(e.target.value))}
                  className="sgx-range"
                  aria-label="Ángulo de corte Amputate"
                />
                <span className="sgx-type-telemetry text-[#00DDFF] w-8 text-right shrink-0">
                  {cutAngleDeg}°
                </span>
              </div>

              {/* Utility Buttons (Look Shader Switcher, Laser, Lite, Audio, Reset) */}
              <div className="flex items-center gap-1.5 shrink-0">
                <button
                  onClick={handleCycleCharacterLook}
                  className={`sgx-btn sgx-btn--sm ${
                    characterLook !== 'orig' ? 'is-active' : 'sgx-btn--cyan'
                  }`}
                  data-testid="cycle-look-btn"
                  title="Cambiar shader 3D (Original, Toon SGX, Holograma, Cromo, Blueprint, Arcilla)"
                >
                  <Palette className="w-3.5 h-3.5" />
                  LOOK: {activeLookInfo.label} [L]
                </button>

                <button
                  onClick={() => setShowCutPreview((p) => !p)}
                  className={`sgx-btn sgx-btn--sm ${
                    showCutPreview ? 'sgx-btn--cyan is-active' : 'sgx-btn--ghost'
                  }`}
                >
                  LÁSER
                </button>

                <button
                  onClick={() => setLiteMode((p) => !p)}
                  className={`sgx-btn sgx-btn--sm ${
                    liteMode ? 'is-active' : 'sgx-btn--ghost'
                  }`}
                >
                  {liteMode ? 'LIGERO: ON' : 'LIGERO'}
                </button>

                <button
                  onClick={() => {
                    setAudioMuted((prev) => {
                      const next = !prev;
                      sgxAudio.muted = next;
                      return next;
                    });
                  }}
                  className="sgx-btn sgx-btn--sm sgx-btn--ghost"
                  aria-label="Alternar sonido"
                >
                  {audioMuted ? (
                    <VolumeX className="w-3.5 h-3.5 text-[#888888]" />
                  ) : (
                    <Volume2 className="w-3.5 h-3.5 text-[#00DDFF]" />
                  )}
                </button>

                <button
                  onClick={handleResetArena}
                  className="sgx-btn sgx-btn--sm sgx-btn--ground"
                >
                  <RotateCcw className="w-3.5 h-3.5" />
                  RECONSTRUIR [R]
                </button>
              </div>
            </div>
          </div>
        )}
      </section>

      {/* =====================================================================
          5. SGX CODEX & OPERATIONS MANUAL MODAL
         ===================================================================== */}
      <CodexModal
        isOpen={isCodexOpen}
        onClose={() => setIsCodexOpen(false)}
        currentXp={xp}
        onSelectPreset={handleSelectArenaPreset}
      />

      {/* =====================================================================
          6. HIGHBOT SGX PASS & 6-PILLAR HOLO CARD MODAL (`highbot-sgx-pass` skill)
         ===================================================================== */}
      <SgxPassModal
        isOpen={isPassOpen}
        onClose={() => setIsPassOpen(false)}
        xp={xp}
        totalCuts={totalCuts}
        extractedCores={extractedCores}
        missions={missions}
      />
    </div>
  );
}

export default App;
