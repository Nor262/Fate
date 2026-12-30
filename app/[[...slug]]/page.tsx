import React from 'react';
import { notFound } from 'next/navigation';
import { MinhKinhWorkspace } from '../../src/components/MinhKinhWorkspace.tsx';
import { normalizeAppPath } from '../../src/lib/routes.ts';

export default async function AppCatchAllPage({
  params,
}: {
  params: Promise<{ slug?: string[] }>;
}) {
  const { slug } = await params;
  const rawPath = slug && slug.length > 0 ? `/${slug.join('/')}` : '/';
  const resolved = normalizeAppPath(rawPath);

  if (!resolved) {
    notFound();
  }

  return <MinhKinhWorkspace initialPath={resolved} />;
}
