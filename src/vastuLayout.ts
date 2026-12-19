import {
  Direction,
  DirectionCode,
  FloorPlanRoom,
  LanguageCode,
  RoomSlotItem,
  RoomType,
  VastuFormConfig,
  VastuStatus,
} from "./types";

export const ALL_DIRECTIONS: Direction[] = [
  "North",
  "North-East",
  "East",
  "South-East",
  "South",
  "South-West",
  "West",
  "North-West",
];

export const DIRECTION_DEG: Record<Direction, number> = {
  North: 0,
  "North-East": 45,
  East: 90,
  "South-East": 135,
  South: 180,
  "South-West": 225,
  West: 270,
  "North-West": 315,
};

export const DIRECTION_TO_CODE: Record<Direction, DirectionCode> = {
  North: "N",
  "North-East": "NE",
  East: "E",
  "South-East": "SE",
  South: "S",
  "South-West": "SW",
  West: "W",
  "North-West": "NW",
};

export interface DirectionGuideItem {
  direction: Direction;
  code: DirectionCode;
  deg: number;
  element: Record<LanguageCode, string>;
  sanskrit: string;
  idealRooms: Record<LanguageCode, string>;
  color: string;
  doorQuality: VastuStatus;
}

export const VASTU_DIRECTION_GUIDE: DirectionGuideItem[] = [
  {
    direction: "North",
    code: "N",
    deg: 0,
    sanskrit: "Kubera",
    element: { en: "Water", hi: "जल", te: "నీరు", ta: "நீர்", kn: "ನೀರು", es: "Agua" },
    idealRooms: {
      en: "Living room, study, treasury, home office, main entrance",
      hi: "बैठक कक्ष, अध्ययन कक्ष, तिजोरी, कार्यालय, मुख्य द्वार",
      te: "హాల్, స్టడీ రూమ్, ధన స్థానం, ప్రధాన ద్వారం",
      ta: "வரவேற்பறை, படிப்பறை, அலுவலகம், முக்கிய வாசல்",
      kn: "ಹಾಲ್, ಅಧ್ಯಯನ ಕೊಠಡಿ, ಕಚೇರಿ, ಮುಖ್ಯ ದ್ವಾರ",
      es: "Sala de estar, estudio, oficina, entrada principal",
    },
    color: "#3A7CA5",
    doorQuality: "ideal",
  },
  {
    direction: "North-East",
    code: "NE",
    deg: 45,
    sanskrit: "Ishanya",
    element: { en: "Water / Space", hi: "जल / आकाश", te: "నీరు / ఆకాశం", ta: "நீர் / ஆகாயம்", kn: "ನೀರು / ಆಕಾಶ", es: "Agua / Éter" },
    idealRooms: {
      en: "Pooja room, meditation zone, courtyard, light windows",
      hi: "पूजा घर, ध्यान कक्ष, खुली जगह, बड़ी खिड़कियां",
      te: "పూజ గది, ధ్యాన మందిరం, ఖాళీ స్థలం, కిటికీలు",
      ta: "பூஜை அறை, தியான இடம், காற்றோட்ட ஜன்னல்",
      kn: "ಪೂಜಾ ಕೋಣೆ, ಧ್ಯಾನ ಕೊಠಡಿ, ಬೆಳಕಿನ ಕಿಟಕಿ",
      es: "Oratorio, meditación, patio luminoso, ventanas amplias",
    },
    color: "#2E8B8B",
    doorQuality: "ideal",
  },
  {
    direction: "East",
    code: "E",
    deg: 90,
    sanskrit: "Indra",
    element: { en: "Air / Sun", hi: "वायु / सूर्य", te: "గాలి / సూర్యుడు", ta: "காற்று / சூரியன்", kn: "ಗಾಳಿ / ಸೂರ್ಯ", es: "Aire / Sol" },
    idealRooms: {
      en: "Main entrance, living room, balcony, dining, morning study",
      hi: "मुख्य द्वार, बैठक, बालकनी, भोजन कक्ष, सुबह का अध्ययन",
      te: "ప్రధాన ద్వారం, హాల్, బాల్కనీ, డైనింగ్",
      ta: "முக்கிய வாசல், ஹால், பால்கனி, சாப்பாட்டு அறை",
      kn: "ಮುಖ್ಯ ದ್ವಾರ, ಹಾಲ್, ಬಾಲ್ಕನಿ, ಊಟದ ಕೋಣೆ",
      es: "Entrada principal, salón, balcón, comedor",
    },
    color: "#528E5C",
    doorQuality: "ideal",
  },
  {
    direction: "South-East",
    code: "SE",
    deg: 135,
    sanskrit: "Agneya",
    element: { en: "Fire", hi: "अग्नि", te: "అగ్ని", ta: "நெருப்பு", kn: "ಅಗ್ನಿ", es: "Fuego" },
    idealRooms: {
      en: "Kitchen, electrical panels, stove, utility heating",
      hi: "रसोईघर, विद्युत उपकरण, चूल्हा, हीटिंग क्षेत्र",
      te: "వంటగది, స్టవ్, ఎలక్ట్రికల్ ప్యానెల్",
      ta: "சமையலறை, மின் சாதனங்கள், அடுப்பு",
      kn: "ಅಡುಗೆಮನೆ, ವಿದ್ಯುತ್ ಉಪಕರಣಗಳು, ಒಲೆ",
      es: "Cocina, panel eléctrico, estufa",
    },
    color: "#C46B2D",
    doorQuality: "attention",
  },
  {
    direction: "South",
    code: "S",
    deg: 180,
    sanskrit: "Yama",
    element: { en: "Fire / Earth", hi: "अग्नि / पृथ्वी", te: "అగ్ని / భూమి", ta: "நெருப்பு / நிலம்", kn: "ಅಗ್ನಿ / ಭೂಮಿ", es: "Fuego / Tierra" },
    idealRooms: {
      en: "Bedrooms, storage, staircase, heavy furniture",
      hi: "शयनकक्ष, भंडारगृह, सीढ़ियां, भारी फर्नीचर",
      te: "పడకగది, స్టోర్ ರೂమ్, మెట్లు, బరువైన ఫర్నిచర్",
      ta: "படுக்கையறை, சேமிப்பறை, படிகள்",
      kn: "ಮಲಗುವ ಕೋಣೆ, ಸ್ಟೋರ್ ರೂಮ್, ಮೆಟ್ಟಿಲು",
      es: "Dormitorios, almacén, escaleras, muebles pesados",
    },
    color: "#B45A3C",
    doorQuality: "neutral",
  },
  {
    direction: "South-West",
    code: "SW",
    deg: 225,
    sanskrit: "Nairutya",
    element: { en: "Earth", hi: "पृथ्वी", te: "భూమి", ta: "நிலம்", kn: "ಭೂಮಿ", es: "Tierra" },
    idealRooms: {
      en: "Master bedroom, wardrobes, heavy storage, executive desk",
      hi: "मास्टर बेडरूम, भारी अलमारी, मुख्य कार्यस्थल",
      te: "మాస్టర్ బెడ్‌రూమ్, బీరువాలు, ప్రధాన గది",
      ta: "முதன்மை படுக்கையறை, அலமாரி, சேமிப்பு",
      kn: "ಮಾಸ್ಟರ್ ಬೆಡ್‌ರೂಮ್, ಕಪಾಟು, ಭಾರೀ ವಸ್ತುಗಳು",
      es: "Dormitorio principal, armarios, archivo pesado",
    },
    color: "#7E644D",
    doorQuality: "attention",
  },
  {
    direction: "West",
    code: "W",
    deg: 270,
    sanskrit: "Varuna",
    element: { en: "Space / Water", hi: "आकाश / जल", te: "ఆకాశం / నీరు", ta: "ஆகாயம் / நீர்", kn: "ಆಕಾಶ / ನೀರು", es: "Éter / Agua" },
    idealRooms: {
      en: "Dining room, children's bedroom, study, bathroom, staircase",
      hi: "भोजन कक्ष, बच्चों का कमरा, अध्ययन, स्नानघर",
      te: "డైనింగ్, పిల్లల గది, స్టడీ, బాత్రూమ్",
      ta: "சாப்பாட்டு அறை, குழந்தைகள் அறை, குளியலறை",
      kn: "ಊಟದ ಕೋಣೆ, ಮಕ್ಕಳ ಕೋಣೆ, ಸ್ನಾನಗೃಹ",
      es: "Comedor, dormitorio infantil, estudio, baño",
    },
    color: "#5E6E82",
    doorQuality: "neutral",
  },
  {
    direction: "North-West",
    code: "NW",
    deg: 315,
    sanskrit: "Vayavya",
    element: { en: "Air", hi: "वायु", te: "గాలి", ta: "காற்று", kn: "ಗಾಳಿ", es: "Aire" },
    idealRooms: {
      en: "Guest bedroom, bathroom, garage, kitchen fallback, utility",
      hi: "अतिथि कक्ष, स्नानघर, गैरेज, विकल्प रसोईघर",
      te: "అతిథి గది, బాత్రూమ్, గ్యారేజ్",
      ta: "விருந்தினர் அறை, குளியலறை, பார்க்கிಂಗ್",
      kn: "ಅತಿಥಿ ಕೋಣೆ, ಸ್ನಾನಗೃಹ, ಗ್ಯಾರೇಜ್",
      es: "Cuarto de invitados, baño, garaje, lavandería",
    },
    color: "#6B828E",
    doorQuality: "neutral",
  },
];

