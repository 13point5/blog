// Each drawing is plain data, in the same coordinate system as its SVG viewBox.
// Run in Node or render on the server. No browser APIs or random values.
const repeat = (count, draw) => Array.from({ length: count }, (_, i) => draw(i));

const terminal = {
  viewBox: "0 0 56 56",
  strokes: [
    "M6 8Q7 6 11 6L44 5Q50 5 50 9L49 39Q49 42 46 42L8 43Q5 43 5 40Z",
    "M11 12Q25 10 44 11L43 33Q28 35 11 34Z",
    "M10 43L6 49Q25 51 49 49L45 42 M35 38h7 M12 38h1",
    "M17 18l5 4-5 5M27 27l8-.3",
  ],
};

function spark(x, y, r) {
  return `M${x} ${y-r} q1 ${r-1} ${r} ${r} q${1-r} 1 ${-r} ${r} q-1 ${1-r} ${-r} ${-r} q${r-1} -1 ${r} ${-r}Z`;
}

// Position the owl by the point where its feet meet the perch.
function owl(x, y) {
  return [
    `M${x} ${y}m-29-51-4-16 19 8q15-6 30-1l18-9-5 19q10 21-5 29-1 20-23 21-21 2-26-20-13-12-4-31Z`,
    `M${x} ${y}m-25-21q24 11 49 0m-41 3q-1 10 9 15m24-13q-1 8-8 13m-13-32 5 6 5-7`,
    ...[-14, 13].map(dx => `M${x+dx-11} ${y-41}a11 11 0 1 0 22 0a11 11 0 1 0 -22 0m13-1v4`),
    `M${x-11} ${y-3}l-1 6m6-6v6m12-6 1 5m5-6 1 5`,
  ];
}

const vibeRL = {
  viewBox: "0 0 660 246",
  description: "An owl watches a vintage computer draw a flowchart beside a rising reward curve.",
  strokes: [
    // Stack of books and a little owl, borrowing the owl from the footer.
    "M102 176L223 174Q217 185 224 197L103 199Q90 189 102 176Z",
    "M107 181L217 180M120 193L216 192M110 187l54-1",
    "M116 155L215 150Q225 161 217 174L117 176Q121 164 116 155Z",
    "M122 160l84-4M123 170l41-2M176 159l1 22 7-6 6 5-1-22",
    ...owl(162, 153),
    // A compact computer, its CRT and disk drive.
    "M252 38Q251 29 263 28L407 26Q414 26 416 35L418 172Q418 181 412 181L258 183Q249 183 250 175Z",
    "M409 26L438 42Q441 44 441 51L442 166L417 179M426 58v67M432 61v63",
    "M267 52Q268 45 278 45L391 44Q400 44 400 52L401 125Q401 132 394 133L274 135Q265 135 265 128Z",
    "M274 124Q273 91 275 54Q327 52 391 53M272 148l12-.3-.3 13-12 .3ZM343 155l55-1M346 158l50-1M390 167h5",
    "M259 184l-3 10 164-1-5-12M420 193l17-13-1-10",
    // The diagram task on the screen.
    "M291 82h29v17h-29Z M351 65h32v16h-32ZM351 99h32v16h-32Z",
    "M320 90h15V73h12m-4-4 4 4-4 4M335 90v17h12m-4-4 4 4-4 4",
    "M298 90h14m46-17h16m-16 34h16M284 113l5 4-5 4m9 0h9",
    // Keyboard and mouse cable.
    "M259 200L404 199L429 222L229 224Z M229 224v5l200-2v-5",
    ...repeat(3, j => `M${260-7*j} ${205+j*6}l${144+j*12}-1`),
    ...repeat(12, i => `M${263+12*i} 204l${i-6} 9`),
    "M438 176C477 172 444 202 486 204M466 220Q470 202 485 202Q500 202 504 219Q488 226 466 220ZM485 203v8m-12 1h26",
    // A pinned training plot and an experimental feedback loop.
    "M477 83l38-6m13-2 37-6 12 78-89 14-11-78M513 72l13-3 4 13-13 3Z",
    "M495 100l7 43 59-11M504 130l8-11 10 6 9-17 9 3 12-22m-9 4 9-4 2 9",
    "M483 55Q422 -2 335 12m8-6-9 6 11 5",
    "M206 95q13-10 22-8m-19 16 17-2M582 70l12-8m-7 19 15-2",
    spark(97,116,8), spark(216,45,11), spark(122,58,4), spark(586,177,9),
    // Loose ink lines ground the objects without framing the page.
    "M53 200Q122 202 238 199M77 206l34-1M451 197q76-1 148 1m-54 6h23M201 230h17m220-1 63-1",
  ],
};

