import * as THREE from 'three';

const ROOM_ITEM_RADIUS = 10;
const RELIST_SECONDS = 2;

function createCover() {
  const walls = Array.from({ length: 5 }, () => new THREE.Plane());
  const edge = Array.from({ length: 4 }, () => new THREE.Vector3());
  const center = new THREE.Vector3();
  const corner = new THREE.Vector3();
  let active = false;

  return {
    aim(eye, corners) {
      active = !!corners;
      if (!active) return;
      edge.forEach((point, i) => point.copy(corners[i]));
      center.copy(edge[0]).add(edge[2]).multiplyScalar(0.5);
      for (let i = 0; i < 4; i++) {
        walls[i].setFromCoplanarPoints(eye, edge[i], edge[(i + 1) % 4]);
        if (walls[i].distanceToPoint(center) < 0) walls[i].negate();
      }
      walls[4].setFromCoplanarPoints(edge[0], edge[1], edge[2]);
      if (walls[4].distanceToPoint(eye) > 0) walls[4].negate();
    },
    hides(bounds, boxOf) {
      if (!active) return false;
      let whole = true;
      for (const wall of walls) {
        const distance = wall.distanceToPoint(bounds.center);
        if (distance < 0) return false;
        if (distance < bounds.radius) whole = false;
      }
      if (whole) return true;
      const box = boxOf();
      for (let i = 0; i < 8; i++) {
        corner.set(i & 1 ? box.max.x : box.min.x, i & 2 ? box.max.y : box.min.y, i & 4 ? box.max.z : box.min.z);
        for (const wall of walls) if (wall.distanceToPoint(corner) < 0) return false;
      }
      return true;
    },
  };
}

export function createSealedRoomCulling({ renderer, scene, camera, rooms, house, openSide, solidSide, lid }) {
  const frustum = new THREE.Frustum();
  const view = new THREE.Matrix4();
  const sphere = new THREE.Sphere();
  const box = new THREE.Box3();
  const side = createCover();
  const ceiling = createCover();
  const outside = [];
  const outer = [];
  const inner = [];
  const hidden = [];
  let listed = false;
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

  function gather(root, meshes, skip) {
    meshes.length = 0;
    const visit = (node) => {
      if (!node.visible || node === skip) return;
      if (node.isMesh && node.frustumCulled) meshes.push(node);
      for (const child of node.children) visit(child);
    };
    visit(root);
  }

  function list() {
    gather(scene, outside, house.root);
    gather(house.inside, inner);
    outer.splice(0, outer.length, ...house.outer());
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

  const throughDoor = (mesh, bounds) => rooms.throughDoor(bounds) && rooms.throughDoor(boxOf(mesh)) && frustum.intersectsBox(box);

  function cull(meshes, seen) {
    for (const mesh of meshes) {
      if (mesh.layers.mask === 0 || seen(mesh, sphereOf(mesh))) continue;
      hidden.push({ mesh, mask: mesh.layers.mask });
      mesh.layers.mask = 0;
    }
  }

  function fromInside(room, open) {
    const doorway = (!open || open.doorShown) && frustum.intersectsBox(room.doorway);
    side.aim(camera.position, open?.corners);
    const roofed = lid(camera.position);
    ceiling.aim(camera.position, roofed);
    if (open) rooms.aimAt(room, camera.position);
    const seenOutside = (mesh, bounds) => (doorway && throughDoor(mesh, bounds)) || (!!open && !side.hides(bounds, () => boxOf(mesh)));
    cull(outside, (mesh, bounds) => (bounds.radius < ROOM_ITEM_RADIUS && room.box.intersectsSphere(bounds)) || seenOutside(mesh, bounds));
    if (roofed) cull(outer, (mesh, bounds) => seenOutside(mesh, bounds) && !ceiling.hides(bounds, () => boxOf(mesh)));
  }

  function fromOutside(room, solid) {
    const doorway = solid.doorShown && frustum.intersectsBox(room.doorway);
    side.aim(camera.position, solid.corners);
    if (doorway) rooms.aimAt(room, camera.position, true);
    const covered = (mesh, bounds) => side.hides(bounds, () => boxOf(mesh));
    cull(outside, (mesh, bounds) => !covered(mesh, bounds) || (doorway && room.box.intersectsSphere(bounds) && throughDoor(mesh, bounds)));
    cull(outer, (mesh, bounds) => !covered(mesh, bounds));
    cull(inner, (mesh, bounds) => (doorway && throughDoor(mesh, bounds)) || !room.shell.containsBox(boxOf(mesh)));
  }

  return {
    apply(t, visiting) {
      unhide();
      rooms.update(camera);
      const room = rooms.sealable;
      const open = visiting && !rooms.sealed ? openSide(camera.position) : null;
      const solid = !visiting && !rooms.sealed && house.root.visible ? solidSide(camera.position) : null;
      const active = !!(rooms.sealed || open || solid);
      if (active && (!listed || t - listedAt > RELIST_SECONDS)) {
        listedAt = t;
        list();
      }
      listed = active;
      if (!active) return;
      camera.updateMatrixWorld();
      frustum.setFromProjectionMatrix(view.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse));
      if (solid) fromOutside(room, solid);
      else fromInside(room, open);
    },
  };
}
