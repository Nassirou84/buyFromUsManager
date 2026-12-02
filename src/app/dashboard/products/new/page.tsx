import type React from 'react';
import { AddProductView, type AddProductMode } from '@/sections/dashbord/modals/add-product';

export default async function Page({
  searchParams,
}: {
  searchParams: Promise<{ [key: string]: string | string[] | undefined }>;
}): Promise<React.JSX.Element> {
  const { mode } = await searchParams;
  const initialMode: AddProductMode = mode === 'manual' ? 'manual' : 'scrape';
  return <AddProductView initialMode={initialMode} />;
}
