// Shared ref to the mounted expo-video VideoView, so the player context can
// call enterFullscreen() and startPictureInPicture().
export const videoViewRef = { current: null };
