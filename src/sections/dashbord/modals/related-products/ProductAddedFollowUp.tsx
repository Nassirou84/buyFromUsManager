import React from 'react';
import { CompatibleAutomobilesModal } from './CompatibleAutomobilesModal';
import { RelatedProductsModal } from './RelatedProductsModal';
import { type AddedProduct } from './shared';

export interface ProductAddedFollowUpProps {
  /** The product just published; null when there is nothing to follow up. */
  product: (AddedProduct & { isAutomobile: boolean }) | null;
  /** Called when the admin finishes or skips. */
  onDone: () => void;
}

// After a product is published: Automobile-category products ask for compatible vehicles,
// every other product asks for related products.
export const ProductAddedFollowUp: React.FC<ProductAddedFollowUpProps> = ({ product, onDone }) => {
  const added = product ? { uid: product.uid, title: product.title } : null;

  return (
    <>
      <RelatedProductsModal product={product && !product.isAutomobile ? added : null} onClose={onDone} />
      <CompatibleAutomobilesModal product={product?.isAutomobile ? added : null} onClose={onDone} />
    </>
  );
};