interface VastuPlacementRule {
  ideal: Direction[];
  neutral: Direction[];
  avoid: Direction[];
  defaultDir: Direction;
  tip: string;
}

const ROOM_VASTU_RULES: Record<RoomType, VastuPlacementRule> = {
  master_bedroom: {
    ideal: ["South-West", "South"],
    neutral: ["West"],
    avoid: ["North-East", "South-East"],
    defaultDir: "South-West",
    tip: "SW (Nairutya) brings stability; sleep with head to South or West.",
  },
  bedroom: {
    ideal: ["North-West", "West", "South"],
    neutral: ["South-West", "East"],
    avoid: ["North-East"],
    defaultDir: "North-West",
    tip: "NW or West suits children and guest rooms.",
  },
  kitchen: {
    ideal: ["South-East"],
    neutral: ["North-West"],
    avoid: ["North-East", "South-West"],
    defaultDir: "South-East",
    tip: "SE (Agneya) is best for the fire element; face East while cooking.",
  },
  hall: {
    ideal: ["North-East", "North", "East"],
    neutral: ["North-West"],
    avoid: ["South-West"],
    defaultDir: "North-East",
    tip: "Keep living space light, open, and airy in N, NE, or E.",
  },
  bathroom: {
    ideal: ["North-West", "West"],
    neutral: ["South-East", "South"],
    avoid: ["North-East", "South-West"],
    defaultDir: "North-West",
    tip: "NW or W supports clean drainage; never place in NE.",
  },
  pooja: {
    ideal: ["North-East"],
    neutral: ["East", "North"],
    avoid: ["South", "South-West", "South-East"],
    defaultDir: "North-East",
    tip: "NE (Ishanya) is sacred for prayer and meditation.",
  },
  dining: {
    ideal: ["West", "East"],
    neutral: ["North", "South-East"],
    avoid: ["South-West"],
    defaultDir: "West",
    tip: "West or East near the kitchen promotes nourishment.",
  },
  study: {
    ideal: ["North", "East", "North-East", "West"],
    neutral: ["North-West"],
    avoid: ["South-East"],
    defaultDir: "North",
    tip: "Face North or East for concentration and clarity.",
  },
  balcony: {
    ideal: ["North-East", "East", "North"],
    neutral: ["North-West", "West"],
    avoid: ["South-West"],
    defaultDir: "East",
    tip: "Morning sunlight enters cleanly through E, N, or NE.",
  },
  staircase: {
    ideal: ["South-West", "South", "West"],
    neutral: ["North-West"],
    avoid: ["North-East"],
    defaultDir: "South",
    tip: "Heavy vertical mass belongs in S, SW, or W rising clockwise.",
  },
  office: {
    ideal: ["South-West", "North", "West"],
    neutral: ["East"],
    avoid: ["North-East"],
    defaultDir: "South-West",
    tip: "SW supports leadership; face North or East while working.",
  },
  shop: {
    ideal: ["North", "East", "North-East"],
    neutral: ["West"],
    avoid: ["South-West"],
    defaultDir: "North",
    tip: "Customer entry toward N or E welcomes abundance.",
  },
  other: {
    ideal: ["West", "North-West", "East"],
    neutral: ["North", "South"],
    avoid: ["North-East"],
    defaultDir: "West",
    tip: "Keep NE clutter-free and place storage in S or W.",
  },
};

