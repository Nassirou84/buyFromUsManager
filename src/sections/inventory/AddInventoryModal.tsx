'use client';

import React, { useEffect, useRef, useState } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import { toast } from 'sonner';
import useLocales from '@/locales/use-locales';
import { Icon } from '@/components/lucide-icon';
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { formatWithCurrency } from '@/utils/lodash';
import useGetAllProducts from '@/api/product/get-all-products';
import type { Product } from '@/types/product';
import type { InventoryEntry, InventoryProduct } from '@/api/inventory/get-inventory';
import { useLookupSerialNumber } from '@/api/inventory/lookup-serial-number';
import { isSerialNumberTakenError, useAddInventory } from '@/api/inventory/add-inventory';
import { useUpdateInventory } from '@/api/inventory/update-inventory';
import { ProductThumb } from '@/sections/returns-rmas/components';
import { InventoryFlags, InventoryQuantityPrompt, QuantityStepper, type QuantityPromptValues } from './InventoryQuantityPrompt';
import { SerialCameraScanner, isCameraScanSupported } from './SerialCameraScanner';
import { refreshInventoryCache } from './inventory-cache';

const SEARCH_DELAY_MS = 300;
const MAX_RESULTS = 8;

const SECTION_LABEL = 'text-[11px] uppercase tracking-wider font-bold text-[#565e74] dark:text-slate-400';
const INPUT =
  'w-full h-10 rounded-lg border border-[#c3c6d7] dark:border-slate-600 bg-white dark:bg-slate-900 text-[13px] text-[#0b1c30] dark:text-white placeholder:text-[#737686] focus:outline-hidden focus:ring-2 focus:ring-[#2563eb]';
const SECONDARY_BUTTON =
  'flex items-center justify-center gap-1.5 px-3 h-10 rounded-lg border border-[#c3c6d7] dark:border-slate-600 bg-white dark:bg-slate-800 text-[12.5px] font-medium text-[#0b1c30] dark:text-white hover:bg-[#eff4ff] dark:hover:bg-slate-700 transition-colors disabled:opacity-50 disabled:cursor-not-allowed shrink-0';

const toInventoryProduct = (product: Product): InventoryProduct => ({
  id: product.id,
  uid: product.uid ?? null,
  title: product.title ?? null,
  slug: product.slug ?? null,
  coverImage: (product.photos?.find((p) => p.isCover) ?? product.photos?.[0])?.url ?? null,
  actualPrice: product.actualPrice ?? null,
});

/** What the quantity prompt is showing: an entry to update, or a product to add back with a scanned serial. */
interface PromptState {
  product: InventoryProduct | null;
  entry: InventoryEntry | null;
  serialNumber: string | null;
  orderUid: string | null;
  notice: string;
}

interface AddInventoryModalProps {
  open: boolean;
  onClose: () => void;
}

/**
 * Adds stock by hand. The admin scans (handheld scanner or camera) or types the serial number, which is looked up
 * at once: a serial already in stock or sold in an order opens a prompt showing the product, to update its quantity
 * or add it back. Otherwise they search the catalog for the product, set the quantity and add it.
 */
export const AddInventoryModal: React.FC<AddInventoryModalProps> = ({ open, onClose }) => {
  const { t } = useLocales();
  return (
    <Dialog open={open} onOpenChange={(next) => !next && onClose()}>
      <DialogContent className="max-w-xl w-[calc(100vw-24px)] max-h-[92vh] flex flex-col gap-4 bg-white dark:bg-[#131b2e] border-[#dce9ff] dark:border-slate-800 p-5 sm:p-6">
        <DialogHeader className="text-left">
          <DialogTitle className="text-[17px] font-bold text-[#0b1c30] dark:text-white">{t('inventory_add_title')}</DialogTitle>
          <DialogDescription className="text-[12.5px] text-[#565e74] dark:text-slate-400">{t('inventory_add_desc')}</DialogDescription>
        </DialogHeader>
        {/* Mounted only while open, so the catalog search and camera run only then and every opening starts blank. */}
        {open && <AddInventoryForm onDone={onClose} />}
      </DialogContent>
    </Dialog>
  );
};

