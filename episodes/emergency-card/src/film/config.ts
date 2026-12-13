/** Global film settings. Everything on the timeline is a pure function of the frame number. */
export const FPS = 30;
export const DURATION = 48;
export const TOTAL_FRAMES = FPS * DURATION; // 1440
export const EXPORT_W = 1440;
export const EXPORT_H = 2560;
export const PREVIEW_W = 540;
export const PREVIEW_H = 960;
export const ASPECT = 9 / 16;

export type Lang = "hinglish" | "english";
export const LANGS: Lang[] = ["hinglish", "english"];

export const TABLE_Y = 0.74; // top surface of the walnut table