export function classifyRoomType(label: string): RoomType {
  const lower = label.toLowerCase();
  if (
    lower.includes("pooja") ||
    lower.includes("puja") ||
    lower.includes("prayer") ||
    lower.includes("meditat") ||
    lower.includes("temple") ||
    lower.includes("पूजा") ||
    lower.includes("పూజ") ||
    lower.includes("பூஜை") ||
    lower.includes("ಪೂಜಾ")
  )
    return "pooja";
  if (
    lower.includes("dining") ||
    lower.includes("comedor") ||
    lower.includes("भोजन") ||
    lower.includes("డైనింగ్")
  )
    return "dining";
  if (
    lower.includes("study") ||
    lower.includes("library") ||
    lower.includes("estudio") ||
    lower.includes("अध्ययन") ||
    lower.includes("స్టడీ")
  )
    return "study";
  if (
    lower.includes("balcon") ||
    lower.includes("terrace") ||
    lower.includes("sitout") ||
    lower.includes("बालकनी")
  )
    return "balcony";
  if (lower.includes("stair") || lower.includes("सीढ़ी") || lower.includes("మెట్లు"))
    return "staircase";
  if (lower.includes("office") || lower.includes("work") || lower.includes("कार्यालय"))
    return "office";
  if (lower.includes("shop") || lower.includes("store") || lower.includes("दुकान"))
    return "shop";
  if (lower.includes("kitchen") || lower.includes("रसोई") || lower.includes("వంట"))
    return "kitchen";
  if (
    lower.includes("bath") ||
    lower.includes("toilet") ||
    lower.includes("wash") ||
    lower.includes("स्नान")
  )
    return "bathroom";
  if (lower.includes("master")) return "master_bedroom";
  if (lower.includes("bed") || lower.includes("guest") || lower.includes("शयन"))
    return "bedroom";
  if (lower.includes("hall") || lower.includes("living") || lower.includes("salón"))
    return "hall";
  return "other";
}

