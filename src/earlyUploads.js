const imageReady = ({ image }) => !!image && image.complete !== false;

export function uploadBeforeDrawing(renderer) {
  const { shadowMap } = renderer;
  const drawShadows = shadowMap.render.bind(shadowMap);

  function upload(texture) {
    if (texture.version === 0 || texture.isRenderTargetTexture || !imageReady(texture)) return;
    if (renderer.properties.get(texture).__version !== texture.version) renderer.initTexture(texture);
  }

  function uploadMaterial(material) {
    for (const key in material) if (material[key]?.isTexture) upload(material[key]);
    for (const key in material.uniforms) if (material.uniforms[key].value?.isTexture) upload(material.uniforms[key].value);
  }

  function uploadSkeleton(skeleton) {
    if (skeleton.boneTexture === null) skeleton.computeBoneTexture();
    upload(skeleton.boneTexture);
  }

  shadowMap.render = (lights, scene, camera) => {
    drawShadows(lights, scene, camera);
    const { opaque, transmissive, transparent } = renderer.renderLists.get(scene, 0);
    const done = new Set();
    for (const items of [opaque, transmissive, transparent]) {
      for (const { object, material } of items) {
        if (object.isSkinnedMesh) uploadSkeleton(object.skeleton);
        if (done.has(material)) continue;
        done.add(material);
        uploadMaterial(material);
      }
    }
  };
}
