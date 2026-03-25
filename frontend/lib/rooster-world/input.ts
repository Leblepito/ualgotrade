import { useEffect, useRef } from "react";

export interface InputState {
  forward: boolean;
  backward: boolean;
  left: boolean;
  right: boolean;
  sprint: boolean;
  jump: boolean;
  interact: boolean;
}

const defaultState: InputState = {
  forward: false,
  backward: false,
  left: false,
  right: false,
  sprint: false,
  jump: false,
  interact: false,
};

export function useKeyboardInput() {
  const state = useRef<InputState>({ ...defaultState });

  useEffect(() => {
    const keyMap: Record<string, keyof InputState> = {
      KeyW: "forward",
      ArrowUp: "forward",
      KeyS: "backward",
      ArrowDown: "backward",
      KeyA: "left",
      ArrowLeft: "left",
      KeyD: "right",
      ArrowRight: "right",
      ShiftLeft: "sprint",
      ShiftRight: "sprint",
      Space: "jump",
      KeyE: "interact",
    };

    function onKeyDown(e: KeyboardEvent) {
      const action = keyMap[e.code];
      if (action) {
        state.current[action] = true;
        e.preventDefault();
      }
    }

    function onKeyUp(e: KeyboardEvent) {
      const action = keyMap[e.code];
      if (action) {
        state.current[action] = false;
      }
    }

    window.addEventListener("keydown", onKeyDown);
    window.addEventListener("keyup", onKeyUp);
    return () => {
      window.removeEventListener("keydown", onKeyDown);
      window.removeEventListener("keyup", onKeyUp);
    };
  }, []);

  return state;
}
