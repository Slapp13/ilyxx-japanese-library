// Membaca model siap pakai (data/dunia-ringan.bin): isi gzip berisi kepala JSON, lalu data mentah untuk kartu grafis.
const views = { f: Float32Array, i: Uint32Array, s: Uint16Array };
export function readPack(buffer) {
  const size = new DataView(buffer).getUint32(0, true), head = JSON.parse(new TextDecoder().decode(new Uint8Array(buffer, 4, size))), base = 4 + size + ((4 - (size % 4)) % 4);
  const view = ([type, from, count]) => new views[type](buffer, base + from, count), shape = (one) => ({ points: view(one.p), index: view(one.i), life: one.l && view(one.l) });
  return { shape: (id) => (head.shapes[id] ? shape(head.shapes[id]) : null), planet: () => ({ soil: shape(head.planet.soil), wave: shape(head.planet.wave), rails: shape(head.planet.rails), kinds: head.planet.kinds, props: view(head.planet.props) }) };
}
// null berarti perangkat tidak bisa membukanya; model lalu dirakit di tempat.
export async function loadPack() {
  try {
    if (typeof DecompressionStream === "undefined") return null;
    const response = await fetch(new URL("../../data/dunia-ringan.bin", import.meta.url)); if (!response.ok) return null;
    return readPack(await new Response(response.body.pipeThrough(new DecompressionStream("gzip"))).arrayBuffer());
  } catch (error) { console.warn("Model siap pakai tidak terbaca, dirakit di perangkat", error); return null; }
}
