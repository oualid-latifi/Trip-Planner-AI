import { useEffect, useRef, useState } from 'react';
import { connectTripSocket } from '../services/websocket/tripSocket';

/**
 * Écoute les modifications en temps réel d'un voyage partagé.
 * onEvent est appelé pour chaque modification (ex. recharger les données) ;
 * `lastEvent` contient le dernier message (auteur inclus) pour l'afficher brièvement.
 */
export function useTripEvents(tripId, onEvent) {
  const [lastEvent, setLastEvent] = useState(null);
  const handler = useRef(onEvent);
  handler.current = onEvent;

  useEffect(() => {
    if (!tripId) return undefined;
    const close = connectTripSocket(tripId, (event) => {
      setLastEvent(event);
      handler.current?.(event);
    });
    return close;
  }, [tripId]);

  useEffect(() => {
    if (!lastEvent) return undefined;
    const t = setTimeout(() => setLastEvent(null), 5000);
    return () => clearTimeout(t);
  }, [lastEvent]);

  return lastEvent;
}
