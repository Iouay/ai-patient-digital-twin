import { useGLTF } from "@react-three/drei";
import { useEffect, useMemo } from "react";
import * as THREE from "three";
import { SkeletonUtils } from "three-stdlib";

type Props = {
  url: string;
  scale?: number | [number, number, number];
  position?: [number, number, number];
  rotation?: [number, number, number];
};

export default function HumanGLB({ url, ...props }: Props) {
  const gltf = useGLTF(url);

  // ✅ IMPORTANT: clone per instance (prevents "only one shows" bugs)
  const cloned = useMemo(() => {
    return SkeletonUtils.clone(gltf.scene) as THREE.Object3D;
  }, [gltf.scene]);

  useEffect(() => {
    cloned.traverse((obj) => {
      const anyObj = obj as any;
      if (anyObj.isMesh) {
        anyObj.castShadow = true;
        anyObj.receiveShadow = true;
      }
    });
  }, [cloned]);

  return <primitive object={cloned} {...props} />;
}

// optional preload (put your real model url here if you want)
useGLTF.preload("/models/model/humanbody.glb");
