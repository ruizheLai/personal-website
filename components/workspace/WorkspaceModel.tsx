"use client";
import { lazy, Suspense, useEffect, useMemo, useRef, type RefObject } from "react";
import { useFrame, useThree, type ThreeEvent } from "@react-three/fiber";
import { useGLTF, useTexture } from "@react-three/drei";
import { Mesh, MeshBasicMaterial, MeshStandardMaterial, Object3D, OrthographicCamera, ShadowMaterial, Vector3, type Material } from "three";
import { INTERACTIONS, MODEL_URL, type Interaction, type InteractionId, type SurfaceRect } from "@/lib/workspace-config";
import CameraController, { type FocusCommand } from "./CameraController";
import ChairController from "./ChairController";
import { SECONDARY_OBJECTS, type SecondaryId } from "@/lib/secondary-config";
import type { SecondaryState } from "./secondary/useSecondaryInteractions";
import type { SecondaryElements } from "./secondary/SecondaryOverlay";
import BackpackInteraction from "./secondary/BackpackInteraction";
import MugInteraction from "./secondary/MugInteraction";
import SecondaryProjection from "./secondary/SecondaryProjection";
import BackpackIcons from "./secondary/BackpackIcons";
import { backpackLayout } from "@/lib/backpack-layout";
import PhysicsBoundary from "./secondary/PhysicsBoundary";
import SurfaceArtwork from "./SurfaceArtwork";
import { journeyTextures, type JourneyDriver } from "./journey";

const TrashBinPhysics = lazy(() => import("./secondary/TrashBinPhysics"));
export type OverlayElements = Partial<Record<InteractionId, HTMLDivElement | null>>;
export type SurfaceRects = Partial<Record<InteractionId, SurfaceRect>>;

function interactionFor(object: Object3D): Interaction | undefined {
  for (let current: Object3D | null = object; current; current = current.parent) {
    const match = INTERACTIONS.find(interaction => interaction.assembly === current.name);
    if (match) return match;
  }
}

function secondaryFor(object: Object3D): SecondaryId | null {
  for (let current: Object3D | null = object; current; current = current.parent) {
    const found = (Object.entries(SECONDARY_OBJECTS) as [SecondaryId, string][]).find(([, name]) => name === current!.name);
    if (found) return found[0];
  }
  return null;
}

