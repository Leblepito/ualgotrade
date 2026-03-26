"use client";

import { useRef, useState } from "react";
import { useFrame } from "@react-three/fiber";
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
  const groupRef = useRef<THREE.Group>(null);
  const modelRef = useRef<THREE.Group>(null);
  const input = useKeyboardInput();
  const [animation, setAnimation] = useState<AnimationState>("idle");
  const targetRotation = useRef(0);
  const velocity = useRef(new THREE.Vector3(0, 0, 0));
  const position = useRef(new THREE.Vector3(...spawnPosition));
  const grounded = useRef(true);

  const GRAVITY = -20;
  const GROUND_Y = 0.5;

  useFrame((state, delta) => {
    if (!groupRef.current) return;

    const { forward, backward, left, right, sprint, jump } = input.current;
    const moving = forward || backward || left || right;
    const speed = sprint ? PLAYER.RUN_SPEED : PLAYER.WALK_SPEED;

    const cameraAngle = Math.atan2(
      state.camera.position.x - position.current.x,
      state.camera.position.z - position.current.z
    );

    let moveX = 0;
    let moveZ = 0;

    if (forward) { moveX += Math.sin(cameraAngle); moveZ += Math.cos(cameraAngle); }
    if (backward) { moveX -= Math.sin(cameraAngle); moveZ -= Math.cos(cameraAngle); }
    if (left) { moveX += Math.cos(cameraAngle); moveZ -= Math.sin(cameraAngle); }
    if (right) { moveX -= Math.cos(cameraAngle); moveZ += Math.sin(cameraAngle); }

    if (moving) {
      const len = Math.sqrt(moveX * moveX + moveZ * moveZ);
      if (len > 0) { moveX = (moveX / len) * speed; moveZ = (moveZ / len) * speed; }
      targetRotation.current = Math.atan2(moveX, moveZ);
    }

    // Apply movement
    velocity.current.x = moveX;
    velocity.current.z = moveZ;

    // Gravity + jump
    if (jump && grounded.current) {
      velocity.current.y = PLAYER.JUMP_FORCE;
      grounded.current = false;
    }
    velocity.current.y += GRAVITY * delta;

    // Update position
    position.current.x += velocity.current.x * delta;
    position.current.y += velocity.current.y * delta;
    position.current.z += velocity.current.z * delta;

    // Ground collision
    if (position.current.y <= GROUND_Y) {
      position.current.y = GROUND_Y;
      velocity.current.y = 0;
      grounded.current = true;
    }

    // World bounds
    const BOUND = 60;
    position.current.x = Math.max(-BOUND, Math.min(BOUND, position.current.x));
    position.current.z = Math.max(-BOUND, Math.min(BOUND, position.current.z));

    groupRef.current.position.copy(position.current);

    // Rotation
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
      onPositionChange(position.current.clone());
    }
  });

  return (
    <group ref={groupRef} position={spawnPosition}>
      <group ref={modelRef}>
        <RoosterModel appearance={appearance} animation={animation} />
      </group>
    </group>
  );
}
