import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { ActivityIndicator, Alert, Linking, Platform, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import MapView, { Marker, Polyline, PROVIDER_GOOGLE, type Region } from 'react-native-maps';
import * as Location from 'expo-location';
import { Stack, useLocalSearchParams } from 'expo-router';
import { errorMessage, itineraryApi } from '../../services/api/itineraryBudgetApi';
import type { MapMarker, TripMap } from '../../types/itineraryBudget';
import { activityCategories, colors, dayColor, formatDate, formatTime } from '../../utils/format';

type Coordinates = { latitude: number; longitude: number };

const DEFAULT_REGION: Region = { latitude: 31.6295, longitude: -7.9811, latitudeDelta: 0.08, longitudeDelta: 0.08 };
const EDGE_PADDING = { top: 80, right: 60, bottom: 260, left: 60 };

export default function TripMapScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const tripId = Number(id);
  const mapRef = useRef<MapView>(null);

  const [data, setData] = useState<TripMap | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [dayFilter, setDayFilter] = useState<number | null>(null); // null = tous les jours
  const [selected, setSelected] = useState<MapMarker | null>(null);
  const [userLocation, setUserLocation] = useState<Coordinates | null>(null);
  const [locationGranted, setLocationGranted] = useState(false);

  const load = useCallback(async () => {
    try {
      setError(null);
      setData(await itineraryApi.map(tripId));
    } catch (e) {
      setError(errorMessage(e));
    } finally {
      setLoading(false);
    }
  }, [tripId]);

  useEffect(() => {
    load();
  }, [load]);

  const visibleDays = useMemo(
    () => (data?.days ?? []).filter((d) => dayFilter == null || d.dayNumber === dayFilter),
    [data, dayFilter],
  );
  const visibleMarkers = useMemo(() => visibleDays.flatMap((d) => d.markers), [visibleDays]);

  const fitToMarkers = useCallback(
    (extra: Coordinates[] = []) => {
      const coordinates = [...visibleMarkers.map(({ latitude, longitude }) => ({ latitude, longitude })), ...extra];
      if (coordinates.length === 0) return;
      if (coordinates.length === 1) {
        mapRef.current?.animateToRegion({ ...coordinates[0], latitudeDelta: 0.02, longitudeDelta: 0.02 }, 400);
      } else {
        mapRef.current?.fitToCoordinates(coordinates, { edgePadding: EDGE_PADDING, animated: true });
      }
    },
    [visibleMarkers],
  );

  useEffect(() => {
    const timer = setTimeout(() => fitToMarkers(), 300);
    return () => clearTimeout(timer);
  }, [fitToMarkers]);

  /** La position GPS n'est demandée qu'à l'initiative de l'utilisateur (cahier des charges §9). */
  const locateMe = async () => {
    try {
      const { status } = await Location.requestForegroundPermissionsAsync();
      if (status !== 'granted') {
        Alert.alert('Localisation refusée', 'Autorisez la localisation dans les réglages pour afficher votre position.');
        return;
      }
      setLocationGranted(true);
      const position = await Location.getCurrentPositionAsync({ accuracy: Location.Accuracy.Balanced });
      const coords = { latitude: position.coords.latitude, longitude: position.coords.longitude };
      setUserLocation(coords);
      mapRef.current?.animateToRegion({ ...coords, latitudeDelta: 0.03, longitudeDelta: 0.03 }, 500);
    } catch (e) {
      Alert.alert('Erreur', 'Position indisponible pour le moment.');
    }
  };

  /** Ouvre l'itinéraire dans Google Maps / Plans (depuis la position actuelle si connue). */
  const openDirections = (marker: MapMarker) => {
    const destination = `${marker.latitude},${marker.longitude}`;
    const origin = userLocation ? `&origin=${userLocation.latitude},${userLocation.longitude}` : '';
    const label = encodeURIComponent(marker.name);
    const url =
      Platform.OS === 'ios'
        ? `http://maps.apple.com/?daddr=${destination}&q=${label}`
        : `https://www.google.com/maps/dir/?api=1&destination=${destination}${origin}&travelmode=walking`;
    Linking.openURL(url).catch(() => Alert.alert('Erreur', "Impossible d'ouvrir l'application de navigation."));
  };

  const initialRegion: Region =
    data?.centerLatitude != null && data?.centerLongitude != null
      ? { latitude: data.centerLatitude, longitude: data.centerLongitude, latitudeDelta: 0.08, longitudeDelta: 0.08 }
      : DEFAULT_REGION;

  const visibleDistance = visibleDays.reduce((sum, d) => sum + d.distanceKm, 0);

  if (loading) {
    return (
      <View style={styles.center}>
        <ActivityIndicator size="large" color={colors.primary} />
      </View>
    );
  }

  return (
    <View style={styles.container}>
      <Stack.Screen options={{ headerShown: true, title: data?.destination ? `Carte · ${data.destination}` : 'Carte' }} />

      <MapView
        ref={mapRef}
        style={StyleSheet.absoluteFill}
        provider={Platform.OS === 'android' ? PROVIDER_GOOGLE : undefined}
        initialRegion={initialRegion}
        showsUserLocation={locationGranted}
        showsMyLocationButton={false}
        onPress={() => setSelected(null)}
      >
        {visibleDays.map((day) => {
          const color = dayColor(day.dayNumber);
          return [
            day.markers.length > 1 && (
              <Polyline
                key={`route-${day.dayId}`}
                coordinates={day.markers.map(({ latitude, longitude }) => ({ latitude, longitude }))}
                strokeColor={color}
                strokeWidth={3}
                lineDashPattern={[8, 6]}
              />
            ),
            ...day.markers.map((m) => (
              <Marker
                key={`marker-${m.activityId}`}
                coordinate={{ latitude: m.latitude, longitude: m.longitude }}
                onPress={(e) => {
                  e.stopPropagation();
                  setSelected(m);
                }}
                tracksViewChanges={false}
              >
                <View style={[styles.pin, { backgroundColor: color }, m.status === 'SUGGESTED' && styles.pinSuggested]}>
                  <Text style={styles.pinText}>{m.order}</Text>
                </View>
              </Marker>
            )),
          ];
        })}
      </MapView>

      {/* Filtre par journée */}
      <View style={styles.filterBar}>
        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.filterContent}>
          <FilterChip label="Tous" active={dayFilter == null} color={colors.primary} onPress={() => setDayFilter(null)} />
          {data?.days.map((d) => (
            <FilterChip
              key={d.dayId}
              label={`Jour ${d.dayNumber}`}
              active={dayFilter === d.dayNumber}
              color={dayColor(d.dayNumber)}
              onPress={() => setDayFilter(d.dayNumber)}
            />
          ))}
        </ScrollView>
      </View>

      {/* Boutons flottants */}
      <View style={styles.floatingButtons}>
        <Pressable style={styles.roundButton} onPress={locateMe}>
          <Text style={styles.roundButtonText}>◎</Text>
        </Pressable>
        <Pressable style={styles.roundButton} onPress={() => fitToMarkers(userLocation ? [userLocation] : [])}>
          <Text style={styles.roundButtonText}>⤢</Text>
        </Pressable>
      </View>

      {/* Panneau d'information */}
      <View style={styles.sheet}>
        {error ? (
          <Pressable onPress={load}>
            <Text style={styles.error}>{error} — Toucher pour réessayer</Text>
          </Pressable>
        ) : selected ? (
          <View>
            <View style={styles.sheetRow}>
              <View style={[styles.dot, { backgroundColor: dayColor(selected.dayNumber) }]} />
              <Text style={styles.sheetMeta}>
                Jour {selected.dayNumber} · étape {selected.order}
                {selected.startTime ? ` · ${formatTime(selected.startTime)}` : ''}
              </Text>
            </View>
            <Text style={styles.sheetTitle}>{selected.name}</Text>
            {(selected.locationName || selected.address) && (
              <Text style={styles.sheetMeta}>📍 {selected.locationName ?? selected.address}</Text>
            )}
            <Text style={styles.sheetMeta}>
              {activityCategories[selected.category]?.label}
              {selected.status === 'SUGGESTED' ? ' · Suggestion IA' : ''}
            </Text>
            <Pressable style={styles.directionsButton} onPress={() => openDirections(selected)}>
              <Text style={styles.directionsText}>Itinéraire</Text>
            </Pressable>
          </View>
        ) : (
          <View>
            <Text style={styles.sheetTitle}>
              {visibleMarkers.length} lieu(x){dayFilter != null ? ` · Jour ${dayFilter}` : ''}
            </Text>
            <Text style={styles.sheetMeta}>
              Distance entre les étapes : {visibleDistance.toFixed(1)} km (à vol d'oiseau)
            </Text>
            {dayFilter != null && visibleDays[0]?.date && (
              <Text style={styles.sheetMeta}>{formatDate(visibleDays[0].date)}</Text>
            )}
            {data && data.activitiesWithoutLocation > 0 && (
              <Text style={styles.hint}>
                {data.activitiesWithoutLocation} activité(s) sans coordonnées ne sont pas affichées.
              </Text>
            )}
            {visibleMarkers.length === 0 && (
              <Text style={styles.hint}>Ajoutez une latitude et une longitude aux activités pour les voir ici.</Text>
            )}
            <Text style={styles.hint}>Touchez un marqueur pour voir le lieu et lancer l'itinéraire.</Text>
          </View>
        )}
      </View>
    </View>
  );
}

