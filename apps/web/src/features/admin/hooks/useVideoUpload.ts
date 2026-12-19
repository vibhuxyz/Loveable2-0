import { useMutation } from "@tanstack/react-query";
import { adminApi } from "../api/adminApi";

export const MAX_VIDEO_BYTES = 100 * 1024 * 1024;

export function useVideoUpload(onUploaded: (url: string) => void) {
  return useMutation({
    mutationFn: async (file: File) => {
      if (!file.type.startsWith("video/")) throw new Error("Choose a video file");
      if (file.size > MAX_VIDEO_BYTES) throw new Error("Video must be under 100 MB");
      return adminApi.uploadVideo(file);
    },
    onSuccess: onUploaded,
  });
}