function getFurnitureRule(label: string): VastuPlacementRule {
  const k = label.toLowerCase();
  if (k.includes("bed") || k === "bed") {
    return {
      ideal: ["South-West", "South"],
      neutral: ["West"],
      avoid: ["North-East"],
      defaultDir: "South-West",
      tip: "Place bed in SW with headboard against South or West wall.",
    };
  }
  if (k.includes("sofa")) {
    return {
      ideal: ["South-West", "West", "South"],
      neutral: ["North-West"],
      avoid: ["North-East"],
      defaultDir: "South-West",
      tip: "Keep heavy sofa in S/W so guests sit facing North or East.",
    };
  }
  if (k.includes("wardrobe") || k.includes("almirah") || k.includes("cupboard") || k.includes("locker") || k.includes("safe")) {
    return {
      ideal: ["South-West", "South"],
      neutral: ["West"],
      avoid: ["North-East"],
      defaultDir: "South-West",
      tip: "Heavy storage in SW opening toward North (Kubera) or East.",
    };
  }
  if (k.includes("tv")) {
    return {
      ideal: ["South-East", "East"],
      neutral: ["North-West", "South"],
      avoid: ["North-East"],
      defaultDir: "South-East",
      tip: "Electronic appliances belong in SE (Agni) zone.",
    };
  }
  if (k.includes("desk")) {
    return {
      ideal: ["North", "East", "West"],
      neutral: ["South-West"],
      avoid: ["South-East"],
      defaultDir: "North",
      tip: "Face North or East at your desk for focus and growth.",
    };
  }
  if (k.includes("table")) {
    return {
      ideal: ["West", "East"],
      neutral: ["North", "South-East"],
      avoid: ["South-West"],
      defaultDir: "West",
      tip: "Best along W or E; avoid blocking the center (Brahmasthan).",
    };
  }
  if (k.includes("chair")) {
    return {
      ideal: ["North", "East"],
      neutral: ["West", "South-West"],
      avoid: ["South-East"],
      defaultDir: "East",
      tip: "Sit facing North or East for positivity and balance.",
    };
  }
  if (k.includes("mirror")) {
    return {
      ideal: ["North", "East"],
      neutral: ["North-East"],
      avoid: ["South", "South-West"],
      defaultDir: "North",
      tip: "Mount mirrors on North or East walls to reflect light.",
    };
  }
  if (k.includes("fridge") || k.includes("refrigerator") || k.includes("oven") || k.includes("stove")) {
    return {
      ideal: ["South-East"],
      neutral: ["North-West", "West"],
      avoid: ["North-East"],
      defaultDir: "South-East",
      tip: "Place heat/electrical units in SE or NW.",
    };
  }
  if (k.includes("aquarium") || k.includes("fountain") || k.includes("water")) {
    return {
      ideal: ["North-East", "North"],
      neutral: ["East"],
      avoid: ["South-East", "South-West"],
      defaultDir: "North-East",
      tip: "Water elements belong in NE or N for calm flow.",
    };
  }
  if (k.includes("shoe")) {
    return {
      ideal: ["West", "North-West"],
      neutral: ["South-West"],
      avoid: ["North-East", "North", "East"],
      defaultDir: "West",
      tip: "Keep shoe racks outside the entrance in W or NW.",
    };
  }
  return {
    ideal: ["West", "South-West", "South"],
    neutral: ["East", "North-West"],
    avoid: ["North-East"],
    defaultDir: "West",
    tip: "Keep heavy furniture in S/W and light pieces in N/E.",
  };
}

