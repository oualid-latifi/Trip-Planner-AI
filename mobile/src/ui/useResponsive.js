import { useEffect, useState } from 'react';
import { AccessibilityInfo, useWindowDimensions } from 'react-native';
import { breakpoints } from './theme';

/** Dimensions réactives (rotation, redimensionnement du navigateur) : aucun calcul figé au chargement du module. */
export function useResponsive() {
  const { width, height } = useWindowDimensions();
  return {
    width,
    height,
    isNarrow: width < 360,
    isTablet: width >= breakpoints.tablet,
    isDesktop: width >= breakpoints.desktop,
    /** Nombre de colonnes pour une grille de cartes. */
    columns: width >= breakpoints.desktop ? 3 : width >= breakpoints.tablet ? 2 : 1,
  };
}

/** Vrai si l'utilisateur a demandé de réduire les animations. */
export function useReducedMotion() {
  const [reduced, setReduced] = useState(false);
  useEffect(() => {
    let alive = true;
    AccessibilityInfo.isReduceMotionEnabled?.().then((v) => alive && setReduced(!!v)).catch(() => {});
    const sub = AccessibilityInfo.addEventListener?.('reduceMotionChanged', setReduced);
    return () => { alive = false; sub?.remove?.(); };
  }, []);
  return reduced;
}
