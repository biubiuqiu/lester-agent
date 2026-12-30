"use client";
/* eslint-disable @next/next/no-img-element -- Temporary local object URLs are revoked on unmount. */

import { Dialog } from "@astryxdesign/core/Dialog";
import { Card } from "@astryxdesign/core/Card";
import { Thumbnail } from "@astryxdesign/core/Thumbnail";
import { ContentButton } from "@/components/action-button";
import { useEffect, useRef, useState } from "react";
import { FileGlyph } from "./file-glyph";
import { X } from "@/components/action-icons";
import { attachmentSize } from "@/lib/attachments";
import { useT } from "./i18n";

function LocalImage({ file, alt }: { file: File; alt: string }) {
  const image = useRef<HTMLImageElement>(null);
  useEffect(() => {
    const url = URL.createObjectURL(file);
    if (image.current) image.current.src = url;
    return () => URL.revokeObjectURL(url);
  }, [file]);
  return <img ref={image} alt={alt} />;
}

function AttachmentThumbnail({ file, onOpen }: { file: File; onOpen: () => void }) {
  const [src, setSrc] = useState<string>();
  useEffect(() => {
    const url = URL.createObjectURL(file);
    const frame = requestAnimationFrame(() => setSrc(url));
    return () => { cancelAnimationFrame(frame); URL.revokeObjectURL(url); };
  }, [file]);
  return <Thumbnail className="attachment-thumbnail" src={src} label={file.name} onClick={onOpen} />;
}

export function PendingAttachments({ files, disabled, onRemove }: { files: File[]; disabled: boolean; onRemove: (index: number) => void }) {
  const t = useT();
  const [selected, setSelected] = useState<File | null>(null);
  return <>
    {files.length ? <div className="pending-attachments">{files.map((file, index) => {
      const image = /^image\/(png|jpeg|gif|webp|avif|bmp)$/.test(file.type);
      return <Card key={`${file.name}-${file.size}-${file.lastModified}`} className="pending-attachment" variant="muted" padding={1.5}>
        {image ? <AttachmentThumbnail file={file} onOpen={() => setSelected(file)} /> : <FileGlyph file={file} size={17} />}
        <span className="attachment-label"><strong title={file.name}>{file.name}</strong><small>{attachmentSize(file.size)}</small></span>
        <ContentButton type="button" disabled={disabled} onClick={() => onRemove(index)} aria-label={t("移除 {0}", [file.name])}><X size={14} /></ContentButton>
      </Card>;
    })}</div> : null}
    <Dialog className="attachment-preview-dialog" isOpen={!!selected} purpose="form" width={760} padding={3} maxHeight="calc(100dvh - 24px)" aria-label={t("图片预览")} onOpenChange={open => { if (!open) setSelected(null); }}>
      {selected ? <><header><strong>{selected.name}</strong><ContentButton type="button" aria-label={t("关闭图片预览")} onClick={() => setSelected(null)}><X size={18} /></ContentButton></header><LocalImage file={selected} alt={selected.name} /><small>{attachmentSize(selected.size)}</small></> : null}
    </Dialog>
  </>;
}