export function evaluateRoomAllocation(
  roomType: RoomType,
  direction: Direction
): { status: VastuStatus; recommended: Direction; tip: string } {
  const rule = ROOM_VASTU_RULES[roomType] || ROOM_VASTU_RULES.other;
  const status: VastuStatus = rule.ideal.includes(direction)
    ? "ideal"
    : rule.avoid.includes(direction)
      ? "attention"
      : "neutral";
  return { status, recommended: rule.defaultDir, tip: rule.tip };
}

export function evaluateFurnitureAllocation(
  itemLabel: string,
  direction: Direction
): { status: VastuStatus; recommended: Direction; tip: string } {
  const rule = getFurnitureRule(itemLabel);
  const status: VastuStatus = rule.ideal.includes(direction)
    ? "ideal"
    : rule.avoid.includes(direction)
      ? "attention"
      : "neutral";
  return { status, recommended: rule.defaultDir, tip: rule.tip };
}

export function getRoomSlots(config: VastuFormConfig): RoomSlotItem[] {
  const slots: RoomSlotItem[] = [];
  for (let i = 0; i < config.rooms.hall; i++) {
    slots.push({
      key: `hall_${i + 1}`,
      label: config.rooms.hall > 1 ? `Hall ${i + 1}` : "Hall",
      roomType: "hall",
      kind: "hall",
    });
  }
  for (let i = 0; i < config.rooms.kitchen; i++) {
    slots.push({
      key: `kitchen_${i + 1}`,
      label: config.rooms.kitchen > 1 ? `Kitchen ${i + 1}` : "Kitchen",
      roomType: "kitchen",
      kind: "kitchen",
    });
  }
  for (let i = 0; i < config.rooms.bedroom; i++) {
    slots.push({
      key: `bedroom_${i + 1}`,
      label: i === 0 ? "Master Bedroom" : `Bedroom ${i + 1}`,
      roomType: i === 0 ? "master_bedroom" : "bedroom",
      kind: i === 0 ? "master_bedroom" : "bedroom",
    });
  }
  for (let i = 0; i < config.rooms.bathroom; i++) {
    slots.push({
      key: `bathroom_${i + 1}`,
      label: config.rooms.bathroom > 1 ? `Bathroom ${i + 1}` : "Bathroom",
      roomType: "bathroom",
      kind: "bathroom",
    });
  }
  config.customRooms.forEach((cr) => {
    const clean = cr.trim();
    if (!clean) return;
    slots.push({
      key: `custom_${clean}`,
      label: clean,
      roomType: classifyRoomType(clean),
      kind: "custom",
    });
  });
  return slots;
}

export function getDefaultRoomDirection(slot: RoomSlotItem, indexInType = 0): Direction {
  const rule = ROOM_VASTU_RULES[slot.roomType] || ROOM_VASTU_RULES.other;
  if (indexInType > 0 && rule.neutral.length > 0) {
    return rule.neutral[(indexInType - 1) % rule.neutral.length];
  }
  if (indexInType > 0 && rule.ideal.length > 1) {
    return rule.ideal[indexInType % rule.ideal.length];
  }
  return rule.defaultDir;
}

export function buildAutoVastuAllocations(config: VastuFormConfig): {
  roomAllocations: Record<string, Direction>;
  furnitureAllocations: Record<string, Direction>;
} {
  const roomAllocations: Record<string, Direction> = {};
  const furnitureAllocations: Record<string, Direction> = {};
  const slots = getRoomSlots(config);
  const typeCounters: Record<string, number> = {};

  slots.forEach((slot) => {
    const count = typeCounters[slot.roomType] || 0;
    typeCounters[slot.roomType] = count + 1;
    roomAllocations[slot.key] = getDefaultRoomDirection(slot, count);
  });

  [...config.furniture, ...config.customFurniture].forEach((item) => {
    furnitureAllocations[item] = getFurnitureRule(item).defaultDir;
  });

  return { roomAllocations, furnitureAllocations };
}

export function isDoubleFloorConfig(config: VastuFormConfig): boolean {
  const combined = `${config.homeType} ${config.customHomeType}`.toLowerCase();
  return (
    combined.includes("double") ||
    combined.includes("duplex") ||
    combined.includes("2 floor") ||
    combined.includes("two floor")
  );
}

