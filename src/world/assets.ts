/** Photographs and pre-drawn pictures every place shares: trees, walls, roofs, ground and skies. */
import * as THREE from 'three';
import { image, limit, pictureStack } from './load';

export interface Assets {
  trees: THREE.Texture; treeNormals: THREE.Texture;
  /** Twigs with photographed leaves, and bark. */
  sprigs: THREE.Texture;
  /** Eight wall skins (facade.ts names them): light and dark only, the colour is the building's own. Alpha is roughness. */
  skins: THREE.DataArrayTexture; skinNormals: THREE.DataArrayTexture;
  /** 0 slate, 1 red metal, 2 green metal, 3 clay tile, 4 gravel, 5 concrete. */
  roofs: THREE.DataArrayTexture;
  /** 0 lawn, 1 earth, 2 asphalt, 3 paving, 4 clover. */
  ground: THREE.DataArrayTexture;
}

export async function loadAssets(fine: boolean): Promise<Assets> {
  const wall = fine ? 1024 : 512, usual = limit.px;
  limit.px = Math.max(usual, 2048); // the trees keep their leaves on phones too
  const [trees, treeNormals, sprigs, skins, skinNormals, roofs, ground] = await Promise.all([
    image('trees.webp'), image('trees_n.webp', { color: false }), image('sprigs.webp', { aniso: fine ? 8 : 4 }),
    pictureStack('skins.webp', 8, wall, { alpha: 'skins_r.webp' }), pictureStack('skins_n.webp', 8, fine ? 512 : 256, { color: false }),
    pictureStack('roofs.webp', 6, fine ? 512 : 256), pictureStack('ground.webp', 5, 512),
  ]);
  limit.px = usual;
  return { trees, treeNormals, sprigs, skins, skinNormals, roofs, ground };
}
