import * as THREE from 'three';

const TRANSFORM_SIZE = 10;
const current = new Float64Array(TRANSFORM_SIZE);

function readTransform(object) {
  object.position.toArray(current, 0);
  object.quaternion.toArray(current, 3);
  object.scale.toArray(current, 7);
  return current;
}

function sameValues(a, b) {
  for (let i = 0; i < a.length; i++) if (a[i] !== b[i]) return false;
  return true;
}

export function skipUnchangedMatrices() {
  const proto = THREE.Object3D.prototype;
  const add = proto.add;

  proto.updateMatrix = function updateMatrix() {
    const transform = readTransform(this);
    if (this.composedFrom && sameValues(this.composedFrom, transform)) return;
    (this.composedFrom ??= new Float64Array(TRANSFORM_SIZE)).set(transform);
    this.matrix.compose(this.position, this.quaternion, this.scale);
    this.matrixWorldNeedsUpdate = true;
  };

  proto.add = function addObjects(...objects) {
    for (const object of objects) if (object) object.composedFrom = null;
    return add.apply(this, objects);
  };
}
