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
  onAnimationChange?: (anim: AnimationState, rotation: number) => void;
}

export function RoosterController({
  appearance,
  spawnPosition,
  onPositionChange,
  onAnimationChange,
}: RoosterControllerProps) {
  const groupRef = useRef<THREE.Group>(null);
  const modelRef = useRef<THREE.Group>(null);
  const input = useKeyboardInput();
  const [animation, setAnimation] = useState<AnimationState>("idle");
  const [stamina, setStamina] = useState(100); // 0-100
  const targetRotation = useRef(0);
  const velocity = useRef(new THREE.Vector3(0, 0, 0));
  const position = useRef(new THREE.Vector3(...spawnPosition));
  const grounded = useRef(true);

  // Acceleration/deceleration constants
  const ACCEL = 15; // units/s²
  const DECEL = 12; // friction when not moving
  const MAX_WALK = PLAYER.WALK_SPEED;
  const MAX_RUN = PLAYER.WALK_SPEED * 1.5; // less extreme than 2x
  const GRAVITY = -25; // heavier than before (rooster feel)
  const GROUND_Y = 0.5;
  const STAMINA_DRAIN = 20; // per second while sprinting
  const STAMINA_REGEN = 15; // per second while not sprinting

  useFrame((state, delta) => {
    if (!groupRef.current) return;
    const dt = Math.min(delta, 0.05); // cap delta for stability

    const { forward, backward, left, right, sprint, jump } = input.current;
    const moving = forward || backward || left || right;

    // Stamina management
    const canSprint = sprint && stamina > 5;
    if (canSprint && moving) {
      setStamina((s) => Math.max(0, s - STAMINA_DRAIN * dt));
    } else {
      setStamina((s) => Math.min(100, s + STAMINA_REGEN * dt));
    }

    const maxSpeed = canSprint && moving ? MAX_RUN : MAX_WALK;

    // Camera-relative direction
    const cameraAngle = Math.atan2(
      state.camera.position.x - position.current.x,
      state.camera.position.z - position.current.z
    );

    let inputX = 0;
    let inputZ = 0;

    if (forward) { inputX += Math.sin(cameraAngle); inputZ += Math.cos(cameraAngle); }
    if (backward) { inputX -= Math.sin(cameraAngle); inputZ -= Math.cos(cameraAngle); }
    if (left) { inputX += Math.cos(cameraAngle); inputZ -= Math.sin(cameraAngle); }
    if (right) { inputX -= Math.cos(cameraAngle); inputZ += Math.sin(cameraAngle); }

    // Normalize input
    const inputLen = Math.sqrt(inputX * inputX + inputZ * inputZ);
    if (inputLen > 0) {
      inputX = (inputX / inputLen) * maxSpeed;
      inputZ = (inputZ / inputLen) * maxSpeed;
      targetRotation.current = Math.atan2(inputX, inputZ);
    }

    // Smooth acceleration / deceleration
    if (moving) {
      velocity.current.x += (inputX - velocity.current.x) * ACCEL * dt;
      velocity.current.z += (inputZ - velocity.current.z) * ACCEL * dt;
    } else {
      // Friction deceleration
      velocity.current.x *= Math.max(0, 1 - DECEL * dt);
      velocity.current.z *= Math.max(0, 1 - DECEL * dt);
      // Snap to zero when very slow
      if (Math.abs(velocity.current.x) < 0.01) velocity.current.x = 0;
      if (Math.abs(velocity.current.z) < 0.01) velocity.current.z = 0;
    }

    // Gravity + jump (single jump only)
    if (jump && grounded.current) {
      velocity.current.y = PLAYER.JUMP_FORCE;
      grounded.current = false;
    }
    velocity.current.y += GRAVITY * dt;

    // Update position
    position.current.x += velocity.current.x * dt;
    position.current.y += velocity.current.y * dt;
    position.current.z += velocity.current.z * dt;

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

    // Smooth rotation (faster lerp)
    if (modelRef.current) {
      const currentY = modelRef.current.rotation.y;
      const diff = targetRotation.current - currentY;
      const normalizedDiff = Math.atan2(Math.sin(diff), Math.cos(diff));
      modelRef.current.rotation.y += normalizedDiff * Math.min(dt * PLAYER.ROTATION_SPEED * 1.2, 1);
    }

    // Determine animation from speed
    const hSpeed = Math.sqrt(velocity.current.x ** 2 + velocity.current.z ** 2);
    const newAnim: AnimationState = hSpeed > MAX_WALK * 0.8 ? "run" : hSpeed > 0.3 ? "walk" : "idle";
    setAnimation(newAnim);

    if (onPositionChange) {
      onPositionChange(position.current.clone());
    }
    if (onAnimationChange) {
      onAnimationChange(newAnim, targetRotation.current);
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
