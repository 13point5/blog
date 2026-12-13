export const rooms = {
  library: "The Grand Library",
  cellar: "Alchemy Cellar",
  archive: "Infinite Archive",
};

export type Room = keyof typeof rooms;
export type Wing = Exclude<Room, "library">;
export type Point = { x: number; y: number };

export const roles = ["Writer", "Researcher", "Explorer"] as const;
export type Role = typeof roles[number];

export type Quest = {
  desk: boolean;
  crystal: boolean;
  flower: boolean;
  potion: boolean;
  stars: boolean;
  role?: Role;
  bound: boolean;
};

export const emptyQuest: Quest = {
  desk: false,
  crystal: false,
  flower: false,
  potion: false,
  stars: false,
  role: undefined,
  bound: false,
};

export function pageCount(quest: Quest) {
  return Number(quest.desk) + Number(quest.potion) + Number(!!quest.role);
}

// The world uses four units per art pixel for smooth pathfinding. A hotspot
// has two positions, the object that catches the spell and space to stand.
function spot(label: string, x: number, y: number, standX: number, standY: number) {
  return { label, x, y, stand: { x: standX, y: standY } };
}

export const spots = {
  pip: spot("Talk to Pip", 977, 684, 858, 807),
  desk: spot("Writing desk", 213, 491, 328, 635),
  fire: spot("Fireplace", 1414, 469, 1234, 664),
  stairs: spot("Turn stairs", 768, 651, 768, 753),
  cellar: spot(rooms.cellar, 452, 366, 459, 516),
  archive: spot(rooms.archive, 1084, 366, 1078, 516),
  crystal: spot("Moon crystal", 115, 480, 264, 658),
  flower: spot("Starflower", 1416, 408, 1273, 658),
  brew: spot("Brew ink", 768, 355, 768, 535),
  mirror: spot("Mirror of Tomorrows", 768, 367, 768, 604),
  telescope: spot("Telescope", 202, 394, 325, 638),
  globe: spot("Star dial", 1378, 402, 1216, 642),
  return: spot("Return to library", 768, 862, 768, 872),
};

export type Target = keyof typeof spots;
export const landmarks: Record<Room, Target[]> = {
  library: ["pip", "desk", "stairs", "cellar", "archive", "fire"],
  cellar: ["crystal", "flower", "brew", "return"],
  archive: ["telescope", "globe", "mirror", "return"],
};

// On narrow screens give each off-camera object a reachable edge label.
export const flanks = {
  library: [["desk", "Desk"], ["fire", "Hearth"]],
  cellar: [["crystal", "Crystal"], ["flower", "Flower"]],
  archive: [["telescope", "Telescope"], ["globe", "Dial"]],
} as const;

export function objective(room: Room, quest: Quest) {
  if (quest.bound) return "Keeper of the stacks";
  if (pageCount(quest) === 3) return "Bring the pages to Pip";
  if (room === "cellar") {
    if (quest.potion) return "Return to the library";
    if (!quest.crystal) return "Find a moon crystal";
    if (!quest.flower) return "Find a starflower";
    return "Stir the ink";
  }
  if (room === "archive") {
    if (quest.role) return "Return to the library";
    return quest.stars ? "Wake the mirror" : "Look through the telescope";
  }
  if (!quest.desk) return "Mend the owl drawing";
  if (!quest.potion) return "Visit the Alchemy Cellar";
  return "Visit the Infinite Archive";
}

export function visited(id: Target, quest: Quest) {
  switch (id) {
    case "pip": return quest.bound;
    case "desk": return quest.desk;
    case "crystal": return quest.crystal;
    case "flower": return quest.flower;
    case "brew": return quest.potion;
    case "globe": return quest.stars;
    case "mirror": return !!quest.role;
    default: return false;
  }
}

export function distance(a: Point, b: Point) {
  return Math.hypot(a.x - b.x, a.y - b.y);
}

const books = { left: 904, right: 1050, back: 724, front: 817 };

export function floorPoint(room: Room, { x, y }: Point): Point {
  x = Math.max(220, Math.min(x, 1316));
  const edge = Math.abs(x - 768);
  let minY = 494;
  if (edge > 425) minY = 625 + (edge - 425) * 0.36;
  if (room === "archive") minY = Math.max(minY, 566);
  if (room === "library") {
    if (edge < 260) minY = 705 - edge * 0.62;
    // The aisle behind Pip is open. Only the base of the books is solid.
    if (x > books.left && x < books.right && y > books.back && y < books.front) {
      y = y - books.back < books.front - y ? books.back : books.front;
    }
  }
  return { x, y: Math.min(943, Math.max(y, minY)) };
}

export function walkingPath(room: Room, from: Point, to: Point): Point[] {
  const end = floorPoint(room, to);
  // The lane at y=720 connects all the aisles. If starting directly in
  // front of the stack, step around its nearest corner first.
  function toLane({ x, y }: Point) {
    if (room === "library" && y >= books.front && x > books.left && x < books.right) {
      const side = x < spots.pip.x ? books.left : books.right;
      return [{ x: side, y }, { x: side, y: 720 }];
    }
    return [{ x, y: 720 }];
  }

  const steps = Math.ceil(distance(from, end) / 16);
  for (let i = 1; i < steps; i++) {
    const point = { x: from.x + (end.x - from.x) * i / steps, y: from.y + (end.y - from.y) * i / steps };
    if (floorPoint(room, point).y !== point.y) {
      return [...toLane(from), ...toLane(end).reverse(), end];
    }
  }
  return [end];
}