export default function WorkspaceModel({
  reducedMotion,
  onReady,
  sceneReady,
  small,
  active,
  hovered,
  command,
  onSettled,
  onHoverChange,
  onActivate,
  onReset,
  overlays,
  rects,
  secondary,
  secondaryElements,
  visible,
  driver,
}: {
  reducedMotion: boolean;
  onReady: () => void;
  sceneReady: boolean;
  small: boolean;
  active: InteractionId | null;
  hovered: InteractionId | null;
  command: FocusCommand;
  onSettled: () => void;
  onHoverChange: (value: InteractionId | null) => void;
  onActivate: (id: InteractionId) => void;
  onReset: () => void;
  overlays: RefObject<OverlayElements>;
  rects: RefObject<SurfaceRects>;
  secondary: SecondaryState;
  secondaryElements: RefObject<SecondaryElements>;
  visible: boolean;
  driver?: JourneyDriver;
}) {
  const asset = useGLTF(MODEL_URL);
  const textures = useTexture(driver?.textures ?? (driver ? journeyTextures : INTERACTIONS.map(item => item.image)));
  const { gl, invalidate, size, events } = useThree();
  const frames = useRef(0);
  const canvasBounds = useRef({ left: 0, top: 0 });
  const scratchPoint = useMemo(() => new Vector3(), []);
  const animatedPortrait = Boolean(driver?.portrait);
  const whiteWorkspace = Boolean(driver?.whiteWorkspace);

  useEffect(() => {
    const updateBounds = () => {
      const rect = gl.domElement.getBoundingClientRect();
      canvasBounds.current.left = rect.left;
      canvasBounds.current.top = rect.top;
    };
    updateBounds();
    const observer = typeof ResizeObserver !== "undefined" ? new ResizeObserver(updateBounds) : null;
    observer?.observe(gl.domElement);
    window.addEventListener("resize", updateBounds, { passive: true });
    return () => {
      observer?.disconnect();
      window.removeEventListener("resize", updateBounds);
    };
  }, [gl]);

  const prepared = useMemo(() => {
    const model = asset.scene.clone(true);
    const ownedMaterials: Material[] = [];
    model.traverse(object => {
      if (!(object instanceof Mesh)) return;
      const environment = object.name === "Floor" || object.name === "SeamlessWall";
      object.castShadow = !environment && !(whiteWorkspace && object.name === "FrameArtwork");
      object.receiveShadow = true;
      const originals = Array.isArray(object.material) ? object.material : [object.material];
      const materials = originals.map(original => {
        const material =
          whiteWorkspace && environment
            ? new MeshBasicMaterial({ color: "#ffffff", toneMapped: false, side: original.side })
            : original.clone();
        ownedMaterials.push(material);
        if (material instanceof MeshStandardMaterial) {
          if (environment) material.emissive.setRGB(3.5, 3.5, 3.5);
          if (object.name === "MonitorScreen" || object.name === "PhoneScreen") {
            material.color.set("#070a0c");
            material.emissive.set(0);
            material.roughness = 0.18;
            material.metalness = 0.2;
          }
        }
        return material;
      });
      object.material = Array.isArray(object.material) ? materials : materials[0];
    });
    if (animatedPortrait) {
      for (const name of ["FrameBacking", "FrameBottom", "FrameLeft", "FrameRight", "FrameTop"]) {
        const piece = model.getObjectByName(name);
        if (piece instanceof Mesh) {
          piece.visible = false;
          piece.castShadow = false;
          piece.raycast = () => {};
        }
      }
    }
    const graphic = model.getObjectByName("ArtworkGraphic");
    if (graphic) graphic.visible = false;
    model.updateMatrixWorld(true);
    const chair = model.getObjectByName("Chair_Root");
    const camera = model.getObjectByName("WorkspaceCamera");
    const floor = model.getObjectByName("Floor");
    if (!chair || chair.userData.rotation_axis_gltf !== "Y") throw new Error("The chair hierarchy or Y-up pivot is missing.");
    if (!(camera instanceof OrthographicCamera) || !(floor instanceof Mesh)) throw new Error("Workspace camera or floor missing.");

    const surfaces = {} as Record<InteractionId, Mesh>;
    const corners = {} as Record<InteractionId, Vector3[]>;
    for (const item of INTERACTIONS) {
      const mesh = model.getObjectByName(item.surface);
      if (!(mesh instanceof Mesh)) throw new Error("Missing surface: " + item.surface);
      surfaces[item.id] = mesh;
      mesh.geometry.computeBoundingBox();
      const b = mesh.geometry.boundingBox!;
      corners[item.id] = [
        new Vector3(b.min.x, b.min.y, 0.0005),
        new Vector3(b.max.x, b.max.y, 0.0005),
        new Vector3(b.min.x, b.max.y, 0.0005),
        new Vector3(b.max.x, b.min.y, 0.0005),
      ].map(p => mesh.localToWorld(p));
    }

    const shadowMaterial = new ShadowMaterial({ color: "#55554f", opacity: 0.24, depthWrite: false });
    const shadowFloor = new Mesh(floor.geometry, shadowMaterial);
    floor.matrixWorld.decompose(shadowFloor.position, shadowFloor.quaternion, shadowFloor.scale);
    shadowFloor.position.y += 0.001;
    shadowFloor.receiveShadow = true;
    shadowFloor.renderOrder = 1;

    const wallSupport = model.getObjectByName("SeamlessWall");
    if (!(wallSupport instanceof Mesh)) throw new Error("The seamless wall support is missing.");
    const wallShadowMaterial = new ShadowMaterial({ color: "#55554f", opacity: 0.16, depthWrite: false });
    const shadowWall = new Mesh(wallSupport.geometry, wallShadowMaterial);
    wallSupport.matrixWorld.decompose(shadowWall.position, shadowWall.quaternion, shadowWall.scale);
    shadowWall.position.z += 0.001;
    shadowWall.receiveShadow = true;
    shadowWall.renderOrder = 1;

    const secondaryObjects = {} as Record<SecondaryId, Object3D>;
    for (const [id, name] of Object.entries(SECONDARY_OBJECTS)) {
      const object = model.getObjectByName(name);
      if (!object) throw new Error("Missing secondary object: " + name);
      secondaryObjects[id as SecondaryId] = object;
    }

    return {
      model,
      secondaryObjects,
      binSource: secondaryObjects.bin as Mesh,
      chair,
      camera,
      ownedMaterials,
      surfaces,
      corners,
      shadowFloor,
      shadowMaterial,
      shadowWall,
      wallShadowMaterial,
    };
  }, [asset.scene, animatedPortrait, whiteWorkspace]);

  useEffect(
    () => () => {
      prepared.ownedMaterials.forEach(material => material.dispose());
      prepared.shadowMaterial.dispose();
      prepared.wallShadowMaterial.dispose();
    },
    [prepared],
  );

  useEffect(() => {
    gl.domElement.style.cursor = secondary.dragging ? "grabbing" : hovered || secondary.hovered ? "pointer" : "";
    return () => {
      gl.domElement.style.cursor = "";
    };
  }, [hovered, secondary.hovered, secondary.dragging, gl]);

  useFrame(({ camera, size }) => {
    if (frames.current < 3 && size.width > 0 && size.height > 0) {
      frames.current++;
      if (frames.current === 3) onReady();
      else invalidate();
    }
    camera.updateMatrixWorld();
    const pose = driver?.textures ? driver.pose : null;
    if (pose && !driver?.portal) return;

    const bounds = canvasBounds.current;
    for (const item of INTERACTIONS) {
      if (pose && item.id !== pose.id) continue;
      let minX = Infinity;
      let maxX = -Infinity;
      let minY = Infinity;
      let maxY = -Infinity;
      for (const corner of prepared.corners[item.id]) {
        scratchPoint.copy(corner).project(camera);
        const sx = (scratchPoint.x * 0.5 + 0.5) * size.width;
        const sy = (-scratchPoint.y * 0.5 + 0.5) * size.height;
        if (sx < minX) minX = sx;
        if (sx > maxX) maxX = sx;
        if (sy < minY) minY = sy;
        if (sy > maxY) maxY = sy;
      }
      const left = minX;
      const top = minY;
      const width = maxX - minX;
      const height = maxY - minY;
      if (pose) {
        driver?.project(item.id, { left, top, width, height });
        continue;
      }
      rects.current[item.id] = { left: bounds.left + left, top: bounds.top + top, width, height };
      driver?.project(item.id, rects.current[item.id]!);
      const element = overlays.current[item.id];
      if (element) {
        element.style.transform = `translate3d(${left + width / 2}px,${top + height / 2}px,0)`;
        element.style.opacity = "1";
      }
    }
  });

  useEffect(() => {
    if (!secondary.enabled || command.id) return;
    const frame = requestAnimationFrame(() => events.update?.());
    return () => cancelAnimationFrame(frame);
  }, [secondary.enabled, command.id, events]);

  const bagLayout = useMemo(() => backpackLayout(prepared.secondaryObjects.backpack, size.width < 768), [prepared, size.width < 768]);

  const move = (event: ThreeEvent<PointerEvent>) => {
    event.stopPropagation();
    if (secondary.dragging) return;
    if (event.pointerType !== "touch") {
      onHoverChange(interactionFor(event.object)?.id ?? null);
      secondary.hover(secondaryFor(event.object));
    }
  };

  const click = (event: ThreeEvent<MouseEvent>) => {
    event.stopPropagation();
    if (event.button !== 0 || secondary.dragging || secondary.clickSuppressed()) return;
    const interaction = interactionFor(event.object);
    const secondaryId = secondaryFor(event.object);
    if (secondaryId) secondary.activate(secondaryId);
    else {
      secondary.closeBag();
      if (interaction) onActivate(interaction.id);
      else onReset();
    }
  };

  return (
    <>
      <CameraController
        referenceCamera={prepared.camera}
        surfaces={prepared.surfaces}
        backpackBounds={bagLayout.bounds}
        command={command}
        reducedMotion={reducedMotion}
        onSettled={onSettled}
        interactionLocked={secondary.dragging}
        driver={driver}
      />
      {sceneReady && (
        <PhysicsBoundary>
          <Suspense fallback={null}>
            <TrashBinPhysics
              source={prepared.binSource}
              anchors={prepared.secondaryObjects}
              state={secondary}
              elements={secondaryElements}
              journey={driver?.textures ? driver : undefined}
            />
          </Suspense>
        </PhysicsBoundary>
      )}
      <BackpackInteraction model={prepared.model} open={secondary.bagOpen} reducedMotion={reducedMotion} />
      <MugInteraction
        mug={prepared.secondaryObjects.mug}
        hovered={secondary.hovered === "mug"}
        pulse={secondary.mugPulse}
        reducedMotion={reducedMotion}
        visible={visible && !command.id}
      />
      {sceneReady && (
        <Suspense fallback={null}>
          <BackpackIcons
            layout={bagLayout}
            state={secondary}
            elements={secondaryElements}
            reducedMotion={reducedMotion}
            visible={visible}
            small={small}
          />
        </Suspense>
      )}
      <SecondaryProjection objects={prepared.secondaryObjects} elements={secondaryElements} journey={driver?.textures ? driver : undefined} />
      <ChairController chair={prepared.chair} reducedMotion={reducedMotion} />
      <primitive
        object={prepared.model}
        dispose={null}
        onPointerMove={move}
        onPointerOut={() => {
          onHoverChange(null);
          secondary.hover(null);
        }}
        onClick={click}
      />
      <primitive object={prepared.shadowFloor} dispose={null} />
      <primitive object={prepared.shadowWall} dispose={null} />
      {INTERACTIONS.map((item, index) => (
        <SurfaceArtwork
          key={item.id}
          surface={prepared.surfaces[item.id]}
          texture={textures[index]}
          completed={item.id === "about" ? textures[3] : undefined}
          kind={item.id === "about" ? "portrait" : "screen"}
          active={Boolean(driver && !driver.textures) || active === item.id || command.id === item.id}
          wake={driver?.textures ? driver : undefined}
          id={item.id}
          reducedMotion={reducedMotion}
        />
      ))}
    </>
  );
}
