import { useEffect, useState } from 'react';
import { getOfflineState, subscribeOfflineState } from '../services/sync/offlineState';

export function useOfflineState() {
  const [state, setState] = useState(getOfflineState());
  useEffect(() => subscribeOfflineState(setState), []);
  return state;
}
