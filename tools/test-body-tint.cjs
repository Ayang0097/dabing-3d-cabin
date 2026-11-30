const assert = require('node:assert/strict');
const {readFileSync} = require('node:fs');
const {test} = require('node:test');
const vm = require('node:vm');
const path = require('node:path');
const T = require('../vendor/three.min.js');
// Exercise the actual whole-look material hook without a WebGL context.
const source = readFileSync(path.join(__dirname, '../bot-accessories.js'), 'utf8');
const start = source.indexOf('  function tintWholeLook(');
const end = source.indexOf('  // Intersect a viewing ray', start);
const tintWholeLook = vm.runInNewContext(source.slice(start, end) + '\ntintWholeLook', {
  T, CabinBotArt:{palette:{green:'#27d875'}}
});
function compile(color, shell) {
  const original = new T.MeshStandardMaterial();
  const root = new T.Group();
  root.userData.referenceProjection = true;
  const mesh = new T.Mesh(new T.BufferGeometry(), original);
  root.add(mesh);
  tintWholeLook(root, new T.Color(color), false, shell);
  const shader = {uniforms:{}, vertexShader:'#include <common>\n#include <begin_vertex>', fragmentShader:'#include <common>\n#include <map_fragment>\n#include <emissivemap_fragment>'};
  mesh.material.onBeforeCompile(shader);
  assert.notEqual(mesh.material, original, 'tint must not mutate the shared outfit material');
  assert.equal(original.color.getHexString(), 'ffffff');
  return shader;
}
test('black and gray keep the reference brightness instead of normalizing to white', () => {
  const black = compile('#151515').uniforms.cabinBodyTint.value;
  const gray = compile('#4b5054').uniforms.cabinBodyTint.value;
  const reference = new T.Color('#27d875').g;
  assert.equal(black.clone().multiplyScalar(reference).getHexString(), '151515');
  assert.equal(gray.clone().multiplyScalar(reference).getHexString(), '4b5054');
  assert(black.g < gray.g / 5, 'black must remain visibly darker than gray');
  assert(black.r < .02 && gray.r < .15, 'dark shells must not become a near-white tint');
});
test('other palette colors retain brightness, hue and the native-green bypass', () => {
  for(const hex of ['#438bff','#f74b55','#a4724d','#ad65f4','#27d875']) {
    const shader=compile(hex);
    assert.equal(shader.uniforms.cabinBodyTint.value.clone().multiplyScalar(new T.Color('#27d875').g).getHexString(), hex.slice(1));
    assert.equal(shader.uniforms.cabinNativeGreen.value, hex === '#27d875' ? 1 : 0);
  }
});

test('dressed skin inherits the undressed finish without changing fabric material', () => {
  const finish={roughness:.31,emissiveIntensity:.17,envMapIntensity:.42};
  const shader=compile('#4b5054',finish);
  assert.deepEqual(shader.uniforms.cabinShellFinish.value.toArray(), [.31,.17,.42]);
  assert.equal(shader.uniforms.cabinBodyColor.value.getHexString(),'4b5054');
});
