import type * as T from 'three'
import type {Block} from '../../../engine/types.ts'

// The trellis is a wall of standing tiles seen from the front. The engine's key light comes from
// above, so front faces render mid-grey and read as "grey blocks". Light every face that looks
// down +z as flat paper (its own colour, unshaded); the sides keep normal shading and the hairline.
type Entry = {spec: Block, mesh: T.Mesh<T.BufferGeometry, T.MeshStandardMaterial>}
export function paper(world: unknown) {
  const blocks = (world as {blocks: Map<string, Entry>}).blocks
  for (const e of blocks.values()) {
    if (e.spec.shape === 'sphere') continue
    const m = e.mesh.material
    if (!m || m.userData.hmmPaper) continue
    m.userData.hmmPaper = true
    const base = m.onBeforeCompile.bind(m)
    m.customProgramCacheKey = () => 'hmm11-paper'
    m.onBeforeCompile = (s, r) => {
      base(s, r)
      s.vertexShader = 'varying float hmmFace;\n' + s.vertexShader.replace('#include <begin_vertex>', `#include <begin_vertex>
        #ifdef USE_INSTANCING
          hmmFace = normalize(mat3(modelMatrix) * mat3(instanceMatrix) * normal).z;
        #else
          hmmFace = normalize(mat3(modelMatrix) * normal).z;
        #endif`)
      s.fragmentShader = 'varying float hmmFace;\n' + s.fragmentShader.replace('float bright=dot(outgoingLight',
        'if(hmmFace>.9) outgoingLight=mix(outgoingLight,diffuseColor.rgb*.985,.9);\n      float bright=dot(outgoingLight')
    }
    m.needsUpdate = true
  }
}
