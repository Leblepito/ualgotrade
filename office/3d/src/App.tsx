import { Canvas } from "@react-three/fiber";
import { OrbitControls } from "@react-three/drei";
import { useState } from "react";
import Office from "./scene/Office";
import SidePanel from "./ui/SidePanel";
import RoomDetail from "./ui/RoomDetail";
import { useOffice } from "./hooks/useOffice";

export default function App() {
  const office = useOffice();
  const [selectedRoomId, setSelectedRoomId] = useState<string | null>(null);

  const selectedRoom = office.rooms.find((r) => r.id === selectedRoomId) ?? null;
  const roomAgents = office.agents.filter(
    (a) => a.currentRoom === selectedRoomId,
  );

  return (
    <>
      <Canvas
        camera={{ position: [0, 18, 22], fov: 50 }}
        style={{ position: "fixed", top: 0, left: 0, width: "100vw", height: "100vh" }}
      >
        <OrbitControls
          enablePan
          enableZoom
          enableRotate
          maxPolarAngle={Math.PI / 2.2}
          minDistance={8}
          maxDistance={50}
        />
        <Office
          rooms={office.rooms}
          agents={office.agents}
          onRoomClick={setSelectedRoomId}
        />
      </Canvas>

      <SidePanel
        office={office}
        onRoomClick={setSelectedRoomId}
      />

      {selectedRoom && (
        <RoomDetail
          room={selectedRoom}
          agents={roomAgents}
          onClose={() => setSelectedRoomId(null)}
        />
      )}
    </>
  );
}