const notebook = {
  viewBox: "0 0 56 56",
  strokes: [
    "M28 16Q19 9 5 11L4 41Q19 39 28 46Q37 39 52 40L51 10Q37 9 28 16V45",
    "M10 20q7-1 13 2M10 27q6-1 13 2M10 34q6-1 13 2M34 21q6-3 12-3M34 28q6-3 12-3M34 35q6-3 12-3",
  ],
};

const openBook = {
  viewBox: "0 0 300 106",
  description: "An open book surrounded by small ink stars.",
  strokes: [
    "M150 32Q124 12 82 18L78 76Q116 71 150 91Q182 70 222 76L218 18Q176 12 150 32V90",
    "M81 25l-9 2-5 56q47-5 82 11M220 26l9 2 5 55q-42-7-84 11",
    ...repeat(4, i => `M95 ${30+10*i}q23-1 43 9M162 ${39+10*i}q22-10 43-9`),
    spark(44,53,9), spark(255,32,7), spark(151,12,6),
  ],
};

// Two routes to the same goal, both valid under the verifier.
const rlTasks = {
  viewBox: "0 0 660 226",
  description: "An owl studies two paths to the same flag on a folded map. A magnifying glass frames a check mark.",
  strokes: [
    ...owl(120, 148),
    "M60 149Q117 150 169 147Q164 157 169 168L60 170Q50 161 60 149Z",
    "M63 154l98-2M66 165l35-1M126 163h33",
    "M73 170L164 168Q178 180 165 190L74 192Q78 179 73 170Z",
    "M80 175l80-2M80 186l43-1M136 174v23l7-6 7 5-1-22",
    // Folded map and a pair of peaks.
    "M190 183L204 51L287 28L368 48L452 26L465 167L374 193L285 166Z",
    "M199 188l85-16 90 27 86-25M287 29l-1 58m0 64-1 15M368 49l1 22m2 56 3 66",
    "M220 97l19-33 12 17 9-14 14 24M232 77l7 3 5-6M247 88l5-8",
    "M307 56q7-5 13 1 7-6 13-3M333 70q5-4 10 0 4-4 9-2",
    // Each short pen stroke is a section of trail.
    "M217 147a6 6 0 1 0 12 0a6 6 0 1 0-12 0M235 144q7-2 11-7",
    "M251 130l5-9m6-5 10-4m9-2 11-1m9-2 9-5m7-6 8-7m8-3 10-1m9 2 10 4m8 1 9-1m9-3 7-3",
    "M257 138q4 5 10 6m9 0 11-2m9 1 10 4m8 5 10 3m10 1 10-2m8-5 6-9m5-8 3-9m5-8 7-8m7-6 10-6",
    "M400 88q9-4 21-1M409 86l-2-39q13-6 27 1l-10 8 10 7q-12-4-26 1",
    "M407 126l-12 20 23-1-11-19Zm0 20v8M428 115l-10 18h21l-11-18Zm0 18v9",
    // A hand lens with a check, repeated in the small post icon.
    "M472 94a44 44 0 1 0 88 0a44 44 0 1 0-88 0Z",
    "M478 94a38 38 0 1 0 76 0a38 38 0 1 0-76 0ZM489 82q4-10 16-14",
    "M499 95l12 12 23-27M540 131l11 12 11-10-11-12M551 143l39 44q10 7 15-6l-43-48M557 149l10-10",
    "M39 193l88-1m28-1 64-1M418 192q80-2 165 0m-58 6h29M96 198l20-1",
    spark(56, 107, 8), spark(163, 52, 10), spark(108, 38, 5),
    spark(480, 30, 6), spark(590, 81, 11), spark(503, 164, 7),
  ],
};

