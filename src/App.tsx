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
  Swords,
  Flame,
  Eye,
  EyeOff,
  Palette,
  HelpCircle,
  SlidersHorizontal,
} from 'lucide-react';
import {
  ArenaPresetId,
  CameraPresetId,
  InteractionMode,
  OpeAbilityId,
  RoomEntityData,
  SgxCharacterLookId,
  SgxImpactPresetId,
} from './types/room';
import { createArenaEntities } from './three/arenaPresets';
import { SGX_LOOK_CATALOG } from './three/sgxCharacterLooks';
import { OpeRoomEngineBridge, OpeRoomViewport } from './components/OpeRoomViewport';
import { CodexModal } from './components/CodexModal';
import { SgxImpactFrameOverlay, SgxImpactTrigger } from './components/SgxImpactFrameOverlay';
import { QuickTutorialModal } from './components/QuickTutorialModal';
import { sgxAudio } from './audio/sgxSoundEngine';
import {
  canSliceEntity,
  computeSlashScore,
} from './game/slashEngine';

const TUTORIAL_STORAGE_KEY = 'sgx_room_tutorial_seen_v1';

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
  const handleHoverEntity = useCallback((_id: string | null) => {}, []);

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
    gestureLabel: '',
  });

  // UI & Game Progression State
  const [isFirstVisitTutorial] = useState<boolean>(() => {
    try {
      return window.localStorage.getItem(TUTORIAL_STORAGE_KEY) !== '1';
    } catch {
      return true;
    }
  });
  const [isTutorialOpen, setIsTutorialOpen] = useState<boolean>(isFirstVisitTutorial);
  const [isMoreOpen, setIsMoreOpen] = useState<boolean>(false);
  const [isDockCollapsed, setIsDockCollapsed] = useState<boolean>(false);
  const [isCodexOpen, setIsCodexOpen] = useState<boolean>(false);
  const [, setStatusLog] = useState<string>('');
  const [flashColor, setFlashColor] = useState<string | null>(null);
  const [slashCallout, setSlashCallout] = useState<SlashCalloutState | null>(null);
  const [impactTrigger, setImpactTrigger] = useState<SgxImpactTrigger | null>(null);
  const [xp, setXp] = useState<number>(350);
  const [comboCount, setComboCount] = useState<number>(1);

  const bridgeRef = useRef<OpeRoomEngineBridge | null>(null);
  const sliceCounterRef = useRef<number>(1);
  const calloutTimerRef = useRef<number | null>(null);
  const comboTimerRef = useRef<number | null>(null);
  const comboRef = useRef<number>(1);
  comboRef.current = comboCount;

  const handleCloseTutorial = useCallback((dontShowAgain: boolean) => {
    setIsTutorialOpen(false);
    if (dontShowAgain) {
      try {
        window.localStorage.setItem(TUTORIAL_STORAGE_KEY, '1');
      } catch {
        // Ignore storage error
      }
    }
  }, []);

  const handleEnableHandTrackingFromTutorial = useCallback(
    (dontShowAgain: boolean) => {
      setHandTrackingEnabled(true);
      setInteractionMode('blade');
      handleCloseTutorial(dontShowAgain);
    },
    [handleCloseTutorial]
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
    (_action: OpeAbilityId | 'TARGET_LOCK' | 'GUILD_DISCOVERY', basePoints: number) => {
      setXp((prev) => prev + basePoints);
    },
    []
  );

  // Switch Arena Preset
  const handleSelectArenaPreset = useCallback((preset: ArenaPresetId) => {
    setArenaPreset(preset);
    setBlitzMode(false);
    setBladeDepthOffset(0);
    setCameraPreset('orbital');
    const fresh = createArenaEntities(preset);
    entitiesRef.current = fresh;
    setTargetIds(fresh.slice(0, 2).map((e) => e.id));
    setEntityVersion((v) => v + 1);
    bridgeRef.current?.setCameraPreset('orbital');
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
  const handleMes = useCallback(
    (specificEntityId?: string) => {
      if (!roomActive) {
        setStatusLog('ALERTA: ACTIVA EL DOMINIO ROOM ANTES DE EJECUTAR MES');
        return;
      }

      const activeTargets =
        typeof specificEntityId === 'string' && specificEntityId
          ? [specificEntityId]
          : targetIds.length > 0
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
        setEntityVersion((v) => v + 1);
        triggerSgxImpactBurst('reactor', 'MES // NÚCLEO EXTRAÍDO', '#00DDFF');
        showSlashCallout('MES // ESCALPELO', `${extractedCount} CUBO(S) REACTOR EXTRAÍDOS`, '#00DDFF');
        awardXpAndCheckMission('MES', extractedCount * 110);
        setStatusLog(`MES: ${extractedCount} NÚCLEO(S) REACTOR EXTRAÍDOS EN CUBO DE CONTENCIÓN`);
      } else {
        setStatusLog('MES: EL OBJETIVO YA TIENE SU NÚCLEO EXTRAÍDO');
      }
    },
    [awardXpAndCheckMission, roomActive, showSlashCallout, targetIds, triggerSgxImpactBurst]
  );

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

  // 10. Re-Assemble / Reset Current Arena & Camera View
  const handleResetArena = useCallback(() => {
    setBlitzMode(false);
    setBladeDepthOffset(0);
    setCameraPreset('orbital');
    const fresh = createArenaEntities(arenaPreset);
    entitiesRef.current = fresh;
    setTargetIds(fresh.slice(0, 2).map((e) => e.id));
    setEntityVersion((v) => v + 1);
    sgxAudio.playRoomActivate(false);
    bridgeRef.current?.setCameraPreset('orbital');
    bridgeRef.current?.triggerRipple(0, 0, true);
    setStatusLog('RE-ENSAMBLAJE COMPLETO: GEOMETRÍAS, CÁMARA Y NÚCLEOS RESTAURADOS AL 100%');
  }, [arenaPreset]);

  // MediaPipe Hand & Mobile Multi-Touch AR Gesture Callback
  const handleHandGestureCommand = useCallback(
    (
      cmd:
        | 'ROOM_ON'
        | 'ROOM_OFF'
        | 'ROOM_TOGGLE'
        | 'KROOM_TOGGLE'
        | 'AMPUTATE'
        | 'MES'
        | 'SHAMBLES'
        | 'GAMMA_KNIFE',
      palmNormal?: THREE.Vector3,
      targetEntityId?: string
    ) => {
      if (cmd === 'ROOM_ON') handleToggleRoom(true);
      else if (cmd === 'ROOM_OFF') handleToggleRoom(false);
      else if (cmd === 'ROOM_TOGGLE') handleToggleRoom();
      else if (cmd === 'KROOM_TOGGLE') handleToggleKroom();
      else if (cmd === 'AMPUTATE') handleAmputate(palmNormal);
      else if (cmd === 'MES') handleMes(targetEntityId);
      else if (cmd === 'SHAMBLES') handleShambles();
      else if (cmd === 'GAMMA_KNIFE') handleGammaKnife();
    },
    [
      handleAmputate,
      handleGammaKnife,
      handleMes,
      handleShambles,
      handleToggleKroom,
      handleToggleRoom,
    ]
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
      } else if (e.key === '?' || e.key === 't' || e.key === 'T') {
        setIsTutorialOpen((prev) => !prev);
      } else if (e.key === 'Escape') {
        setIsTutorialOpen(false);
        setIsCodexOpen(false);
        setIsMoreOpen(false);
      } else if (e.key === 'r' || e.key === 'R') {
        handleResetArena();
      } else if (e.key === 'h' || e.key === 'H') {
        setIsDockCollapsed((prev) => !prev);
        setIsMoreOpen(false);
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
      className="relative w-full h-[100dvh] overflow-hidden bg-[#050505] text-white select-none"
    >
      {/* Impact Frame Burst Overlay */}
      <SgxImpactFrameOverlay trigger={impactTrigger} />

      {/* Screen Flash Overlay */}
      {flashColor && (
        <div
          className="fixed inset-0 z-30 pointer-events-none sgx-flash-overlay"
          style={{ backgroundColor: flashColor }}
        />
      )}

      {/* Kinetic Slash Callout */}
      {slashCallout && (
        <div
          key={slashCallout.id}
          className="fixed top-14 sm:top-16 left-1/2 -translate-x-1/2 z-20 pointer-events-none text-center px-3.5 py-1 sm:px-5 sm:py-1.5 bg-[#050505]/90 border-x-2 max-w-[92vw]"
          style={{ borderColor: slashCallout.color }}
        >
          <div
            className="sgx-type-title-sm text-xs sm:text-sm tracking-widest uppercase truncate"
            style={{
              color: slashCallout.color,
              textShadow: `0 0 14px ${slashCallout.color}`,
            }}
          >
            {slashCallout.text}
          </div>
          <div className="sgx-type-telemetry text-[10px] sm:text-[11px] text-white mt-0.5 truncate">
            {slashCallout.sub}
          </div>
        </div>
      )}

      {/* =====================================================================
          1. COMPACT 3-ZONE SGX TOP HEADER (Fits 375px Mobile & 1440px Desktop)
         ===================================================================== */}
      <header className="fixed top-0 inset-x-0 z-20 h-11 sm:h-12 flex items-center justify-between gap-2 sm:gap-6 px-2.5 sm:px-5 bg-[#050505]/90 border-b border-[#32527B]/55">
        {/* Zone 1: Brand Wordmark */}
        <a
          href="#top"
          onClick={(e) => {
            e.preventDefault();
            handleSelectArenaPreset('grand_line_sgx');
          }}
          className="flex items-center gap-2 sgx-type-title-sm text-xs sm:text-sm tracking-wider text-white whitespace-nowrap shrink-0"
        >
          <img
            src="/brand/sgx-gear.svg"
            alt=""
            referrerPolicy="no-referrer"
            className="w-4 h-4 sm:w-5 sm:h-5 object-contain shrink-0"
          />
          <span>SGX Room</span>
        </a>

        {/* Zone 2: Clean Scene Presets (Desktop) */}
        <nav className="hidden md:flex items-center gap-6 text-xs font-semibold tracking-wide text-[#888888]">
          <button
            onClick={() => handleSelectArenaPreset('grand_line_sgx')}
            className={`hover:text-white transition-colors whitespace-nowrap shrink-0 cursor-pointer pb-0.5 ${
              arenaPreset === 'grand_line_sgx' ? 'text-[#FDCC0D] border-b border-[#FDCC0D]' : ''
            }`}
          >
            Escenario
          </button>
          <button
            onClick={() => handleSelectArenaPreset('devil_fruits')}
            className={`hover:text-white transition-colors whitespace-nowrap shrink-0 cursor-pointer pb-0.5 ${
              arenaPreset === 'devil_fruits' ? 'text-[#FDCC0D] border-b border-[#FDCC0D]' : ''
            }`}
          >
            Frutas del Diablo
          </button>
          <button
            onClick={() => handleSelectArenaPreset('six_pillars')}
            className={`hover:text-white transition-colors whitespace-nowrap shrink-0 cursor-pointer pb-0.5 ${
              arenaPreset === 'six_pillars' ? 'text-[#FDCC0D] border-b border-[#FDCC0D]' : ''
            }`}
          >
            6 Pilares SGX
          </button>
          <button
            onClick={() => setIsCodexOpen(true)}
            className="hover:text-[#00DDFF] transition-colors whitespace-nowrap shrink-0 cursor-pointer pb-0.5"
          >
            Códice
          </button>
        </nav>

        {/* Zone 3: Tutorial + Camera Hand Tracking + AR */}
        <div className="flex items-center gap-1.5 sm:gap-2 shrink-0">
          <button
            onClick={() => setIsTutorialOpen(true)}
            className="sgx-btn sgx-btn--xs sm:sgx-btn--sm sgx-btn--ghost whitespace-nowrap shrink-0"
            data-testid="open-tutorial-btn"
            title="Abrir guía rápida de gestos y controles [?]"
          >
            <HelpCircle className="w-3.5 h-3.5" />
            <span>Gestos</span>
          </button>

          <button
            onClick={() => {
              setHandTrackingEnabled((prev) => {
                const next = !prev;
                if (next) setInteractionMode('blade');
                return next;
              });
            }}
            className={`sgx-btn sgx-btn--xs sm:sgx-btn--sm whitespace-nowrap shrink-0 ${
              handTrackingEnabled ? 'is-active' : 'sgx-btn--ghost'
            }`}
            title="Activar espada en mano con cámara IA"
          >
            <Camera className="w-3.5 h-3.5" />
            <span className="sm:hidden">{handTrackingEnabled ? 'IA: ON' : 'Mano IA'}</span>
            <span className="hidden sm:inline">
              {handTrackingEnabled ? 'Mano IA: ON' : 'Mano IA'}
            </span>
          </button>

          <button
            onClick={handleToggleArMode}
            className={`sgx-btn sgx-btn--xs sm:sgx-btn--sm whitespace-nowrap shrink-0 ${
              arMode ? 'is-active' : 'sgx-btn--cyan'
            }`}
            title="Modo Realidad Aumentada [V]"
          >
            <Eye className="w-3.5 h-3.5" />
            <span className="sm:hidden">{arMode ? 'AR: ON' : 'AR'}</span>
            <span className="hidden sm:inline">{arMode ? 'AR: ON' : 'Modo AR'}</span>
          </button>
        </div>
      </header>

      {/* =====================================================================
          2. MINIMAL CONTEXTUAL BADGE (Combo / Active Touch or AR Hand Gesture)
         ===================================================================== */}
      {(comboCount > 1 || Boolean(handStatus.gestureLabel) || handTrackingEnabled || arMode) && (
        <div
          data-testid="active-gesture-badge"
          className="fixed top-12 sm:top-14 left-2.5 sm:left-5 z-10 pointer-events-none flex items-center gap-2.5 px-2.5 py-1 bg-[#050505]/85 border border-[#32527B]/50 text-[11px] sm:text-xs max-w-[calc(100vw-20px)]"
        >
          {(Boolean(handStatus.gestureLabel) || handTrackingEnabled || arMode) && (
            <span className="sgx-type-telemetry text-[#00DDFF] truncate">
              {handStatus.gestureLabel || 'KIKOKU EN MANO // ARRASTRA O USA GESTOS'}
            </span>
          )}
          {comboCount > 1 && (
            <span className="sgx-type-telemetry text-[#FDCC0D] font-bold shrink-0">
              Combo ×{comboCount}
            </span>
          )}
        </div>
      )}

      {/* =====================================================================
          3. UNOBSTRUCTED 3D / AR VIEWPORT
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
          onHoverEntity={handleHoverEntity}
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
          4. ADAPTIVE SGX SPATIAL DOCK (Mobile 6-Button Grid · Desktop 1-Row Console)
         ===================================================================== */}
      {isDockCollapsed ? (
        <button
          onClick={() => setIsDockCollapsed(false)}
          className="fixed bottom-3 right-3 sm:bottom-4 sm:right-4 z-20 sgx-btn sgx-btn--sm sgx-btn--ghost whitespace-nowrap"
        >
          <ChevronUp className="w-3.5 h-3.5" /> Controles [H]
        </button>
      ) : (
        <section
          aria-label="Controles Ope Ope"
          className="fixed bottom-2.5 sm:bottom-4 inset-x-0 z-20 flex flex-col items-center gap-2 px-2 pointer-events-none"
        >
          {/* Expandable Tactical Drawer (More Powers, Scenes on Mobile, Sliders & Camera) */}
          {isMoreOpen && (
            <div className="pointer-events-auto sgx-panel sgx-panel--solid w-full max-w-[440px] md:max-w-[740px] max-h-[56dvh] overflow-y-auto p-3 sm:p-3.5 space-y-2.5">
              {/* Mobile-Only Row: Scene Presets & Codex */}
              <div className="md:hidden pb-2 border-b border-[#333333] space-y-1.5">
                <div className="flex items-center justify-between text-[11px] text-[#888888] font-semibold">
                  <span>Escenario 3D</span>
                  <button
                    onClick={() => {
                      setIsMoreOpen(false);
                      setIsCodexOpen(true);
                    }}
                    className="text-[#00DDFF] underline cursor-pointer"
                  >
                    Abrir Códice SGX
                  </button>
                </div>
                <div className="grid grid-cols-3 gap-1.5">
                  <button
                    onClick={() => {
                      handleSelectArenaPreset('grand_line_sgx');
                      setIsMoreOpen(false);
                    }}
                    className={`sgx-btn sgx-btn--xs ${
                      arenaPreset === 'grand_line_sgx' ? 'is-active' : 'sgx-btn--ghost'
                    }`}
                  >
                    Escenario
                  </button>
                  <button
                    onClick={() => {
                      handleSelectArenaPreset('devil_fruits');
                      setIsMoreOpen(false);
                    }}
                    className={`sgx-btn sgx-btn--xs ${
                      arenaPreset === 'devil_fruits' ? 'is-active' : 'sgx-btn--ghost'
                    }`}
                  >
                    Frutas
                  </button>
                  <button
                    onClick={() => {
                      handleSelectArenaPreset('six_pillars');
                      setIsMoreOpen(false);
                    }}
                    className={`sgx-btn sgx-btn--xs ${
                      arenaPreset === 'six_pillars' ? 'is-active' : 'sgx-btn--ghost'
                    }`}
                  >
                    6 Pilares
                  </button>
                </div>
              </div>

              {/* Mobile-Only Row: Quick Powers hidden from the 6-button mobile bar */}
              <div className="md:hidden grid grid-cols-4 gap-1.5 pb-2 border-b border-[#333333]">
                <button
                  onClick={() => {
                    setInteractionMode('telekinesis');
                    setIsMoreOpen(false);
                  }}
                  className={`sgx-btn sgx-btn--xs ${
                    interactionMode === 'telekinesis'
                      ? 'sgx-btn--cyan is-active'
                      : 'sgx-btn--ghost'
                  }`}
                >
                  <Move className="w-3 h-3" /> Mover
                </button>
                <button
                  onClick={handleShambles}
                  disabled={!roomActive}
                  className="sgx-btn sgx-btn--xs sgx-btn--cyan"
                >
                  <Repeat className="w-3 h-3" /> Shambles
                </button>
                <button
                  onClick={() => handleMes()}
                  disabled={!roomActive}
                  className="sgx-btn sgx-btn--xs"
                >
                  <HeartPulse className="w-3 h-3" /> Mes
                </button>
                <button
                  onClick={handleToggleBlitz}
                  className={`sgx-btn sgx-btn--xs ${
                    blitzMode ? 'is-active' : 'sgx-btn--ghost'
                  }`}
                >
                  <Flame className="w-3 h-3" /> Blitz
                </button>
              </div>

              {/* Advanced Ope Ope Techniques + Camera Angles */}
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="grid grid-cols-4 sm:flex sm:flex-wrap items-center gap-1.5 w-full sm:w-auto">
                  <button
                    onClick={() => handleAmputate()}
                    disabled={!roomActive}
                    className="sgx-btn sgx-btn--xs"
                  >
                    <Scissors className="w-3 h-3" /> Amputate
                  </button>
                  <button
                    onClick={handleTakt}
                    disabled={!roomActive}
                    className="sgx-btn sgx-btn--xs sgx-btn--cyan"
                  >
                    <ArrowUpCircle className="w-3 h-3" /> Takt
                  </button>
                  <button
                    onClick={handleGammaKnife}
                    disabled={!roomActive}
                    className="sgx-btn sgx-btn--xs"
                  >
                    <Zap className="w-3 h-3" /> Gamma
                  </button>
                  <button onClick={handleScan} className="sgx-btn sgx-btn--xs sgx-btn--ground">
                    <ScanLine className="w-3 h-3" /> Scan
                  </button>
                </div>

                <div className="grid grid-cols-4 sm:flex items-center gap-1 w-full sm:w-auto">
                  {(
                    [
                      { id: 'orbital', label: 'Orbital' },
                      { id: 'surgeon', label: 'Cirujano' },
                      { id: 'tactical_top', label: 'Cenital' },
                      { id: 'kroom_close', label: 'Kroom' },
                    ] as { id: CameraPresetId; label: string }[]
                  ).map((cam) => (
                    <button
                      key={cam.id}
                      onClick={() => {
                        setCameraPreset(cam.id);
                        bridgeRef.current?.setCameraPreset(cam.id);
                      }}
                      className={`sgx-btn sgx-btn--xs ${
                        cameraPreset === cam.id ? 'is-active' : 'sgx-btn--ghost'
                      }`}
                    >
                      {cam.label}
                    </button>
                  ))}
                </div>
              </div>

              {/* Calibration Sliders & Shader / Utility Toggles */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 pt-2 border-t border-[#333333]">
                <div className="flex items-center gap-2">
                  <span className="text-[11px] text-[#888888] whitespace-nowrap w-14">
                    Prof. Z:
                  </span>
                  <input
                    type="range"
                    min={-4.0}
                    max={4.0}
                    step={0.2}
                    value={bladeDepthOffset}
                    onChange={(e) => setBladeDepthOffset(Number(e.target.value))}
                    className="sgx-range flex-1"
                    aria-label="Profundidad 3D de la espada"
                  />
                  <span className="sgx-type-telemetry text-[#FDCC0D] text-xs w-10 text-right shrink-0">
                    {bladeDepthOffset >= 0
                      ? `+${bladeDepthOffset.toFixed(1)}`
                      : bladeDepthOffset.toFixed(1)}
                    m
                  </span>
                </div>

                <div className="flex items-center gap-2">
                  <span className="text-[11px] text-[#888888] whitespace-nowrap w-14">
                    Ángulo:
                  </span>
                  <input
                    type="range"
                    min={0}
                    max={180}
                    value={cutAngleDeg}
                    onChange={(e) => setCutAngleDeg(Number(e.target.value))}
                    className="sgx-range flex-1"
                    aria-label="Ángulo de corte"
                  />
                  <span className="sgx-type-telemetry text-[#00DDFF] text-xs w-8 text-right shrink-0">
                    {cutAngleDeg}°
                  </span>
                </div>
              </div>

              <div className="flex flex-wrap items-center justify-between gap-1.5 pt-2 border-t border-[#333333]">
                <div className="flex flex-wrap items-center gap-1.5">
                  <button
                    onClick={handleCycleCharacterLook}
                    className={`sgx-btn sgx-btn--xs ${
                      characterLook !== 'orig' ? 'is-active' : 'sgx-btn--cyan'
                    }`}
                    data-testid="cycle-look-btn"
                  >
                    <Palette className="w-3.5 h-3.5" /> Look: {activeLookInfo.label}
                  </button>
                  <button
                    onClick={() => setShowCutPreview((p) => !p)}
                    className={`sgx-btn sgx-btn--xs ${
                      showCutPreview ? 'sgx-btn--cyan is-active' : 'sgx-btn--ghost'
                    }`}
                  >
                    Láser
                  </button>
                  <button
                    onClick={() => setLiteMode((p) => !p)}
                    className={`sgx-btn sgx-btn--xs ${
                      liteMode ? 'is-active' : 'sgx-btn--ghost'
                    }`}
                  >
                    {liteMode ? 'Ligero: ON' : 'Ligero'}
                  </button>
                </div>

                <div className="flex items-center gap-1.5 md:hidden">
                  <button
                    onClick={() => {
                      setAudioMuted((prev) => {
                        const next = !prev;
                        sgxAudio.muted = next;
                        return next;
                      });
                    }}
                    className="sgx-btn sgx-btn--xs sgx-btn--ghost"
                    aria-label="Alternar sonido"
                  >
                    {audioMuted ? (
                      <VolumeX className="w-3.5 h-3.5 text-[#888888]" />
                    ) : (
                      <Volume2 className="w-3.5 h-3.5 text-[#00DDFF]" />
                    )}
                  </button>
                  <button
                    onClick={() => {
                      setIsDockCollapsed(true);
                      setIsMoreOpen(false);
                    }}
                    className="sgx-btn sgx-btn--xs sgx-btn--ghost"
                  >
                    <EyeOff className="w-3.5 h-3.5" /> Ocultar UI
                  </button>
                </div>
              </div>
            </div>
          )}

          {/* 4A. MOBILE PRIMARY DOCK (md:hidden) — Single non-wrapping 6-button tactile bar */}
          <div className="pointer-events-auto md:hidden sgx-panel sgx-panel--solid w-full max-w-[440px] grid grid-cols-6 gap-1 p-1.5">
            <button
              onClick={() => setInteractionMode('blade')}
              className={`sgx-btn sgx-btn--dock ${
                interactionMode === 'blade' ? 'is-active' : 'sgx-btn--ghost'
              }`}
            >
              <Swords className="w-4 h-4" />
              <span>Cortar</span>
            </button>
            <button
              onClick={() => setInteractionMode('telekinesis')}
              className={`sgx-btn sgx-btn--dock ${
                interactionMode === 'telekinesis' ? 'sgx-btn--cyan is-active' : 'sgx-btn--ghost'
              }`}
            >
              <Move className="w-4 h-4" />
              <span>Mover</span>
            </button>
            <button
              onClick={() => handleToggleRoom()}
              className={`sgx-btn sgx-btn--dock sgx-btn--cyan ${
                roomActive ? 'is-active' : ''
              }`}
            >
              <Crosshair className="w-4 h-4" />
              <span>Room</span>
            </button>
            <button
              onClick={handleToggleKroom}
              className={`sgx-btn sgx-btn--dock ${kroomActive ? 'is-active' : ''}`}
            >
              <Sparkles className="w-4 h-4" />
              <span>Kroom</span>
            </button>
            <button
              onClick={handleResetArena}
              className="sgx-btn sgx-btn--dock sgx-btn--ground"
            >
              <RotateCcw className="w-4 h-4" />
              <span>Reset</span>
            </button>
            <button
              onClick={() => setIsMoreOpen((p) => !p)}
              className={`sgx-btn sgx-btn--dock ${
                isMoreOpen ? 'sgx-btn--cyan is-active' : 'sgx-btn--ghost'
              }`}
            >
              <SlidersHorizontal className="w-4 h-4" />
              <span>Más</span>
            </button>
          </div>

          {/* 4B. DESKTOP PRIMARY DOCK (hidden md:flex) — Sleek 1-Row SGX Hardware Console */}
          <div className="pointer-events-auto hidden md:flex sgx-panel sgx-panel--solid items-center justify-center gap-1.5 px-3 py-2 max-w-[96vw]">
            <button
              onClick={() => setInteractionMode('blade')}
              className={`sgx-btn sgx-btn--sm whitespace-nowrap shrink-0 ${
                interactionMode === 'blade' ? 'is-active' : 'sgx-btn--ghost'
              }`}
              title="Arrastra para cortar con Kikoku [E]"
            >
              <Swords className="w-3.5 h-3.5" /> Cortar
            </button>
            <button
              onClick={() => setInteractionMode('telekinesis')}
              className={`sgx-btn sgx-btn--sm whitespace-nowrap shrink-0 ${
                interactionMode === 'telekinesis' ? 'sgx-btn--cyan is-active' : 'sgx-btn--ghost'
              }`}
              title="Mover objetos en 3D [M]"
            >
              <Move className="w-3.5 h-3.5" /> Mover
            </button>

            <span className="w-px h-5 bg-[#333333] mx-0.5" aria-hidden="true" />

            <button
              onClick={() => handleToggleRoom()}
              className={`sgx-btn sgx-btn--sm sgx-btn--cyan whitespace-nowrap shrink-0 ${
                roomActive ? 'is-active' : ''
              }`}
              title="Activar/apagar dominio ROOM [Espacio]"
            >
              <Crosshair className="w-3.5 h-3.5" /> Room
            </button>
            <button
              onClick={handleToggleKroom}
              className={`sgx-btn sgx-btn--sm whitespace-nowrap shrink-0 ${
                kroomActive ? 'is-active' : ''
              }`}
              title="Espada dorada extendida [K]"
            >
              <Sparkles className="w-3.5 h-3.5" /> Kroom
            </button>
            <button
              onClick={handleShambles}
              disabled={!roomActive}
              className="sgx-btn sgx-btn--sm sgx-btn--cyan whitespace-nowrap shrink-0"
              title="Intercambiar posiciones [2]"
            >
              <Repeat className="w-3.5 h-3.5" /> Shambles
            </button>
            <button
              onClick={() => handleMes()}
              disabled={!roomActive}
              className="sgx-btn sgx-btn--sm whitespace-nowrap shrink-0"
              title="Extraer núcleo [3]"
            >
              <HeartPulse className="w-3.5 h-3.5" /> Mes
            </button>

            <span className="w-px h-5 bg-[#333333] mx-0.5" aria-hidden="true" />

            <button
              onClick={handleToggleBlitz}
              className={`sgx-btn sgx-btn--sm whitespace-nowrap shrink-0 ${
                blitzMode ? 'is-active' : 'sgx-btn--ghost'
              }`}
              title="Oleadas aéreas para cortar [B]"
            >
              <Flame className="w-3.5 h-3.5" /> Blitz
            </button>
            <button
              onClick={handleResetArena}
              className="sgx-btn sgx-btn--sm sgx-btn--ground whitespace-nowrap shrink-0"
              title="Reconstruir todo [R]"
            >
              <RotateCcw className="w-3.5 h-3.5" /> Reset
            </button>
            <button
              onClick={() => setIsMoreOpen((p) => !p)}
              className={`sgx-btn sgx-btn--sm whitespace-nowrap shrink-0 ${
                isMoreOpen ? 'sgx-btn--cyan is-active' : 'sgx-btn--ghost'
              }`}
              title="Más poderes y ajustes"
            >
              <SlidersHorizontal className="w-3.5 h-3.5" />
              {isMoreOpen ? <ChevronDown className="w-3.5 h-3.5" /> : 'Más'}
            </button>
            <button
              onClick={() => {
                setAudioMuted((prev) => {
                  const next = !prev;
                  sgxAudio.muted = next;
                  return next;
                });
              }}
              className="sgx-btn sgx-btn--sm sgx-btn--ghost shrink-0"
              aria-label="Alternar sonido"
            >
              {audioMuted ? (
                <VolumeX className="w-3.5 h-3.5 text-[#888888]" />
              ) : (
                <Volume2 className="w-3.5 h-3.5 text-[#00DDFF]" />
              )}
            </button>
            <button
              onClick={() => {
                setIsDockCollapsed(true);
                setIsMoreOpen(false);
              }}
              className="sgx-btn sgx-btn--sm sgx-btn--ghost shrink-0"
              aria-label="Ocultar controles"
              title="Ocultar controles [H]"
            >
              <EyeOff className="w-3.5 h-3.5" />
            </button>
          </div>
        </section>
      )}

      {/* =====================================================================
          5. QUICK GESTURE & CONTROLS TUTORIAL (Auto-opens on first visit)
         ===================================================================== */}
      <QuickTutorialModal
        isOpen={isTutorialOpen}
        onClose={handleCloseTutorial}
        onEnableHandTrackingAndClose={handleEnableHandTrackingFromTutorial}
        isFirstVisit={isFirstVisitTutorial}
      />

      {/* =====================================================================
          6. SGX CODEX & OPERATIONS MANUAL MODAL
         ===================================================================== */}
      <CodexModal
        isOpen={isCodexOpen}
        onClose={() => setIsCodexOpen(false)}
        currentXp={xp}
        onSelectPreset={handleSelectArenaPreset}
      />
    </div>
  );
}

export default App;
