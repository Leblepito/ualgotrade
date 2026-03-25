"use client";

import { useRef, useState } from "react";
import { useFrame } from "@react-three/fiber";
import { RigidBody, CapsuleCollider } from "@react-three/rapier";
import type { RapierRigidBody } from "@react-three/rapier";
import * as THREE from "three";
import { RoosterModel } from "./RoosterModel";
import { useKeyboardInput } from "@/lib/rooster-world/input";
import { PLAYER } from "@/lib/rooster-world/constants";
import type { AnimationState, RoosterAppearance } from "@/lib/rooster-world/types";

interface RoosterControllerProps {
  appearance: RoosterAppearance;
  spawnPosition: [number, number, number];
  onPositionChange?: (pos: THREE.Vector3) => void;
}

export function RoosterController({
  appearance,
  spawnPosition,
  onPositionChange,
}: RoosterControllerProps) {
  const rigidBodyRef = useRef<RapierRigidBody>(null);
  const modelRef = useRef<THREE.Group>(null);
  const input = useKeyboardInput();
  const [animation, setAnimation] = useState<AnimationState>("idle");
  const targetRotation = useRef(0);

  useFrame((state, delta) => {
    if (!rigidBodyRef.current) return;

    const { forward, backward, left, right, sprint, jump } = input.current;
    const moving = forward || backward || left || right;
    const speed = sprint ? PLAYER.RUN_SPEED : PLAYER.WALK_SPEED;

    const cameraAngle = Math.atan2(
      state.camera.position.x - rigidBodyRef.current.translation().x,
      state.camera.position.z - rigidBodyRef.current.translation().z
    );

    let moveX = 0;
    let moveZ = 0;

    if (forward) {
      moveX += Math.sin(cameraAngle);
      moveZ += Math.cos(cameraAngle);
    }
    if (backward) {
      moveX -= Math.sin(cameraAngle);
      moveZ -= Math.cos(cameraAngle);
    }
    if (left) {
      moveX += Math.cos(cameraAngle);
      moveZ -= Math.sin(cameraAngle);
    }
    if (right) {
      moveX -= Math.cos(cameraAngle);
      moveZ += Math.sin(cameraAngle);
    }

    if (moving) {
      const len = Math.sqrt(moveX * moveX + moveZ * moveZ);
      if (len > 0) {
        moveX = (moveX / len) * speed;
        moveZ = (moveZ / len) * speed;
      }
      targetRotation.current = Math.atan2(moveX, moveZ);
    }

    const currentVel = rigidBodyRef.current.linvel();
    rigidBodyRef.current.setLinvel(
      { x: moveX, y: currentVel.y, z: moveZ },
      true
    );

    if (jump && Math.abs(currentVel.y) < 0.1) {
      rigidBodyRef.current.applyImpulse(
        { x: 0, y: PLAYER.JUMP_FORCE, z: 0 },
        true
      );
    }

    if (modelRef.current) {
      const currentY = modelRef.current.rotation.y;
      const diff = targetRotation.current - currentY;
      const normalizedDiff = Math.atan2(Math.sin(diff), Math.cos(diff));
      modelRef.current.rotation.y += normalizedDiff * delta * PLAYER.ROTATION_SPEED;
    }

    if (moving && sprint) setAnimation("run");
    else if (moving) setAnimation("walk");
    else setAnimation("idle");

    if (onPositionChange) {
      const pos = rigidBodyRef.current.translation();
      onPositionChange(new THREE.Vector3(pos.x, pos.y, pos.z));
    }
  });

  return (
    <RigidBody
      ref={rigidBodyRef}
      position={spawnPosition}
      enabledRotations={[false, false, false]}
      linearDamping={4}
      mass={1}
      type="dynamic"
      colliders={false}
    >
      <CapsuleCollider
        args={[PLAYER.CAPSULE_HEIGHT / 2, PLAYER.CAPSULE_RADIUS]}
        position={[0, PLAYER.CAPSULE_HEIGHT / 2 + PLAYER.CAPSULE_RADIUS, 0]}
      />
      <group ref={modelRef}>
        <RoosterModel appearance={appearance} animation={animation} />
      </group>
    </RigidBody>
  );
}