// Target grid coordinates (normalized 0..1) for each of the 8 compass directions
const ZONE_SLOTS: Record<Direction, { cx: number; cz: number; prefW: number; prefD: number }> = {
  "North-West": { cx: 0.17, cz: 0.17, prefW: 0.34, prefD: 0.34 },
  North: { cx: 0.5, cz: 0.17, prefW: 0.34, prefD: 0.34 },
  "North-East": { cx: 0.83, cz: 0.17, prefW: 0.34, prefD: 0.34 },
  West: { cx: 0.17, cz: 0.5, prefW: 0.34, prefD: 0.34 },
  East: { cx: 0.83, cz: 0.5, prefW: 0.34, prefD: 0.34 },
  "South-West": { cx: 0.17, cz: 0.83, prefW: 0.34, prefD: 0.34 },
  South: { cx: 0.5, cz: 0.83, prefW: 0.34, prefD: 0.34 },
  "South-East": { cx: 0.83, cz: 0.83, prefW: 0.34, prefD: 0.34 },
};

/**
 * Generates a live 3D floor plan that RESPECTS every individual room direction allocation
 * selected by the user, plus evaluates Indian Vastu alignment per room.
 */
export function buildDraftFloorPlan(config: VastuFormConfig): FloorPlanRoom[] {
  const doubleFloor = isDoubleFloorConfig(config);
  const slots = getRoomSlots(config);
  const rooms: FloorPlanRoom[] = [];

  if (slots.length === 0) {
    return rooms;
  }

  // Group slots by target floor and direction so multiple rooms sharing a direction stack cleanly
  const floorBuckets = new Map<string, RoomSlotItem[]>();

  slots.forEach((slot, idx) => {
    const dir =
      config.roomAllocations[slot.key] ||
      getDefaultRoomDirection(slot, slot.roomType === "bedroom" ? idx : 0);

    // Split naturally across 2 floors for Double floor homes
    let floor = 0;
    if (doubleFloor) {
      if (
        slot.key === "bedroom_2" ||
        slot.key === "bedroom_3" ||
        slot.key === "bedroom_4" ||
        slot.key === "bathroom_2" ||
        slot.key === "bathroom_3" ||
        slot.key === "hall_2" ||
        (slot.kind === "custom" && slot.roomType !== "pooja")
      ) {
        floor = 1;
      }
    }

    const bucketKey = `${floor}:${dir}`;
    const list = floorBuckets.get(bucketKey) || [];
    list.push(slot);
    floorBuckets.set(bucketKey, list);
  });

  // Track used grid occupancy per floor to keep rooms large, readable, and non-overlapping
  const buildFloorLayout = (floor: number) => {
    const dirsWithRooms = ALL_DIRECTIONS.filter((d) =>
      (floorBuckets.get(`${floor}:${d}`)?.length || 0) > 0
    );

    if (dirsWithRooms.length === 0) return;

    // Assign each occupied direction its zone box on a 3x3 Vastu mandala grid
    dirsWithRooms.forEach((dir) => {
      const bucket = floorBuckets.get(`${floor}:${dir}`) || [];
      const zone = ZONE_SLOTS[dir];
      // Make hall / master bedroom generously sized if adjacent space is open
      const baseW = zone.prefW;
      const baseD = zone.prefD;
      const baseX = Math.max(0, Math.min(1 - baseW, zone.cx - baseW / 2));
      const baseZ = Math.max(0, Math.min(1 - baseD, zone.cz - baseD / 2));

      const count = bucket.length;
      bucket.forEach((slot, bi) => {
        const evalResult = evaluateRoomAllocation(slot.roomType, dir);
        const subW = count > 1 ? baseW / count : baseW;
        const rx = baseX + bi * subW;

        // Expand slightly toward center when solo in a corner so 3D feels architectural rather than sparse
        let w = subW;
        let d = baseD;
        let x = rx;
        let z = baseZ;

        if (dirsWithRooms.length <= 5 && count === 1) {
          const widen = 0.08;
          if (dir.includes("West")) {
            w = Math.min(0.48, w + widen);
          } else if (dir.includes("East")) {
            x = Math.max(0.52, x - widen);
            w = Math.min(0.48, w + widen);
          }
          if (dir.includes("North")) {
            d = Math.min(0.48, d + widen);
          } else if (dir.includes("South")) {
            z = Math.max(0.52, z - widen);
            d = Math.min(0.48, d + widen);
          }
        }

        // Clamp strictly inside 0..1
        x = Math.max(0, Math.min(1 - 0.16, x));
        z = Math.max(0, Math.min(1 - 0.16, z));
        w = Math.min(1 - x, Math.max(0.16, w));
        d = Math.min(1 - z, Math.max(0.16, d));

        const dirCode = DIRECTION_TO_CODE[dir];
        const statusNote =
          evalResult.status === "ideal"
            ? `${slot.label} placed in ${dir} (${dirCode}) — auspicious Indian Vastu placement.`
            : evalResult.status === "attention"
              ? `${slot.label} is in ${dir} (${dirCode}), which Indian Vastu advises avoiding. Recommended: ${evalResult.recommended}.`
              : `${slot.label} in ${dir} (${dirCode}) is balanced. Best alternative: ${evalResult.recommended}.`;

        rooms.push({
          id: `alloc-${floor}-${slot.key}`,
          name: slot.label,
          roomType: slot.roomType,
          floor,
          x: Number(x.toFixed(3)),
          z: Number(z.toFixed(3)),
          w: Number(w.toFixed(3)),
          d: Number(d.toFixed(3)),
          directionZone: dirCode,
          status: evalResult.status,
          vastuNote: statusNote,
          remedy: evalResult.tip,
        });
      });
    });

    // Add subtle staircase on ground floor for double floor if none already exists
    if (doubleFloor && floor === 0 && !rooms.some((r) => r.floor === 0 && r.roomType === "staircase")) {
      rooms.push({
        id: "alloc-0-stair",
        name: "Staircase",
        roomType: "staircase",
        floor: 0,
        x: 0.36,
        z: 0.36,
        w: 0.24,
        d: 0.24,
        directionZone: "CENTER",
        status: "neutral",
        vastuNote: "Connecting staircase between Ground and First Floor.",
        remedy: "Rise clockwise; keep the landing well-lit.",
      });
    }
  };

  buildFloorLayout(0);
  if (doubleFloor) {
    buildFloorLayout(1);
    if (!rooms.some((r) => r.floor === 1)) {
      rooms.push({
        id: "alloc-1-terrace",
        name: "Upper Terrace Hall",
        roomType: "hall",
        floor: 1,
        x: 0.34,
        z: 0.04,
        w: 0.62,
        d: 0.44,
        directionZone: "NE",
        status: "ideal",
        vastuNote: "Open upper terrace lounge in the North-East.",
        remedy: "Add potted plants and warm indirect lighting.",
      });
    }
  }

  return rooms;
}

