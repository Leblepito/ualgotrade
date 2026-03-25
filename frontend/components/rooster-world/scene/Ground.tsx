"use client";

import { useMemo } from "react";
import * as THREE from "three";
import { RigidBody, TrimeshCollider } from "@react-three/rapier";
import { WORLD, COLORS } from "@/lib/rooster-world/constants";

function generateHeightmap(size: number, segments: number) {
  const vertices = [];
  const colors = [];
  const indices = [];
  const half = size / 2;
  const step = size / segments;
  const color = new THREE.Color();

  for (let z = 0; z <= segments; z++) {
    for (let x = 0; x <= segments; x++) {
      const px = -half + x * step;
      const pz = -half + z * step;

      const dist = Math.sqrt(px * px + pz * pz);
      const noise1 = Math.sin(px * 0.05) * Math.cos(pz * 0.07) * 1.5;
      const noise2 = Math.sin(px * 0.12 + 1) * Math.cos(pz * 0.1 + 2) * 0.5;
      let height = noise1 + noise2;

      if (dist < 15) height *= 0.3;
      if (dist > 45) height += (dist - 45) * 0.15;

      const isRiver =
        Math.abs(pz - Math.sin(px * 0.08) * 8 - 20) < 2.5 && dist > 18;
      if (isRiver) height = -0.3;

      vertices.push(px, height, pz);

      if (isRiver) {
        color.set(COLORS.WATER);
      } else if (height < 0) {
        color.set(COLORS.DIRT);
      } else if (dist < 12) {
        color.set(COLORS.DIRT).lerp(new THREE.Color(COLORS.GRASS), 0.4);
      } else {
        color.set(COLORS.GRASS);
        const variation = Math.random() * 0.1 - 0.05;
        color.r += variation;
        color.g += variation;
      }
      colors.push(color.r, color.g, color.b);
    }
  }

  for (let z = 0; z < segments; z++) {
    for (let x = 0; x < segments; x++) {
      const a = z * (segments + 1) + x;
      const b = a + 1;
      const c = a + (segments + 1);
      const d = c + 1;
      indices.push(a, c, b, b, c, d);
    }
  }

  return { vertices, colors, indices };
}

export function Ground() {
  const geometry = useMemo(() => {
    const { vertices, colors, indices } = generateHeightmap(
      WORLD.TERRAIN_SIZE,
      WORLD.TERRAIN_SEGMENTS
    );
    const geo = new THREE.BufferGeometry();
    geo.setAttribute(
      "position",
      new THREE.Float32BufferAttribute(vertices, 3)
    );
    geo.setAttribute("color", new THREE.Float32BufferAttribute(colors, 3));
    geo.setIndex(indices);
    geo.computeVertexNormals();
    return geo;
  }, []);

  const colliderArgs = useMemo(() => {
    const pos = geometry.getAttribute("position");
    const idx = geometry.getIndex();
    return {
      vertices: new Float32Array(pos.array),
      indices: new Uint32Array(idx!.array),
    };
  }, [geometry]);

  return (
    <RigidBody type="fixed" colliders={false} friction={1}>
      <TrimeshCollider args={[colliderArgs.vertices, colliderArgs.indices]} />
      <mesh geometry={geometry} receiveShadow>
        <meshStandardMaterial vertexColors side={THREE.DoubleSide} roughness={0.9} />
      </mesh>
    </RigidBody>
  );
}
