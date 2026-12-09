"use client";

import { useEffect, useRef, useCallback } from "react";
import { sendTrackingEvents, shouldCountVisit, type TrackingEvent } from "@/lib/tracking-client";

export type TelemetryEventType =
  | "IMPRESSION"
  | "DWELL"
  | "GALLERY_SWIPE"
  | "SIZE_GUIDE_OPENED"
  | "BESPOKE_TOGGLED"
  | "CHECKOUT_DROP";

/**
 * Product-page telemetry.
 *  - Impression: one counted view per visitor per product per 30 minutes (client guard + server de-dupe).
 *  - Dwell: only time the tab was actually visible, sent once per visibility session.
 *  - Cart / wishlist counters are written by their API routes, not from here.
 */
export function useFashionTelemetry(productId?: string) {
  const queueRef = useRef<TrackingEvent[]>([]);
  const visibleSinceRef = useRef<number | null>(null);
  const accumulatedMsRef = useRef(0);

  const flushQueue = useCallback(() => {
    if (queueRef.current.length === 0) return;
    const events = queueRef.current;
    queueRef.current = [];
    sendTrackingEvents(events);
  }, []);

  const pushEvent = useCallback(
    (event: TrackingEvent) => {
      queueRef.current.push(event);
      if (queueRef.current.length >= 8) flushQueue();
    },
    [flushQueue]
  );

  const trackImpression = useCallback(
    (pId?: string) => {
      const target = pId || productId;
      if (!target || !shouldCountVisit("product", target)) return;
      // Views are the most valuable signal: send immediately instead of waiting for a batch.
      sendTrackingEvents([{ type: "IMPRESSION", productId: target }]);
    },
    [productId]
  );

  const pauseDwell = useCallback(() => {
    if (visibleSinceRef.current !== null) {
      accumulatedMsRef.current += Date.now() - visibleSinceRef.current;
      visibleSinceRef.current = null;
    }
    const seconds = Math.round(accumulatedMsRef.current / 1000);
    accumulatedMsRef.current = 0;
    if (productId && seconds >= 2) {
      pushEvent({ type: "DWELL", productId, metadata: { dwellSeconds: seconds } });
    }
    flushQueue();
  }, [productId, pushEvent, flushQueue]);

  const trackSizeGuideOpened = useCallback(
    (pId?: string) => {
      const target = pId || productId;
      if (target) pushEvent({ type: "SIZE_GUIDE_OPENED", productId: target });
    },
    [productId, pushEvent]
  );

  const trackBespokeToggled = useCallback(
    (isBespoke: boolean, pId?: string) => {
      const target = pId || productId;
      if (target) pushEvent({ type: "BESPOKE_TOGGLED", productId: target, metadata: { isBespoke } });
    },
    [productId, pushEvent]
  );

  const trackGallerySwiped = useCallback(
    (index: number, pId?: string) => {
      const target = pId || productId;
      if (target) pushEvent({ type: "GALLERY_SWIPE", productId: target, metadata: { imageIndex: index } });
    },
    [productId, pushEvent]
  );

  const trackCheckoutDrop = useCallback(
    (step: "address" | "measurements" | "payment", cartTotal?: number) => {
      pushEvent({ type: "CHECKOUT_DROP", metadata: { step, cartTotal } });
      flushQueue();
    },
    [pushEvent, flushQueue]
  );

  useEffect(() => {
    if (document.visibilityState === "visible") visibleSinceRef.current = Date.now();

    const interval = window.setInterval(flushQueue, 15000);
    const onVisibility = () => {
      if (document.visibilityState === "hidden") pauseDwell();
      else visibleSinceRef.current = Date.now();
    };

    document.addEventListener("visibilitychange", onVisibility);
    window.addEventListener("pagehide", pauseDwell);

    return () => {
      window.clearInterval(interval);
      document.removeEventListener("visibilitychange", onVisibility);
      window.removeEventListener("pagehide", pauseDwell);
      pauseDwell();
    };
  }, [flushQueue, pauseDwell]);

  return {
    trackImpression,
    trackSizeGuideOpened,
    trackBespokeToggled,
    trackGallerySwiped,
    trackCheckoutDrop,
    flushQueue,
  };
}
