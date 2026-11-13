"use client";

import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { LocationModal, type LocationModalProps } from "@/components/patterns/modal/location-modal";
import { OfferModal, type OfferModalProps } from "@/components/patterns/modal/offer-modal";
import { ProductModal, type ProductModalProps } from "@/components/patterns/modal/product-modal";
import { UploadModal, type UploadModalProps } from "@/components/patterns/modal/upload-modal";

export type ModalVariant = "upload" | "location" | "product" | "offer";

export interface DialogSectionProps {
  variant: ModalVariant;
  trigger: { label: string };
  title: string;
  description?: string;
  upload?: Omit<UploadModalProps, "onClose">;
  location?: LocationModalProps;
  product?: Omit<ProductModalProps, "title">;
  offer?: Omit<OfferModalProps, "title" | "description">;
}

const WIDTH_CLASS = {
  upload: "max-w-xl",
  location: "max-w-xl",
  product: "max-w-4xl",
  offer: "max-w-4xl overflow-hidden p-0",
} as const satisfies Record<ModalVariant, string>;

function Body({ props, onClose }: { props: DialogSectionProps; onClose: () => void }) {
  const { variant, title, description, upload, location, product, offer } = props;
  if (variant === "upload" && upload) return <UploadModal {...upload} onClose={onClose} />;
  if (variant === "location" && location) return <LocationModal {...location} />;
  if (variant === "product" && product) return <ProductModal title={title} {...product} />;
  if (variant === "offer" && offer) return <OfferModal title={title} description={description} {...offer} />;
  return null;
}

export function DialogSection(props: DialogSectionProps) {
  const [isOpen, setIsOpen] = useState(false);
  const { variant, trigger, title, description } = props;
  const isBare = variant === "product" || variant === "offer";
  return (
    <section data-section="modal.dialog" data-variant={variant} className="flex justify-center py-6">
      <Button size="lg" onClick={() => setIsOpen(true)}>{trigger.label}</Button>
      <Dialog open={isOpen} onOpenChange={setIsOpen}>
        <DialogContent className={`${WIDTH_CLASS[variant]} max-h-svh overflow-y-auto rounded-3xl`}>
          <DialogHeader className={isBare ? "sr-only" : ""}>
            <DialogTitle className="text-2xl font-bold">{title}</DialogTitle>
            {description ? <DialogDescription className="text-base">{description}</DialogDescription> : <DialogDescription className="sr-only">{title}</DialogDescription>}
          </DialogHeader>
          <Body props={props} onClose={() => setIsOpen(false)} />
        </DialogContent>
      </Dialog>
    </section>
  );
}
