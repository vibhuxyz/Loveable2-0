import type { ImagesConfig } from "./core/schema";

export default {
  "provider": "cloudinary",
  "upload": {
    "maxBytes": 5242880,
    "allowedTypes": [
      "image/jpeg",
      "image/png",
      "image/webp"
    ]
  },
  "access": {
    "upload": [
      "admin"
    ],
    "delete": [
      "admin"
    ]
  },
  "slots": {
    "hero": {
      "aspectRatio": "16:9",
      "widths": [
        640,
        1024,
        1600,
        2400
      ],
      "sizes": "100vw",
      "format": "avif"
    },
    "product": {
      "aspectRatio": "4:3",
      "widths": [
        320,
        640,
        960
      ],
      "sizes": "(min-width: 1024px) 25vw, 50vw",
      "format": "webp"
    },
    "avatar": {
      "aspectRatio": "1:1",
      "widths": [
        64,
        128,
        256
      ],
      "sizes": "64px",
      "format": "webp"
    }
  }
} satisfies ImagesConfig;
