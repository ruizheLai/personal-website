"use client";
import { useEffect, useMemo, useRef } from "react";
import { createPortal, useFrame, useThree } from "@react-three/fiber";
import { Float32BufferAttribute, LinearFilter, MathUtils, Mesh, MeshBasicMaterial, SRGBColorSpace, Source, type Texture } from "three";
import type { InteractionId } from "@/lib/workspace-config";
import type { JourneyDriver } from "./journey";

const IDLE_SCREEN_OPACITY = 0.26;

// A replaceable image layer on the existing screen/artwork geometry, never the frame border.
export default function SurfaceArtwork({
  surface,
  texture,
  kind,
  active,
  reducedMotion,
  wake,
  id,
  completed,
}: {
  completed?: Texture;
  wake?: JourneyDriver;
  id?: InteractionId;
  surface: Mesh;
  texture: Texture;
  kind: "portrait" | "screen";
  active: boolean;
  reducedMotion: boolean;
}) {
  const cached = texture;
  const { invalidate } = useThree();
  const amount = useRef(kind === "screen" ? IDLE_SCREEN_OPACITY : 0);
  const paintedRevision = useRef(-1);
  const animated = Boolean(completed);

  const prepared = useMemo(() => {
    const tex = cached.clone();
    tex.colorSpace = SRGBColorSpace;
    tex.flipY = true;
    tex.needsUpdate = true;
    if (animated) {
      tex.source = new Source(cached.image);
      tex.generateMipmaps = false;
      tex.minFilter = LinearFilter;
    }
    const geometry = surface.geometry.clone();
    geometry.computeBoundingBox();
    const box = geometry.boundingBox!;
    const width = box.max.x - box.min.x;
    const height = box.max.y - box.min.y;
    const positions = geometry.getAttribute("position");
    const uv = new Float32Array(positions.count * 2);
    for (let i = 0; i < positions.count; i++) {
      uv[i * 2] = (positions.getX(i) - box.min.x) / width;
      uv[i * 2 + 1] = (positions.getY(i) - box.min.y) / height;
    }
    geometry.setAttribute("uv", new Float32BufferAttribute(uv, 2));
    const image = cached.image as { width: number; height: number };
    const imageAspect = image.width / image.height;
    const surfaceAspect = width / height;
    const cropX = Math.min(1, surfaceAspect / imageAspect);
    const cropY = Math.min(1, imageAspect / surfaceAspect);
    tex.repeat.set(cropX, cropY);
    tex.offset.set((1 - cropX) / 2, (1 - cropY) / 2);
    // The two posters have different resolutions. Keep independent GPU storage
    // so the smaller sports poster always replaces the entire portrait.
    const endTexture = completed ? tex.clone() : null;
    if (endTexture && completed) {
      endTexture.source = new Source(completed.image);
      endTexture.needsUpdate = true;
    }
    const material = new MeshBasicMaterial({
      map: tex,
      toneMapped: false,
      transparent: kind === "screen",
      opacity: kind === "screen" ? IDLE_SCREEN_OPACITY : 1,
      depthWrite: kind !== "screen",
      polygonOffset: true,
      polygonOffsetFactor: -1,
      polygonOffsetUnits: -1,
    });
    const mesh = new Mesh(geometry, material);
    mesh.name = kind === "portrait" ? "WebPortrait" : "WebScreenPreview";
    mesh.position.z = 0.0005;
    mesh.renderOrder = 2;
    return { texture: tex, endTexture, geometry, material, mesh, cropX, cropY };
  }, [cached, surface, kind, animated, completed]);

  useEffect(() => {
    invalidate();
  }, [active, invalidate]);

  useEffect(
    () => () => {
      prepared.texture.dispose();
      prepared.endTexture?.dispose();
      prepared.geometry.dispose();
      prepared.material.dispose();
    },
    [prepared],
  );

  useFrame((_, delta) => {
    const portrait = completed && wake?.portrait;
    if (portrait) {
      if (wake.projectedPortrait) surface.visible = !!wake.pose?.hero || wake.pose?.id !== "about";
      const live = portrait.mode === "film" && portrait.canvas && portrait.clip === portrait.desiredClip;
      const fallback = portrait.mode === "completed" || (portrait.mode === "film" && portrait.desiredClip === 5);
      prepared.material.map = fallback && !live ? prepared.endTexture : prepared.texture;
      const image = live ? portrait.canvas! : cached.image;
      if (prepared.texture.image !== image || (live && paintedRevision.current !== portrait.revision)) {
        if (prepared.texture.image !== image) {
          prepared.texture.dispose();
        }
        prepared.texture.image = image;
        prepared.texture.needsUpdate = true;
        paintedRevision.current = portrait.revision;
      }
      return;
    }

    const engaged = active || (wake?.pose?.id === id && (wake?.pose?.approach ?? 0) > 0.04);
    const target = kind === "screen" ? (engaged ? 1 : IDLE_SCREEN_OPACITY) : engaged ? 1 : 0;
    const next = reducedMotion ? target : MathUtils.damp(amount.current, target, 13, Math.min(delta, 0.06));
    amount.current = Math.abs(next - target) < 0.0005 ? target : next;

    if (kind === "screen") {
      prepared.material.opacity = amount.current;
      prepared.mesh.visible = amount.current > 0.001;
    } else {
      const scale = wake ? 1 + amount.current * 0.024 : 1;
      prepared.mesh.position.z = 0.0005 + amount.current * 0.003;
      prepared.texture.repeat.set(prepared.cropX / scale, prepared.cropY / scale);
      prepared.texture.offset.set((1 - prepared.texture.repeat.x) / 2, (1 - prepared.texture.repeat.y) / 2);
    }

    if (amount.current !== target) invalidate();
  });

  return createPortal(<primitive object={prepared.mesh} dispose={null} />, surface);
}
