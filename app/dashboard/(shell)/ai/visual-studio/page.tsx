import React, { Suspense } from 'react';
import PhotoStudio from './PhotoStudio';
import { LoadingMarker } from '@/app/components/LoadingOverlay';

export default function VisualStudioPage() {
  return (
    <Suspense fallback={<LoadingMarker />}>
      <PhotoStudio />
    </Suspense>
  );
}
