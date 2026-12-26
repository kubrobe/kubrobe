/** Photographs and pre-drawn pictures every place shares: trees, walls, roofs, ground and skies. */
import * as THREE from 'three';
import { image, limit, pictureStack } from './load';

export interface Assets {
  trees: THREE.Texture; treeNormals: THREE.Texture;
  /** Eight facades, 0 flats, 1 house, 2 public, 3 shed, 4 Korean flats, 5 brick villa, 6 glass, 7 ribbon office. Alpha marks the glass. */
  walls: THREE.DataArrayTexture; wallNormals: THREE.DataArrayTexture;
  /** 0 slate, 1 red metal, 2 green metal, 3 clay tile, 4 gravel, 5 concrete. */
  roofs: THREE.DataArrayTexture;
  /** 0 grass, 1 earth, 2 asphalt, 3 paving. */
  ground: THREE.DataArrayTexture;
}

export async function loadAssets(fine: boolean): Promise<Assets> {
  const wall = fine ? 1024 : 512, usual = limit.px;
  limit.px = Math.max(usual, 2048); // the trees keep their leaves on phones too
  const [trees, treeNormals, walls, wallNormals, roofs, ground] = await Promise.all([
    image('trees.webp'), image('trees_n.webp', { color: false }),
    pictureStack('walls.webp', 8, wall, { alpha: 'walls_g.webp' }), pictureStack('walls_n.webp', 8, fine ? 512 : 256, { color: false }),
    pictureStack('roofs.webp', 6, fine ? 512 : 256), pictureStack('ground.webp', 4, fine ? 512 : 256),
  ]);
  limit.px = usual;
  return { trees, treeNormals, walls, wallNormals, roofs, ground };
}
