import * as THREE from 'three';

const ROOM_ITEM_RADIUS = 10;
const RELIST_SECONDS = 2;

export function createSealedRoomCulling({ renderer, scene, camera, rooms, keep, openSide }) {
  const frustum = new THREE.Frustum();
  const view = new THREE.Matrix4();
  const sphere = new THREE.Sphere();
  const box = new THREE.Box3();
  const corner = new THREE.Vector3();
  const center = new THREE.Vector3();
  const walls = Array.from({ length: 5 }, () => new THREE.Plane());
  const edge = Array.from({ length: 4 }, () => new THREE.Vector3());
  const meshes = [];
  const hidden = [];
  let room = null;
  let listedAt = -Infinity;

  function unhide() {
    for (const { mesh, mask } of hidden) mesh.layers.mask = mask;
    hidden.length = 0;
  }

  const { shadowMap } = renderer;
  const drawShadows = shadowMap.render.bind(shadowMap);
  shadowMap.render = (...args) => {
    unhide();
    drawShadows(...args);
  };

  function list() {
    meshes.length = 0;
    const visit = (node) => {
      if (!node.visible || keep.includes(node)) return;
      if (node.isMesh && node.frustumCulled) meshes.push(node);
      for (const child of node.children) visit(child);
    };
    visit(scene);
  }

  const shapeOf = (mesh) => (mesh.boundingSphere === undefined ? mesh.geometry : mesh);

  function sphereOf(mesh) {
    const shape = shapeOf(mesh);
    if (shape.boundingSphere === null) shape.computeBoundingSphere();
    return sphere.copy(shape.boundingSphere).applyMatrix4(mesh.matrixWorld);
  }

  function boxOf(mesh) {
    const shape = shapeOf(mesh);
    if (shape.boundingBox === null) shape.computeBoundingBox();
    return box.copy(shape.boundingBox).applyMatrix4(mesh.matrixWorld);
  }

  function aimWalls(eye, corners) {
    edge.forEach((point, i) => point.copy(corners[i]));
    center.copy(edge[0]).add(edge[2]).multiplyScalar(0.5);
    for (let i = 0; i < 4; i++) {
      walls[i].setFromCoplanarPoints(eye, edge[i], edge[(i + 1) % 4]);
      if (walls[i].distanceToPoint(center) < 0) walls[i].negate();
    }
    walls[4].setFromCoplanarPoints(edge[0], edge[1], edge[2]);
    if (walls[4].distanceToPoint(eye) > 0) walls[4].negate();
  }

  function behindWalls(mesh, bounds) {
    let whole = true;
    for (const wall of walls) {
      const distance = wall.distanceToPoint(bounds.center);
      if (distance < 0) return false;
      if (distance < bounds.radius) whole = false;
    }
    if (whole) return true;
    boxOf(mesh);
    for (let i = 0; i < 8; i++) {
      corner.set(i & 1 ? box.max.x : box.min.x, i & 2 ? box.max.y : box.min.y, i & 4 ? box.max.z : box.min.z);
      for (const wall of walls) if (wall.distanceToPoint(corner) < 0) return false;
    }
    return true;
  }

  function seen(mesh, { doorway, open }) {
    const bounds = sphereOf(mesh);
    if (bounds.radius < ROOM_ITEM_RADIUS && room.box.intersectsSphere(bounds)) return true;
    if (doorway && rooms.throughDoor(bounds) && rooms.throughDoor(boxOf(mesh)) && frustum.intersectsBox(box)) return true;
    return !!open && !behindWalls(mesh, bounds);
  }

  return {
    apply(t, visiting) {
      unhide();
      rooms.update(camera);
      const open = visiting && !rooms.sealed ? openSide(camera.position) : null;
      const next = rooms.sealed ?? (open ? rooms.sealable : null);
      if (next !== room || t - listedAt > RELIST_SECONDS) {
        room = next;
        listedAt = t;
        if (room) list();
      }
      if (!room) return;
      camera.updateMatrixWorld();
      frustum.setFromProjectionMatrix(view.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse));
      if (open) {
        aimWalls(camera.position, open.corners);
        rooms.aimAt(room, camera.position);
      }
      const look = { open, doorway: (!open || open.doorShown) && frustum.intersectsBox(room.doorway) };
      for (const mesh of meshes) {
        if (seen(mesh, look)) continue;
        hidden.push({ mesh, mask: mesh.layers.mask });
        mesh.layers.mask = 0;
      }
    },
  };
}
