"use client";

import { useRef, useEffect } from "react";
import { useFrame, useThree } from "@react-three/fiber";
import * as THREE from "three";
import { CAMERA } from "@/lib/rooster-world/constants";

interface CameraControllerProps {
  target: THREE.Vector3 | null;
}

export function CameraController({ target }: CameraControllerProps) {
  const { camera, gl } = useThree();
  const angleRef = useRef({ theta: 0, phi: Math.PI / 6 });
  const distanceRef = useRef<number>(CAMERA.DEFAULT_DISTANCE);
  const isDragging = useRef(false);
  const lastPointer = useRef({ x: 0, y: 0 });

  useEffect(() => {
    const canvas = gl.domElement;

    function onPointerDown(e: PointerEvent) {
      isDragging.current = true;
      lastPointer.current = { x: e.clientX, y: e.clientY };
    }

    function onPointerMove(e: PointerEvent) {
      if (!isDragging.current) return;
      const dx = e.clientX - lastPointer.current.x;
      const dy = e.clientY - lastPointer.current.y;
      angleRef.current.theta -= dx * CAMERA.ORBIT_SPEED;
      angleRef.current.phi = Math.max(
        0.1,
        Math.min(Math.PI / 2.5, angleRef.current.phi + dy * CAMERA.ORBIT_SPEED)
      );
      lastPointer.current = { x: e.clientX, y: e.clientY };
    }

    function onPointerUp() {
      isDragging.current = false;
    }

    function onWheel(e: WheelEvent) {
      e.preventDefault();
      distanceRef.current = Math.max(
        CAMERA.MIN_DISTANCE,
        Math.min(
          CAMERA.MAX_DISTANCE,
          distanceRef.current + e.deltaY * 0.01 * CAMERA.ZOOM_SPEED
        )
      );
    }

    canvas.addEventListener("pointerdown", onPointerDown);
    canvas.addEventListener("pointermove", onPointerMove);
    canvas.addEventListener("pointerup", onPointerUp);
    canvas.addEventListener("pointerleave", onPointerUp);
    canvas.addEventListener("wheel", onWheel, { passive: false });

    return () => {
      canvas.removeEventListener("pointerdown", onPointerDown);
      canvas.removeEventListener("pointermove", onPointerMove);
      canvas.removeEventListener("pointerup", onPointerUp);
      canvas.removeEventListener("pointerleave", onPointerUp);
      canvas.removeEventListener("wheel", onWheel);
    };
  }, [gl]);

  useFrame((_, delta) => {
    if (!target) return;

    const { theta, phi } = angleRef.current;
    const dist = distanceRef.current;

    const desiredX = target.x + dist * Math.sin(theta) * Math.cos(phi);
    const desiredY = target.y + CAMERA.HEIGHT_OFFSET + dist * Math.sin(phi);
    const desiredZ = target.z + dist * Math.cos(theta) * Math.cos(phi);

    const lerp = 1 - Math.exp(-CAMERA.LERP_SPEED * delta);
    camera.position.set(
      camera.position.x + (desiredX - camera.position.x) * lerp,
      camera.position.y + (desiredY - camera.position.y) * lerp,
      camera.position.z + (desiredZ - camera.position.z) * lerp,
    );

    camera.lookAt(
      target.x,
      target.y + CAMERA.LOOK_AT_OFFSET,
      target.z
    );
  });

  return null;
}