export function formatAreaSqFt(length: number, width: number): string {
  const area = Math.max(0, Math.round(length * width));
  return `${area.toLocaleString()} sq.ft`;
}

export function formatRatio(length: number, width: number): string {
  if (!length || !width) return "—";
  const big = Math.max(length, width);
  const small = Math.min(length, width);
  return `${(big / small).toFixed(2)} : 1`;
}

/** Room-specific furniture & item catalog so Page 2 offers relevant Indian Vastu items per room */
export function getRoomCatalogItems(roomType: RoomType): string[] {
  switch (roomType) {
    case "master_bedroom":
    case "bedroom":
      return [
        "Bed",
        "Wardrobe",
        "Side Table",
        "Mirror",
        "Desk",
        "Chair",
        "TV Unit",
        "AC Unit",
      ];
    case "hall":
      return [
        "Sofa",
        "Table",
        "TV Unit",
        "Chair",
        "Mirror",
        "Aquarium",
        "Shoe Rack",
        "AC Unit",
      ];
    case "kitchen":
      return [
        "Stove",
        "Sink",
        "Fridge",
        "Cabinet",
        "Table",
        "Chair",
      ];
    case "dining":
      return [
        "Table",
        "Chair",
        "Cabinet",
        "Mirror",
        "Aquarium",
        "Fridge",
      ];
    case "pooja":
      return [
        "Pooja Altar",
        "Brass Lamps",
        "Cabinet",
        "Chair",
      ];
    case "study":
    case "office":
      return [
        "Desk",
        "Chair",
        "Wardrobe",
        "Cabinet",
        "Table",
        "AC Unit",
        "Aquarium",
      ];
    case "bathroom":
      return [
        "Sink",
        "Mirror",
        "Cabinet",
      ];
    case "shop":
      return [
        "Desk",
        "Chair",
        "Cabinet",
        "Table",
        "Mirror",
        "AC Unit",
        "Aquarium",
      ];
    default:
      return [
        "Sofa",
        "Table",
        "Chair",
        "Wardrobe",
        "Desk",
        "TV Unit",
        "Mirror",
        "Cabinet",
      ];
  }
}

export function getDefaultRoomItems(roomType: RoomType): string[] {
  switch (roomType) {
    case "master_bedroom":
    case "bedroom":
      return ["Bed", "Wardrobe", "Side Table", "Mirror"];
    case "hall":
      return ["Sofa", "Table", "TV Unit", "Aquarium"];
    case "kitchen":
      return ["Stove", "Sink", "Fridge", "Cabinet"];
    case "dining":
      return ["Table", "Chair", "Cabinet"];
    case "pooja":
      return ["Pooja Altar", "Brass Lamps"];
    case "study":
    case "office":
      return ["Desk", "Chair", "Cabinet"];
    case "bathroom":
      return ["Sink", "Mirror"];
    case "shop":
      return ["Desk", "Chair", "Cabinet", "Table"];
    default:
      return ["Sofa", "Table", "Chair"];
  }
}

