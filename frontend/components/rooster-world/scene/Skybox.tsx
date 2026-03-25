"use client";

import { Sky, Sparkles } from "@react-three/drei";

export function Skybox() {
  return (
    <>
      <Sky
        distance={450000}
        sunPosition={[100, 40, 100]}
        inclination={0.52}
        azimuth={0.25}
        rayleigh={0.5}
        turbidity={8}
      />
      <fog attach="fog" args={["#c8b8a0", 30, 80]} />
      <Sparkles
        count={40}
        scale={[30, 5, 30]}
        position={[0, 2, 0]}
        size={1.5}
        speed={0.3}
        opacity={0.4}
        color="#ffe4b5"
      />
    </>
  );
}
