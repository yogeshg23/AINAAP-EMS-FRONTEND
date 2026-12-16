export type ProfilePhotoRouteContext = {
  params: Promise<{ filename: string }>;
};

export const PROFILE_PHOTO_CONTENT_TYPES: Readonly<Record<string, string>> = {
  jpg: "image/jpeg",
  jpeg: "image/jpeg",
  png: "image/png",
  webp: "image/webp",
};
