// From the repository root, export the drawing as JSON with:
// node --input-type=module -e 'import { hogwarts } from "./lib/art/hogwarts.mjs"; console.log(JSON.stringify(hogwarts()))'
// One pen stroke per string. Coordinates are in a 360 × 320 sketchbook.
function spire(x, y, w, h) {
  return `M${x-w} ${y} Q${x-2} ${y-h*.68} ${x} ${y-h} L${x+w} ${y+1} Q${x} ${y-2} ${x-w} ${y}`;
}

function arch(x, y, w, h) {
  return `M${x} ${y} q-1 ${-h*.82} ${w/2} ${-h} q${w*.58} ${h*.2} ${w/2} ${h-1}`;
}

function star(x, y, r) {
  return `M${x} ${y-r} q1 ${r-1} ${r*.72} ${r} q${-r*.64} 1 ${-r*.72} ${r} q-1 ${1-r} ${-r*.72} ${-r} q${r*.6} -1 ${r*.72} ${-r}Z`;
}

export function hogwarts() {
  return {
    viewBox: "0 0 360 320",
    strokes: [
      // Moon and stars
      "M292 44 C260 46 266 88 300 75 Q274 68 292 44Z",
      star(98, 64, 9), star(54, 96, 5), star(316, 117, 6),
      // Main tower and its projecting turret
      "M164 121 Q182 82 198 20 Q215 82 228 120 Q195 113 164 121",
      "M167 122 l1 18 M225 121 L224 202",
      spire(169, 91, 8, 30), "M164 92 L165 117 M174 92 l0 3",
      "M183 137 l0 8 M194 135 l0 8 M205 135 l0 8",
      // Great Hall
      "M51 192 L72 159 Q121 148 164 141 L169 153",
      "M52 193 Q101 185 160 176 M55 193 L54 232",
      spire(65, 148, 7, 28), "M59 149 L59 179 M71 149 L71 160",
      spire(116, 135, 7, 34), "M111 136 L111 154 M121 136 L121 148",
      ...[0,1,2,3].map(i => arch(70+i*23, 220-i*4, 9, 23)),
      spire(174, 175, 13, 34), "M164 175 L164 218 M184 176 L184 213 M174 185 l0 7",
      // Distant roof, bridge tower and viaduct
      "M185 198 L201 198 L204 189 L210 205 M225 185 L236 179 L243 188",
      spire(251, 171, 11, 35), "M243 172 L244 227 M259 172 L260 226 M252 183 l0 6",
      "M240 227 Q288 224 347 234",
      ...[0,1,2].map(i => `M${250+i*32} ${260+i*6} V${248+i*3} c0 -19 24 -19 24 0 V${267+i*6}`),
      // Broken contours of the cliff
      "M12 276 L24 266 L36 247 L50 242 L55 231 L95 224 L123 225 L136 219 Q150 216 165 218 L177 231 L180 239",
      "M38 299 L53 279 L64 273 L77 246 L86 242",
      "M182 218 L199 206 L219 204 L237 214 L241 253 L247 259",
      "M113 293 L137 277 L152 249 L176 239 L192 240 L207 256 L237 259 L268 274 L285 275 L295 288 L326 296",
    ],
  };
}
