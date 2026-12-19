export type LanguageCode = "en" | "hi" | "te" | "ta" | "kn" | "es";

export type Direction =
  | "North"
  | "North-East"
  | "East"
  | "South-East"
  | "South"
  | "South-West"
  | "West"
  | "North-West";

export type DirectionCode = "N" | "NE" | "E" | "SE" | "S" | "SW" | "W" | "NW" | "CENTER";

export type HomeType =
  | "Apartment"
  | "Single floor"
  | "Double floor"
  | "Office"
  | "Shop";

export type StylePreference = "Modern" | "Minimalist" | "Traditional" | "Luxury";

export type FurnitureKey =
  | "Bed"
  | "Sofa"
  | "Wardrobe"
  | "Table"
  | "TV Unit"
  | "Desk"
  | "Chair";

export type RoomType =
  | "hall"
  | "bedroom"
  | "master_bedroom"
  | "kitchen"
  | "bathroom"
  | "dining"
  | "pooja"
  | "study"
  | "balcony"
  | "staircase"
  | "office"
  | "shop"
  | "other";

export type VastuStatus = "ideal" | "neutral" | "attention";

export type AppPage = "setup" | "room3d" | "report" | "compass";
export type ViewTab = AppPage;
export type ViewerMode = "room" | "floor";

export type CameraPreset = "iso" | "top" | "front" | "side";

export interface UploadedMediaAsset {
  name: string;
  dataUrl: string;
  type: string;
  sizeKB: number;
}

export interface UploadedVideoAsset {
  name: string;
  objectUrl: string;
  dataUrl?: string; // inline base64 data URL if within server size cap
  keyframes?: string[]; // fallback extracted JPEG frames for large videos
  type: string;
  sizeMB: number;
  durationSec: number;
}

export interface RoomMediaBundle {
  photo: UploadedMediaAsset | null;
  video: UploadedVideoAsset | null;
}

export interface RoomFurniturePlacement {
  item: string;
  x: number; // 0..1 West -> East inside room
  z: number; // 0..1 North -> South inside room
  rotationDeg: number; // Y-axis rotation in degrees
  directionZone: DirectionCode;
  direction: Direction;
  status: VastuStatus;
  note: string;
}

export interface Room3DLayoutResult {
  roomKey: string;
  roomLabel: string;
  roomDirection: Direction;
  summary: string;
  mediaInsights: string;
  placements: RoomFurniturePlacement[];
  remedies: string[];
  generatedAt: number;
  language: LanguageCode;
}

export interface VastuFormConfig {
  homeType: HomeType;
  customHomeType: string;
  length: number;
  width: number;
  mainDoorDirection: Direction;
  windows: Direction[];
  rooms: {
    bedroom: number;
    bathroom: number;
    kitchen: number;
    hall: number;
  };
  customRooms: string[];
  furniture: FurnitureKey[];
  customFurniture: string[];
  style: StylePreference;
  roomAllocations: Record<string, Direction>;
  furnitureAllocations: Record<string, Direction>;
}

export interface RoomSlotItem {
  key: string;
  label: string;
  roomType: RoomType;
  kind: "master_bedroom" | "bedroom" | "bathroom" | "kitchen" | "hall" | "custom";
}

export interface FloorPlanRoom {
  id: string;
  name: string;
  roomType: RoomType;
  floor: number; // 0 = ground, 1 = first
  x: number; // 0..1 West->East
  z: number; // 0..1 North->South
  w: number; // 0..1 width
  d: number; // 0..1 depth
  directionZone: DirectionCode;
  status: VastuStatus;
  vastuNote: string;
  remedy: string;
}

export interface VastuReport {
  headline: string;
  overallScore: number;
  summary: string;
  voiceSummary: string;
  entranceAnalysis: {
    direction: string;
    status: VastuStatus;
    title: string;
    detail: string;
  };
  windowsAnalysis: string;
  dimensionRatioNote: string;
  elements: Array<{
    element: string;
    direction: string;
    balance: VastuStatus;
    note: string;
  }>;
  rooms: FloorPlanRoom[];
  remedies: Array<{
    title: string;
    priority: "high" | "medium" | "low";
    description: string;
  }>;
  styleRecommendations: {
    palette: string[];
    materials: string[];
    lightingNote: string;
    furnitureNote: string;
  };
}

export interface VoiceCommandResponse {
  transcript: string;
  reply: string;
  action:
    | "none"
    | "generate_report"
    | "view_3d"
    | "view_report"
    | "view_compass"
    | "camera_iso"
    | "camera_top"
    | "camera_front"
    | "toggle_explode"
    | "auto_allocate_vastu"
    | "reset_form";
  updates: {
    language?: LanguageCode;
    homeType?: HomeType;
    customHomeType?: string;
    length?: number;
    width?: number;
    mainDoorDirection?: Direction;
    addWindows?: string[];
    removeWindows?: string[];
    bedroomCount?: number;
    bathroomCount?: number;
    kitchenCount?: number;
    hallCount?: number;
    addCustomRooms?: string[];
    addFurniture?: string[];
    addCustomFurniture?: string[];
    style?: StylePreference;
    roomAllocations?: Record<string, Direction>;
    furnitureAllocations?: Record<string, Direction>;
  };
}