const AddInventoryForm: React.FC<{ onDone: () => void }> = ({ onDone }) => {
  const { t } = useLocales();
  const queryClient = useQueryClient();
  const serialInputRef = useRef<HTMLInputElement | null>(null);
  const searchInputRef = useRef<HTMLInputElement | null>(null);

  const [serialNumber, setSerialNumber] = useState('');
  // The serial number the last lookup found nothing for (the message is hidden once the field changes).
  const [unmatchedSerial, setUnmatchedSerial] = useState<string | null>(null);
  const [isCameraOpen, setIsCameraOpen] = useState(false);
  const [scanError, setScanError] = useState('');

  const [search, setSearch] = useState('');
  const [keyword, setKeyword] = useState('');
  const [product, setProduct] = useState<InventoryProduct | null>(null);
  const [quantity, setQuantity] = useState(1);
  const [flags, setFlags] = useState({ isAvailable: true, canBeResold: true });
  const [prompt, setPrompt] = useState<PromptState | null>(null);

  const { mutate: lookup, isPending: isLookingUp } = useLookupSerialNumber();
  const { mutate: addEntry, isPending: isAdding } = useAddInventory();
  const { mutate: updateEntry, isPending: isUpdating } = useUpdateInventory();
  const { data: found, isLoading: isSearching } = useGetAllProducts(1, { keyword: keyword || undefined });

  useEffect(() => {
    const timer = window.setTimeout(() => setKeyword(search.trim()), SEARCH_DELAY_MS);
    return () => window.clearTimeout(timer);
  }, [search]);

  const trimmedSerial = serialNumber.trim();
  const quantityIsValid = Number.isInteger(quantity) && quantity >= 1;

  const finish = (entry: InventoryEntry, messageKey: string): void => {
    refreshInventoryCache(queryClient, entry);
    toast.success(t(messageKey));
    setPrompt(null);
    onDone();
  };

  // The serial number is already on an entry: offer to update that entry instead of counting the unit twice.
  const promptUpdate = (entry: InventoryEntry, serial: string | null): void =>
    setPrompt({
      product: entry.product,
      entry,
      serialNumber: serial ?? entry.serialNumber,
      orderUid: null,
      notice: t('inventory_serial_in_stock'),
    });

  const runLookup = (value: string): void => {
    const serial = value.trim();
    if (!serial || isLookingUp) return;
    setSerialNumber(serial);
    setUnmatchedSerial(null);
    lookup(serial, {
      onSuccess: (result) => {
        if (result.match === 'inventory' && result.inventory) {
          promptUpdate(result.inventory, result.serialNumber);
        } else if (result.match === 'order_item' && result.product) {
          // Known product, not in stock: preselect it here too, in case the admin closes the prompt.
          setProduct(result.product);
          setPrompt({
            product: result.product,
            entry: null,
            serialNumber: result.serialNumber,
            orderUid: result.orderUid,
            notice: t('inventory_serial_sold', { order: result.orderUid ?? '—' }),
          });
        } else {
          setUnmatchedSerial(serial);
          if (!product) searchInputRef.current?.focus();
        }
      },
      onError: () => {
        toast.error(t('inventory_toast_lookup_error'));
      },
    });
  };

  const handleAddError = (error: unknown, serial: string | null): void => {
    if (isSerialNumberTakenError(error)) {
      promptUpdate(error.inventory, serial);
      return;
    }
    toast.error(t('inventory_toast_add_error'));
  };

  const handleSubmit = (): void => {
    if (!product || !quantityIsValid) return;
    const serial = trimmedSerial || null;
    addEntry(
      { productId: product.id, quantity, serialNumber: serial, ...flags },
      {
        onSuccess: (entry) => finish(entry, 'inventory_toast_added'),
        onError: (error) => handleAddError(error, serial),
      },
    );
  };

  const handlePromptConfirm = (values: QuantityPromptValues): void => {
    if (!prompt) return;
    if (prompt.entry) {
      updateEntry(
        { id: prompt.entry.id, ...values },
        {
          onSuccess: (entry) => finish(entry, 'inventory_toast_updated'),
          onError: () => toast.error(t('inventory_toast_update_error')),
        },
      );
      return;
    }
    if (!prompt.product) return;
    addEntry(
      { productId: prompt.product.id, serialNumber: prompt.serialNumber, ...values },
      {
        onSuccess: (entry) => finish(entry, 'inventory_toast_added'),
        onError: (error) => handleAddError(error, prompt.serialNumber),
      },
    );
  };

  const handleCameraRequested = (): void => {
    setScanError('');
    if (!isCameraScanSupported()) {
      setScanError(t('inventory_scan_unsupported'));
      return;
    }
    setIsCameraOpen(true);
  };

  const results = (found?.products ?? []).slice(0, MAX_RESULTS);

  return (
    <>
      <div className="flex-1 min-h-0 overflow-y-auto flex flex-col gap-5 pr-1">
        {/* 1. Serial number: a handheld scanner types into the focused field and presses Enter. */}
        <section className="flex flex-col gap-2">
          <label htmlFor="inventory-serial" className={SECTION_LABEL}>
            {t('inventory_serial_label')}
          </label>
          <div className="flex items-center gap-2">
            <div className="relative flex-1 min-w-0">
              <Icon name="qr_code_scanner" className="absolute left-3 top-1/2 -translate-y-1/2 text-[18px] text-[#737686]" />
              <input
                id="inventory-serial"
                ref={serialInputRef}
                value={serialNumber}
                onChange={(e) => {
                  setSerialNumber(e.target.value);
                  setUnmatchedSerial(null);
                }}
                onKeyDown={(e) => {
                  if (e.key === 'Enter') {
                    e.preventDefault();
                    runLookup(serialNumber);
                  }
                }}
                maxLength={100}
                autoFocus
                autoComplete="off"
                spellCheck={false}
                placeholder={t('inventory_serial_placeholder')}
                className={`${INPUT} pl-10 pr-3 font-mono`}
              />
            </div>
            <button
              type="button"
              onClick={() => runLookup(serialNumber)}
              disabled={!trimmedSerial || isLookingUp}
              className={SECONDARY_BUTTON}
            >
              <Icon name={isLookingUp ? 'progress_activity' : 'search'} className={`text-[16px] ${isLookingUp ? 'animate-spin' : ''}`} />
              <span className="hidden sm:inline">{t('inventory_serial_lookup')}</span>
            </button>
            {!isCameraOpen && (
              <button type="button" onClick={handleCameraRequested} className={SECONDARY_BUTTON} aria-label={t('inventory_scan_use_camera')} title={t('inventory_scan_use_camera')}>
                <Icon name="photo_camera" className="text-[16px]" />
              </button>
            )}
          </div>
          <p className="text-[11.5px] text-[#565e74] dark:text-slate-400">{t('inventory_serial_hint')}</p>
          {isCameraOpen && (
            <SerialCameraScanner
              onDetected={(value) => {
                setIsCameraOpen(false);
                runLookup(value);
              }}
              onError={(key) => {
                setIsCameraOpen(false);
                setScanError(t(key));
              }}
              onCancel={() => setIsCameraOpen(false)}
            />
          )}
          {scanError && (
            <p className="flex items-center gap-1.5 text-[11.5px] text-[#ba1a1a] dark:text-red-400">
              <Icon name="error" className="text-[15px] shrink-0" />
              <span>{scanError}</span>
            </p>
          )}
          {unmatchedSerial && unmatchedSerial === trimmedSerial && (
            <p className="flex items-start gap-1.5 px-3 py-2 rounded-lg bg-[#eff4ff] dark:bg-slate-800 text-[12px] text-[#0b1c30] dark:text-slate-200">
              <Icon name="info" className="text-[15px] shrink-0 mt-px text-[#004ac6] dark:text-blue-300" />
              <span>{t('inventory_serial_no_match', { serial: unmatchedSerial })}</span>
            </p>
          )}
        </section>

        {/* 2. Product: picked from a catalog search (or preselected by a serial number lookup). */}
        <section className="flex flex-col gap-2">
          <span className={SECTION_LABEL}>{t('inventory_product_label')}</span>
          {product ? (
            <div className="flex items-center gap-3 p-2.5 rounded-lg border border-[#2563eb] bg-[#eff4ff] dark:bg-blue-950/30">
              <ProductThumb src={product.coverImage ?? undefined} alt={product.title ?? ''} className="w-11 h-11 rounded-md" />
              <span className="flex-1 min-w-0 flex flex-col gap-0.5">
                <span className="text-[13px] font-semibold text-[#0b1c30] dark:text-white line-clamp-2">
                  {product.title || t('inventory_untitled_product')}
                </span>
                {typeof product.actualPrice === 'number' && (
                  <span className="text-[11.5px] font-bold text-[#004ac6] dark:text-blue-400">{formatWithCurrency(product.actualPrice)}</span>
                )}
              </span>
              <button
                type="button"
                onClick={() => {
                  setProduct(null);
                  window.setTimeout(() => searchInputRef.current?.focus(), 0);
                }}
                className="px-3 py-1.5 text-xs font-semibold rounded-lg text-[#004ac6] dark:text-blue-300 hover:bg-[#dae2fd] dark:hover:bg-slate-800 transition-colors shrink-0"
              >
                {t('inventory_product_change')}
              </button>
            </div>
          ) : (
            <>
              <div className="relative">
                <Icon name="search" className="absolute left-3 top-1/2 -translate-y-1/2 text-[18px] text-[#737686]" />
                <input
                  ref={searchInputRef}
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  type="search"
                  placeholder={t('inventory_product_search_placeholder')}
                  aria-label={t('inventory_product_search_placeholder')}
                  className={`${INPUT} pl-10 pr-3`}
                />
              </div>
              <div className="flex flex-col gap-1.5 max-h-64 overflow-y-auto">
                {isSearching ? (
                  <p className="p-3 text-[12.5px] text-[#565e74] dark:text-slate-400 flex items-center gap-2">
                    <Icon name="progress_activity" className="text-[15px] animate-spin" />
                    {t('inventory_product_searching')}
                  </p>
                ) : results.length === 0 ? (
                  <p className="p-3 text-[12.5px] text-[#565e74] dark:text-slate-400">{t('inventory_product_search_empty')}</p>
                ) : (
                  results.map((item) => {
                    const candidate = toInventoryProduct(item);
                    return (
                      <button
                        key={item.id}
                        type="button"
                        onClick={() => setProduct(candidate)}
                        className="flex items-center gap-3 p-2 rounded-lg border border-[#e5eeff] dark:border-slate-700 text-left hover:border-[#2563eb] hover:bg-[#f8f9ff] dark:hover:bg-slate-800 transition-colors"
                      >
                        <ProductThumb src={candidate.coverImage ?? undefined} alt={candidate.title ?? ''} className="w-10 h-10 rounded-md" />
                        <span className="flex-1 min-w-0 flex flex-col gap-0.5">
                          <span className="text-[12.5px] font-semibold text-[#0b1c30] dark:text-white line-clamp-1">
                            {candidate.title || t('inventory_untitled_product')}
                          </span>
                          <span className="flex items-center gap-2 text-[11px] text-[#565e74] dark:text-slate-400">
                            {typeof candidate.actualPrice === 'number' && (
                              <span className="font-bold text-[#004ac6] dark:text-blue-400">{formatWithCurrency(candidate.actualPrice)}</span>
                            )}
                            {candidate.uid && <span className="font-mono truncate">{candidate.uid}</span>}
                          </span>
                        </span>
                        <span className="text-[11.5px] font-semibold text-[#004ac6] dark:text-blue-300 shrink-0">{t('inventory_product_select')}</span>
                      </button>
                    );
                  })
                )}
              </div>
            </>
          )}
        </section>

        {/* 3. Quantity and flags. */}
        <section className="flex flex-col gap-2">
          <span className={SECTION_LABEL}>{t('inventory_quantity')}</span>
          <QuantityStepper value={quantity} min={1} onChange={setQuantity} label={t('inventory_quantity')} />
          {!quantityIsValid && <span className="text-[11.5px] text-[#ba1a1a] dark:text-red-400">{t('inventory_quantity_min_one')}</span>}
        </section>
        <InventoryFlags isAvailable={flags.isAvailable} canBeResold={flags.canBeResold} onChange={setFlags} />
      </div>

      <div className="flex items-center justify-end gap-2 pt-4 border-t border-[#e5eeff] dark:border-slate-800">
        <button
          type="button"
          onClick={onDone}
          disabled={isAdding}
          className="px-4 h-10 rounded-lg bg-[#eff4ff] dark:bg-slate-800 text-[#0b1c30] dark:text-white hover:bg-[#dae2fd] dark:hover:bg-slate-700 text-[13px] font-medium transition-colors disabled:opacity-60"
        >
          {t('cancel')}
        </button>
        <button
          type="button"
          onClick={handleSubmit}
          disabled={!product || !quantityIsValid || isAdding || isLookingUp}
          className="flex items-center gap-1.5 px-4 h-10 rounded-lg bg-[#004ac6] hover:bg-[#2563eb] text-white text-[13px] font-semibold transition-colors disabled:opacity-60 disabled:cursor-not-allowed"
        >
          <Icon name={isAdding && !prompt ? 'progress_activity' : 'add'} className={`text-[16px] ${isAdding && !prompt ? 'animate-spin' : ''}`} />
          {t('inventory_add_btn')}
        </button>
      </div>

      <InventoryQuantityPrompt
        open={prompt !== null}
        onClose={() => {
          setPrompt(null);
          serialInputRef.current?.focus();
        }}
        product={prompt?.product ?? null}
        entry={prompt?.entry}
        serialNumber={prompt?.serialNumber}
        orderUid={prompt?.orderUid}
        notice={prompt?.notice}
        initialQuantity={quantityIsValid ? quantity : 1}
        isPending={isAdding || isUpdating}
        onConfirm={handlePromptConfirm}
      />
    </>
  );
};
