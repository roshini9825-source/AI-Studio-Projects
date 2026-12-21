import * as THREE from 'three';

export type GameScreenState = 'menu' | 'playing' | 'paused' | 'gameover' | 'victory';

export type PlayerActionState =
  | 'idle'
  | 'walk'
  | 'run'
  | 'jump'
  | 'doubleJump'
  | 'fall'
  | 'swing'
  | 'climb'
  | 'landing';

export interface BuildingCollider {
  id: number;
  name: string;
  centerX: number;
  centerZ: number;
  width: number;
  depth: number;
  height: number;
  minX: number;
  maxX: number;
  minZ: number;
  maxZ: number;
  mesh: THREE.Object3D;
}

export interface MissionProgress {
  coinsCollected: number;
  coinsTotal: number;
  civiliansRescued: number;
  civiliansTotal: number;
  robbersStopped: number;
  robbersTotal: number;
  rooftopsReached: number;
  rooftopsTotal: number;
  dronesDisabled: number;
  dronesTotal: number;
  ringsCleared: number;
  ringsTotal: number;
  challengesCompleted: number;
  challengesTotal: number;
}

export interface CityChallengeInfo {
  id: string;
  label: string;
  completed: boolean;
  progressText: string;
}

export interface MinimapBuilding {
  x: number;
  z: number;
  w: number;
  d: number;
  h: number;
}

export type MinimapMarkerType = 'coin' | 'civilian' | 'robber' | 'drone' | 'ring' | 'rooftop';

export interface MinimapMarker {
  x: number;
  z: number;
  type: MinimapMarkerType;
}

export interface MinimapState {
  playerX: number;
  playerZ: number;
  playerYaw: number;
  camYaw: number;
  markers: MinimapMarker[];
}

export interface HudSnapshot {
  screen: GameScreenState;
  health: number;
  maxHealth: number;
  webEnergy: number;
  maxWebEnergy: number;
  speedKmh: number;
  altitudeM: number;
  score: number;
  elapsedSeconds: number;
  playerAction: PlayerActionState;
  swingAvailable: boolean;
  isSwinging: boolean;
  isClimbing: boolean;
  isPointerLocked: boolean;
  swingCombo: number;
  missions: MissionProgress;
  challenges: CityChallengeInfo[];
  activeObjective: string;
  notification: string | null;
  damageFlash: number;
  minimap: MinimapState;
}
