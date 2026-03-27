"use client";

import { useMemo, useEffect } from "react";
import { useGLTF } from "@react-three/drei";
import * as THREE from "three";

// ---------------------------------------------------------------------------
// AttachedItem — attaches a GLB model to a named bone in a parent scene
// Used for equipment (spurs, wing armor, helmets, etc.)
// ---------------------------------------------------------------------------
interface AttachedItemProps {
  /** The parent scene (cloned GLB scene) containing the target bone */
  scene: THREE.Object3D;
  /** Name of the bone to attach to (e.g. "LeftSpur", "Head") */
  boneName: string;
  /** Path to the equipment GLB model */
  modelPath: string;
  /** Mirror on X axis (useful for left/right symmetry) */
  mirror?: boolean;
}

export function AttachedItem({
  scene,
  boneName,
  modelPath,
  mirror = false,
}: AttachedItemProps) {
  const gltf = useGLTF(modelPath);
  const equipScene = useMemo(() => gltf.scene.clone(), [gltf.scene]);
  const bone = useMemo(
    () => scene.getObjectByName(boneName),
    [scene, boneName],
  );

  useEffect(() => {
    if (!bone) return;
    bone.add(equipScene);
    if (mirror) equipScene.scale.set(-1, 1, 1);
    return () => {
      bone.remove(equipScene);
    };
  }, [bone, equipScene, mirror]);

  // Rendered via bone parenting in the Three.js scene graph, not React tree
  return null;
}
