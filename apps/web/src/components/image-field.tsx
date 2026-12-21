"use client";
import Image from "next/image";
import { Field } from "./form";

export function ImageField({ imageId, error, hint }: { imageId: string | null; error?: string; hint?: string }) {
  return (
    <div className="flex flex-col gap-2">
      {imageId ? (
        <div className="flex items-center gap-4">
          <Image src={`/media/${imageId}`} alt="Current image" width={160} height={100} className="h-[100px] w-40 rounded object-cover" />
          <label className="flex items-center gap-2 text-sm"><input type="checkbox" name="removeImage" /> Remove this image</label>
        </div>
      ) : null}
      <Field label={imageId ? "Replace image" : "Image"} name="image" type="file" accept="image/jpeg,image/png,image/webp" error={error} hint={`JPG, PNG or WebP, up to 5 MB. ${hint ?? ""}`} />
    </div>
  );
}
