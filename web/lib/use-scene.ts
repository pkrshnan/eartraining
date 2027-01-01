import { useEffect, useLayoutEffect, useState } from "preact/hooks";
import { type SceneName, sceneAt, showScene } from "./scene";

const CHECK_MS = 60_000;

function sceneNow(): SceneName {
  const now = new Date();
  return sceneAt(now.getHours() * 60 + now.getMinutes());
}

export function useScene(): SceneName {
  const [scene, setScene] = useState(sceneNow);
  useEffect(() => {
    const timer = setInterval(() => setScene(sceneNow()), CHECK_MS);
    return () => clearInterval(timer);
  }, []);
  useLayoutEffect(() => showScene(scene), [scene]);
  return scene;
}