const verifier = {
  viewBox: "0 0 56 56",
  strokes: [
    "M4 22a18 18 0 1 0 36 0a18 18 0 1 0-36 0ZM9 22q1-11 12-13",
    "M14 23l6 6 11-13M32 37l14 15q6 0 6-6L37 32M36 41l5-5",
  ],
};

export function postArt(slug, icon = false) {
  if (slug === "rl-tasks-2026") return icon ? verifier : rlTasks;
  if (slug === "vibe-rl") return icon ? terminal : vibeRL;
  return icon ? notebook : openBook;
}

// Vary widths, spine bands and lean by hand so the shelves stay reproducible.
function row(x, y, books) {
  return books.map(([width, height, tilt = 0], i) => {
    if (tilt < 0) x -= tilt;
    const top = x + tilt;
    const spine = `M${x} ${y}l${tilt} ${-height}q${width/2}-1 ${width} 0l${-tilt} ${height}`;
    const bands = i % 3 === 1
      ? `M${top+width/2} ${y-height+6}l${-tilt/2} ${height/2}`
      : `M${top+1} ${y-height+5}h${width-2}M${x+1} ${y-5}h${width-2}`;
    x += width + 2;
    return spine + bands;
  });
}

function shelves(x) {
  return [
    `M${x-6} 37q70-2 145 0v6l-145 1ZM${x} 44l-1 149h132l1-150`,
    `M${x+6} 44v142l119 1 1-144M${x+6} 111l120-1v6l-120 1Z`,
  ];
}

export const library = {
  viewBox: "0 0 660 224",
  description: "A little owl and an open book in a moonlit library between two tall bookcases.",
  strokes: [
    ...shelves(43), ...shelves(485),
    ...row(52, 110, [[13,53],[9,41],[17,58],[12,46],[12,48],[10,54],[11,46],[10,43,-9]]),
    ...row(50, 186, [[10,49],[13,43],[13,58],[9,51],[12,44,-8]]),
    "M129 186l-1-13 39-1v15M129 172q-4-7 0-12h35q-3 6 0 12M133 166h22",
    ...row(493, 110, [[12,52],[12,43],[9,47],[15,58],[14,53],[11,46],[15,49],[9,38]]),
    ...row(542, 186, [[14,48,-9],[10,55],[17,51],[12,61]]),
    "M494 187q-4-7 0-12l48-1v13M493 175v-13l46-1q-3 7 0 13M498 180h39M499 162l-1-13 34-1v13",
    // Arch, narrow stone surround and the hills beyond the glass.
    "M232 160L233 105C232-21 428-24 427 105L428 185M242 159V105C241-8 419-12 418 105L419 185",
    "M242 96Q309 94 418 96M243 101l175-1M328 19l-1 76m5 0 1-76M327 101v56M333 101v56",
    "M243 142l22-19 8 5 19-16 34 27M262 150l28-20 15 7 7-6M334 134l12-11M407 137l11-8",
    "M299 43a18 18 0 1 0 14 29q-24 0-14-29Z",
    spark(368,62,10), spark(347,44,4), spark(396,82,4), spark(265,81,5),
    // Quill, inkwell, book, and owl on the table.
    "M196 175l-4 9 2 10h23l1-12-5-8M194 169l21-1-1 6-19 1ZM204 170q-1-31 5-56",
    "M204 157q-25-17 9-66 9 31-1 42l-4 2 5 1-9 21",
    "M286 172q-20-15-53-9l-5 31q34-3 58 10 22-13 57-10l-6-32q-30-5-51 10v31",
    "M232 169l-6 1-6 30q42-2 66 9 25-11 65-9l-7-31-6-1",
    ...repeat(3, i => `M241 ${171+7*i}q23-1 36 6M295 ${177+7*i}q15-7 35-7`),
    ...owl(377,186),
    "M181 187h11m26 0h4M348 187q62-1 131 0M352 194h110m-48 6h22M23 194h163m-146 6h36M478 193h159m-95 7h66",
    spark(203,57,8), spark(453,85,10), spark(451,133,4), spark(135,17,5), spark(514,20,6),
  ],
};