const DIR_TO_ROOM_COORDS: Record<Direction, { x: number; z: number; faceInDeg: number }> = {
  North: { x: 0.5, z: 0.2, faceInDeg: 0 },
  "North-East": { x: 0.78, z: 0.22, faceInDeg: 0 },
  East: { x: 0.8, z: 0.5, faceInDeg: -90 },
  "South-East": { x: 0.78, z: 0.78, faceInDeg: -90 },
  South: { x: 0.5, z: 0.8, faceInDeg: 180 },
  "South-West": { x: 0.24, z: 0.78, faceInDeg: 180 },
  West: { x: 0.2, z: 0.5, faceInDeg: 90 },
  "North-West": { x: 0.22, z: 0.22, faceInDeg: 90 },
};

export function buildLocalRoomVastuPlacements(
  items: string[],
  itemAllocations: Record<string, Direction>
): Array<{
  item: string;
  x: number;
  z: number;
  rotationDeg: number;
  directionZone: DirectionCode;
  direction: Direction;
  status: VastuStatus;
  note: string;
}> {
  const bucketCounts: Record<string, number> = {};

  return items.map((item) => {
    const evalDefault = evaluateFurnitureAllocation(item, "North");
    const chosenDir =
      itemAllocations[item] ||
      (item.toLowerCase().includes("sink")
        ? "North-East"
        : item.toLowerCase().includes("pooja") || item.toLowerCase().includes("lamp")
          ? "North-East"
          : evalDefault.recommended);

    const lower = item.toLowerCase();
    const isSink = lower.includes("sink");
    const isPooja = lower.includes("pooja") || lower.includes("altar") || lower.includes("lamp");
    const isStove = lower.includes("stove") || lower.includes("cooktop");

    let status: VastuStatus;
    let tip: string;
    if (isSink) {
      status = ["North-East", "North", "East"].includes(chosenDir)
        ? "ideal"
        : ["South-East", "South-West"].includes(chosenDir)
          ? "attention"
          : "neutral";
      tip = "Keep water sink in NE or North, separate from the cooking stove.";
    } else if (isPooja) {
      status = chosenDir === "North-East"
        ? "ideal"
        : ["South", "South-West", "South-East"].includes(chosenDir)
          ? "attention"
          : "neutral";
      tip = "Place Pooja altar in NE facing East or West while praying.";
    } else if (isStove) {
      status = chosenDir === "South-East"
        ? "ideal"
        : ["North-East", "South-West"].includes(chosenDir)
          ? "attention"
          : "neutral";
      tip = "Place stove in SE (Agneya) so the cook faces East.";
    } else {
      const ev = evaluateFurnitureAllocation(item, chosenDir);
      status = ev.status;
      tip = ev.tip;
    }

    const base = DIR_TO_ROOM_COORDS[chosenDir];
    const count = bucketCounts[chosenDir] || 0;
    bucketCounts[chosenDir] = count + 1;

    // Smart non-overlapping spiral offset when multiple items share one Vastu corner
    const angle = count * 1.9;
    const rad = count === 0 ? 0 : Math.min(0.18, 0.1 + count * 0.04);
    const x = Math.max(0.14, Math.min(0.86, base.x + Math.cos(angle) * rad));
    const z = Math.max(0.14, Math.min(0.86, base.z + Math.sin(angle) * rad));

    return {
      item,
      x: Number(x.toFixed(3)),
      z: Number(z.toFixed(3)),
      rotationDeg: base.faceInDeg,
      directionZone: DIRECTION_TO_CODE[chosenDir],
      direction: chosenDir,
      status,
      note: tip,
    };
  });
}

export function getBuildingTypeInsight(
  homeType: string,
  mainDoor: Direction,
  length: number,
  width: number
): string {
  const ratio = width > 0 ? Math.max(length, width) / Math.min(length, width) : 1;
  const ratioText =
    ratio <= 1.5
      ? "Balanced rectangular proportion ideal for steady Vastu energy flow."
      : ratio <= 2.0
        ? "Good rectangular ratio; keep the central Brahmasthan uncluttered."
        : "Long plot ratio; use bright lighting and mirrors on North/East walls to balance depth.";
  const doorNote =
    ["North", "North-East", "East"].includes(mainDoor)
      ? `${mainDoor} main entrance is auspicious for ${homeType}.`
      : `${mainDoor} entrance works best with warm lighting, a clear threshold, and balanced room zones for ${homeType}.`;
  return `${doorNote} ${ratioText}`;
}

