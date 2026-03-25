"use client";

export function Lighting() {
  return (
    <>
      <ambientLight intensity={0.3} color="#ffe4c4" />
      <directionalLight
        position={[20, 30, 10]}
        intensity={1.2}
        color="#fff5e6"
        castShadow
        shadow-mapSize-width={2048}
        shadow-mapSize-height={2048}
        shadow-camera-far={80}
        shadow-camera-left={-40}
        shadow-camera-right={40}
        shadow-camera-top={40}
        shadow-camera-bottom={-40}
        shadow-bias={-0.001}
      />
      <directionalLight
        position={[-10, 15, -10]}
        intensity={0.3}
        color="#b0c4de"
      />
      <pointLight position={[0, 8, 0]} intensity={0.2} color="#ffd700" />
    </>
  );
}