function FilterChip({ label, active, color, onPress }: { label: string; active: boolean; color: string; onPress: () => void }) {
  return (
    <Pressable onPress={onPress} style={[styles.filterChip, active && { backgroundColor: color, borderColor: color }]}>
      <Text style={[styles.filterChipText, active && { color: '#fff' }]}>{label}</Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1 },
  center: { flex: 1, alignItems: 'center', justifyContent: 'center' },

  pin: {
    width: 30,
    height: 30,
    borderRadius: 15,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 2,
    borderColor: '#fff',
  },
  pinSuggested: { borderStyle: 'dashed', opacity: 0.75 },
  pinText: { color: '#fff', fontWeight: '700', fontSize: 13 },

  filterBar: { position: 'absolute', top: 10, left: 0, right: 0 },
  filterContent: { paddingHorizontal: 12, gap: 8 },
  filterChip: {
    paddingHorizontal: 14,
    paddingVertical: 7,
    borderRadius: 16,
    backgroundColor: '#fff',
    borderWidth: 1,
    borderColor: colors.border,
    elevation: 2,
    shadowColor: '#000',
    shadowOpacity: 0.1,
    shadowRadius: 3,
    shadowOffset: { width: 0, height: 1 },
  },
  filterChipText: { fontWeight: '600', color: colors.text },

  floatingButtons: { position: 'absolute', right: 14, bottom: 220, gap: 10 },
  roundButton: {
    width: 46,
    height: 46,
    borderRadius: 23,
    backgroundColor: '#fff',
    alignItems: 'center',
    justifyContent: 'center',
    elevation: 3,
    shadowColor: '#000',
    shadowOpacity: 0.15,
    shadowRadius: 4,
    shadowOffset: { width: 0, height: 2 },
  },
  roundButtonText: { fontSize: 22, color: colors.primary },

  sheet: {
    position: 'absolute',
    left: 12,
    right: 12,
    bottom: 20,
    backgroundColor: '#fff',
    borderRadius: 16,
    padding: 16,
    elevation: 4,
    shadowColor: '#000',
    shadowOpacity: 0.15,
    shadowRadius: 8,
    shadowOffset: { width: 0, height: 3 },
  },
  sheetRow: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  dot: { width: 10, height: 10, borderRadius: 5 },
  sheetTitle: { fontSize: 17, fontWeight: '700', color: colors.text, marginVertical: 4 },
  sheetMeta: { color: colors.muted, fontSize: 13, marginTop: 2 },
  hint: { color: colors.muted, fontSize: 12, marginTop: 6, fontStyle: 'italic' },
  error: { color: colors.danger },
  directionsButton: {
    marginTop: 12,
    backgroundColor: colors.primary,
    borderRadius: 10,
    paddingVertical: 11,
    alignItems: 'center',
  },
  directionsText: { color: '#fff', fontWeight: '700' },
});
