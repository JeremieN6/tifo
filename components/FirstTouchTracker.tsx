'use client';

import { useEffect } from 'react';
import { recordFirstTouch } from '@/lib/first-touch';

export default function FirstTouchTracker() {
  useEffect(() => {
    // Pas de stockage local sur les pages a lien personnel (/avis/<jeton>).
    if (window.location.pathname.startsWith('/avis')) return;
    recordFirstTouch();
  }, []);

  return null;
}
