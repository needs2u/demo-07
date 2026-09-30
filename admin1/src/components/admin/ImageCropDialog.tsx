import { useCallback, useEffect, useRef, useState } from "react";
import { Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle, DialogDescription } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Crop as CropIcon } from "lucide-react";

const MAX_DISPLAY = 480;
// Long side of the cropped output — keeps admin-cropped uploads from
// silently ballooning to whatever resolution the source photo happened to
// be (phone camera photos are routinely 3000px+ on a side).
const MAX_OUTPUT = 1600;
const MIN_CROP = 40;

type Rect = { x: number; y: number; width: number; height: number };
type DragMode = "move" | "resize" | null;

function clamp(value: number, min: number, max: number) {
  return Math.min(Math.max(value, min), max);
}

interface ImageCropDialogProps {
  open: boolean;
  imageSrc: string;
  aspect?: number;
  onCancel: () => void;
  onSkip: () => void;
  onConfirm: (blob: Blob) => void;
}

function ImageCropDialog({ open, imageSrc, aspect, onCancel, onSkip, onConfirm }: ImageCropDialogProps) {
  const imgRef = useRef<HTMLImageElement>(null);
  const [displaySize, setDisplaySize] = useState<{ width: number; height: number } | null>(null);
  const [crop, setCrop] = useState<Rect | null>(null);
  const dragRef = useRef<{ mode: DragMode; startX: number; startY: number; startRect: Rect } | null>(null);

  // Reset for every new image handed to the dialog (a fresh crop rect
  // centered in the newly-measured display box), not just on first mount —
  // this dialog instance is reused across a multi-file selection queue.
  useEffect(() => {
    setDisplaySize(null);
    setCrop(null);
  }, [imageSrc]);

  const initCropForSize = useCallback((width: number, height: number) => {
    let initW: number;
    let initH: number;
    if (aspect) {
      const maxW = width * 0.85;
      const maxH = height * 0.85;
      if (maxW / aspect <= maxH) {
        initW = maxW;
        initH = maxW / aspect;
      } else {
        initH = maxH;
        initW = maxH * aspect;
      }
    } else {
      initW = width * 0.85;
      initH = height * 0.85;
    }
    setCrop({ x: (width - initW) / 2, y: (height - initH) / 2, width: initW, height: initH });
  }, [aspect]);

  const handleImageLoad = () => {
    const img = imgRef.current;
    if (!img) return;
    const { naturalWidth, naturalHeight } = img;
    let width: number;
    let height: number;
    if (naturalWidth >= naturalHeight) {
      width = Math.min(MAX_DISPLAY, naturalWidth);
      height = Math.round((width * naturalHeight) / naturalWidth);
    } else {
      height = Math.min(MAX_DISPLAY, naturalHeight);
      width = Math.round((height * naturalWidth) / naturalHeight);
    }
    setDisplaySize({ width, height });
    initCropForSize(width, height);
  };

  const onPointerMove = useCallback((e: PointerEvent) => {
    const drag = dragRef.current;
    if (!drag || !displaySize) return;
    const dx = e.clientX - drag.startX;
    const dy = e.clientY - drag.startY;

    if (drag.mode === "move") {
      setCrop((prev) => {
        if (!prev) return prev;
        const x = clamp(drag.startRect.x + dx, 0, displaySize.width - prev.width);
        const y = clamp(drag.startRect.y + dy, 0, displaySize.height - prev.height);
        return { ...prev, x, y };
      });
    } else if (drag.mode === "resize") {
      setCrop((prev) => {
        if (!prev) return prev;
        let width = clamp(drag.startRect.width + dx, MIN_CROP, displaySize.width - prev.x);
        let height = aspect ? width / aspect : clamp(drag.startRect.height + dy, MIN_CROP, displaySize.height - prev.y);
        if (aspect && prev.y + height > displaySize.height) {
          height = displaySize.height - prev.y;
          width = height * aspect;
        }
        return { ...prev, width, height };
      });
    }
  }, [displaySize, aspect]);

  const endDrag = useCallback(() => {
    dragRef.current = null;
  }, []);

  useEffect(() => {
    const move = (e: PointerEvent) => onPointerMove(e);
    const up = () => endDrag();
    window.addEventListener("pointermove", move);
    window.addEventListener("pointerup", up);
    return () => {
      window.removeEventListener("pointermove", move);
      window.removeEventListener("pointerup", up);
    };
  }, [onPointerMove, endDrag]);

  const startDrag = (mode: DragMode) => (e: React.PointerEvent) => {
    if (!crop) return;
    e.preventDefault();
    dragRef.current = { mode, startX: e.clientX, startY: e.clientY, startRect: { ...crop } };
  };

  const handleConfirm = () => {
    const img = imgRef.current;
    if (!img || !crop || !displaySize) return;
    const scaleX = img.naturalWidth / displaySize.width;
    const scaleY = img.naturalHeight / displaySize.height;
    const sx = crop.x * scaleX;
    const sy = crop.y * scaleY;
    const sw = crop.width * scaleX;
    const sh = crop.height * scaleY;

    let outW = sw;
    let outH = sh;
    if (outW > MAX_OUTPUT || outH > MAX_OUTPUT) {
      const scale = Math.min(MAX_OUTPUT / outW, MAX_OUTPUT / outH);
      outW = Math.round(outW * scale);
      outH = Math.round(outH * scale);
    }

    const canvas = document.createElement("canvas");
    canvas.width = Math.max(1, Math.round(outW));
    canvas.height = Math.max(1, Math.round(outH));
    const ctx = canvas.getContext("2d");
    if (!ctx) return;
    ctx.drawImage(img, sx, sy, sw, sh, 0, 0, canvas.width, canvas.height);
    canvas.toBlob((blob) => {
      if (blob) onConfirm(blob);
    }, "image/jpeg", 0.9);
  };

  return (
    <Dialog open={open} onOpenChange={(next) => { if (!next) onCancel(); }}>
      <DialogContent className="max-w-xl">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2"><CropIcon className="h-4 w-4" /> Crop Photo</DialogTitle>
          <DialogDescription>Drag to reposition, drag the corner handle to resize.</DialogDescription>
        </DialogHeader>

        <div className="flex justify-center bg-muted/40 rounded-md p-3 select-none">
          <div
            className="relative"
            style={{ width: displaySize?.width, height: displaySize?.height }}
          >
            <img
              ref={imgRef}
              src={imageSrc}
              alt="To crop"
              onLoad={handleImageLoad}
              draggable={false}
              className="block max-w-none"
              style={displaySize ? { width: displaySize.width, height: displaySize.height } : undefined}
            />
            {crop && displaySize && (
              <>
                {/* Dim mask outside the crop rect, via 4 bars around it */}
                <div className="absolute bg-black/50" style={{ left: 0, top: 0, width: "100%", height: crop.y }} />
                <div className="absolute bg-black/50" style={{ left: 0, top: crop.y + crop.height, width: "100%", height: displaySize.height - crop.y - crop.height }} />
                <div className="absolute bg-black/50" style={{ left: 0, top: crop.y, width: crop.x, height: crop.height }} />
                <div className="absolute bg-black/50" style={{ left: crop.x + crop.width, top: crop.y, width: displaySize.width - crop.x - crop.width, height: crop.height }} />

                <div
                  onPointerDown={startDrag("move")}
                  className="absolute border-2 border-primary cursor-move"
                  style={{ left: crop.x, top: crop.y, width: crop.width, height: crop.height }}
                >
                  <div
                    onPointerDown={startDrag("resize")}
                    className="absolute -right-1.5 -bottom-1.5 h-4 w-4 rounded-full bg-primary border-2 border-white shadow cursor-nwse-resize"
                  />
                </div>
              </>
            )}
          </div>
        </div>

        <DialogFooter className="sm:justify-between items-center">
          <Button variant="ghost" size="sm" onClick={onCancel}>Cancel</Button>
          <div className="flex gap-2">
            <Button variant="outline" size="sm" onClick={onSkip}>Use Original</Button>
            <Button size="sm" onClick={handleConfirm} disabled={!crop}>
              <CropIcon className="h-3.5 w-3.5 mr-1.5" /> Crop &amp; Continue
            </Button>
          </div>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

interface PendingCrop {
  src: string;
  fileName: string;
  fileType: string;
  aspect?: number;
  resolve: (file: File | null) => void;
}

/**
 * Intercepts a selected image file with a crop step before it's uploaded.
 * Usage: const { cropImage, cropperElement } = useImageCropper();
 * Render {cropperElement} once anywhere in the component, then in a file
 * input's onChange, replace `f` with `await cropImage(f)` (null means the
 * admin cancelled the whole selection for that file).
 */
export function useImageCropper() {
  const [pending, setPending] = useState<PendingCrop | null>(null);

  const cropImage = useCallback((file: File, aspect?: number): Promise<File | null> => {
    return new Promise((resolve) => {
      const reader = new FileReader();
      reader.onload = () => {
        setPending({ src: reader.result as string, fileName: file.name, fileType: file.type || "image/jpeg", aspect, resolve });
      };
      reader.onerror = () => resolve(file);
      reader.readAsDataURL(file);
    });
  }, []);

  const finish = (file: File | null) => {
    pending?.resolve(file);
    setPending(null);
  };

  const cropperElement = pending ? (
    <ImageCropDialog
      open
      imageSrc={pending.src}
      aspect={pending.aspect}
      onCancel={() => finish(null)}
      onSkip={() => {
        // "Use Original" — refetch the original bytes as a File. The data
        // URL is already decoded in `pending.src`, cheaper to just refetch
        // it (same-origin data: URI, no network) than re-thread the raw File.
        fetch(pending.src)
          .then((r) => r.blob())
          .then((blob) => finish(new File([blob], pending.fileName, { type: pending.fileType })));
      }}
      onConfirm={(blob) => finish(new File([blob], pending.fileName, { type: "image/jpeg" }))}
    />
  ) : null;

  return { cropImage, cropperElement };
}
