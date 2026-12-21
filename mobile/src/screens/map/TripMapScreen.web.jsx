import { createElement, useCallback, useEffect, useMemo, useState } from 'react';
import { Linking, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { Stack, useLocalSearchParams } from 'expo-router';
import { errorMessage, itineraryApi } from '../../services/api/itineraryBudgetApi';
import { activityCategories, dayColor, formatDate, formatTime } from '../../utils/format';
import { Badge, Button, Chip, EmptyState, ErrorState, Loading, Notice, Page, font, palette, radius, space, useResponsive } from '../../ui';

/** Boîte englobante (avec marge) pour l'intégration OpenStreetMap. */
function boundsOf(markers) {
  const lats = markers.map((m) => m.latitude);
  const lons = markers.map((m) => m.longitude);
  const pad = 0.01;
  const [minLat, maxLat, minLon, maxLon] = [Math.min(...lats), Math.max(...lats), Math.min(...lons), Math.max(...lons)];
  return { minLat: minLat - pad, maxLat: maxLat + pad, minLon: minLon - pad, maxLon: maxLon + pad };
}

/** Distance à vol d'oiseau (km) entre deux points. */
const haversine = (a, b) => {
  const r = (d) => (d * Math.PI) / 180;
  const h = Math.sin(r(b.latitude - a.latitude) / 2) ** 2 + Math.cos(r(a.latitude)) * Math.cos(r(b.latitude)) * Math.sin(r(b.longitude - a.longitude) / 2) ** 2;
  return 2 * 6371 * Math.asin(Math.sqrt(h));
};

/**
 * Carte pour navigateur : react-native-maps n'existe pas sur le web. On affiche une carte OpenStreetMap intégrée
 * (sans clé d'API) cadrée sur les étapes, et la liste des lieux avec liens d'itinéraire. Aucune position GPS n'est utilisée.
 */
export default function TripMapScreen() {
  const { id } = useLocalSearchParams();
  const tripId = Number(id);
  const { isTablet } = useResponsive();
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [dayFilter, setDayFilter] = useState(null);
  const [selected, setSelected] = useState(null);

  const load = useCallback(async () => {
    try { setError(null); setData(await itineraryApi.map(tripId)); }
    catch (e) { setError(errorMessage(e)); }
    finally { setLoading(false); }
  }, [tripId]);
  useEffect(() => { load(); }, [load]);

  const days = useMemo(() => (data?.days ?? []).filter((d) => dayFilter == null || d.dayNumber === dayFilter), [data, dayFilter]);
  const markers = useMemo(() => days.flatMap((d) => d.markers), [days]);
  const distance = useMemo(() => days.reduce((sum, d) => sum + d.markers.slice(1).reduce((s, m, i) => s + haversine(d.markers[i], m), 0), 0), [days]);

  const src = useMemo(() => {
    if (!markers.length) return null;
    const b = boundsOf(selected && markers.includes(selected) ? [selected] : markers);
    const mark = selected ? `&marker=${selected.latitude}%2C${selected.longitude}` : '';
    return `https://www.openstreetmap.org/export/embed.html?bbox=${b.minLon}%2C${b.minLat}%2C${b.maxLon}%2C${b.maxLat}&layer=mapnik${mark}`;
  }, [markers, selected]);

  const directions = (m) => Linking.openURL(`https://www.google.com/maps/dir/?api=1&destination=${m.latitude},${m.longitude}&travelmode=walking`);
  const openOsm = (m) => Linking.openURL(`https://www.openstreetmap.org/?mlat=${m.latitude}&mlon=${m.longitude}#map=16/${m.latitude}/${m.longitude}`);

  if (loading) return <Loading label="Chargement de la carte…" style={{ flex: 1 }} />;

  return (
    <Page maxWidth={1000}>
      <Stack.Screen options={{ headerShown: true, title: data?.destination ? `Carte · ${data.destination}` : 'Carte' }} />
      <ScrollView contentContainerStyle={{ padding: space.lg, paddingBottom: space.xxl }}>
        {error ? <ErrorState message={error} onRetry={load} /> : (
          <>
            <Notice tone="info" icon="information-circle-outline" style={{ marginBottom: space.md }}>
              Version navigateur : carte OpenStreetMap et liens d’itinéraire. La localisation GPS n’est disponible que dans l’application mobile.
            </Notice>

            <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.filters}>
              <Chip label="Tous les jours" active={dayFilter == null} onPress={() => { setDayFilter(null); setSelected(null); }} />
              {data?.days.map((d) => <Chip key={d.dayId} label={`Jour ${d.dayNumber}`} active={dayFilter === d.dayNumber} onPress={() => { setDayFilter(d.dayNumber); setSelected(null); }} />)}
            </ScrollView>

            {markers.length === 0 ? (
              <EmptyState icon="map-outline" title="Aucun lieu à afficher"
                message="Ajoutez une latitude et une longitude aux activités de l’itinéraire pour les voir sur la carte." />
            ) : (
              <View style={[styles.layout, isTablet && { flexDirection: 'row' }]}>
                <View style={[styles.mapBox, isTablet && { flex: 3 }]}>
                  {createElement('iframe', {
                    src, title: `Carte des étapes du voyage${data?.destination ? ` à ${data.destination}` : ''}`,
                    loading: 'lazy', referrerPolicy: 'no-referrer',
                    style: { border: 0, width: '100%', height: '100%', minHeight: 360 },
                  })}
                </View>
                <View style={[styles.list, isTablet && { flex: 2 }]}>
                  <Text accessibilityRole="header" style={[font.heading, { color: palette.text }]}>{markers.length} lieu(x)</Text>
                  <Text style={[font.small, { color: palette.textMuted, marginBottom: space.sm }]}>
                    Distance entre les étapes : {distance.toFixed(1)} km (à vol d’oiseau)
                  </Text>
                  {days.map((d) => (
                    <View key={d.dayId} style={{ marginBottom: space.md }}>
                      <Text style={[font.bodyStrong, { color: dayColor(d.dayNumber) }]}>Jour {d.dayNumber}{d.date ? ` · ${formatDate(d.date)}` : ''}</Text>
                      {d.markers.map((m) => (
                        <Pressable key={m.activityId} onPress={() => setSelected(m === selected ? null : m)} accessibilityRole="button"
                          accessibilityState={{ selected: m === selected }} accessibilityLabel={`Étape ${m.order} : ${m.name}`}
                          accessibilityHint="Centre la carte sur ce lieu"
                          style={({ focused }) => [styles.row, m === selected && styles.rowActive, focused && styles.focus]}>
                          <View style={[styles.pin, { backgroundColor: dayColor(d.dayNumber) }]}><Text style={styles.pinText}>{m.order}</Text></View>
                          <View style={{ flex: 1 }}>
                            <Text style={[font.bodyStrong, { color: palette.text }]}>{m.name}</Text>
                            <Text style={[font.small, { color: palette.textMuted }]}>
                              {[m.startTime ? formatTime(m.startTime) : null, m.locationName ?? m.address, activityCategories[m.category]?.label].filter(Boolean).join(' · ')}
                            </Text>
                            {m.status === 'SUGGESTED' ? <Badge label="Suggestion IA" tone="accent" style={{ marginTop: 4 }} /> : null}
                          </View>
                        </Pressable>
                      ))}
                    </View>
                  ))}
                  {selected ? (
                    <View style={{ gap: space.sm }}>
                      <Button title="Itinéraire (Google Maps)" icon="navigate-outline" onPress={() => directions(selected)} />
                      <Button title="Ouvrir dans OpenStreetMap" icon="open-outline" variant="secondary" onPress={() => openOsm(selected)} />
                    </View>
                  ) : null}
                  {data?.activitiesWithoutLocation > 0 ? (
                    <Text style={[font.small, { color: palette.textMuted, marginTop: space.md }]}>
                      {data.activitiesWithoutLocation} activité(s) sans coordonnées ne sont pas affichées.
                    </Text>
                  ) : null}
                </View>
              </View>
            )}
          </>
        )}
      </ScrollView>
    </Page>
  );
}

const styles = StyleSheet.create({
  filters: { gap: space.sm, paddingBottom: space.md },
  layout: { gap: space.lg },
  mapBox: { height: 380, borderRadius: radius.lg, overflow: 'hidden', backgroundColor: palette.primarySoft, borderWidth: 1, borderColor: palette.border },
  list: { backgroundColor: palette.surface, borderRadius: radius.lg, padding: space.lg },
  row: { flexDirection: 'row', alignItems: 'center', gap: space.md, paddingVertical: space.sm, paddingHorizontal: space.sm, borderRadius: radius.md, minHeight: 52 },
  rowActive: { backgroundColor: palette.primarySoft },
  pin: { width: 30, height: 30, borderRadius: 15, alignItems: 'center', justifyContent: 'center' },
  pinText: { color: '#fff', fontWeight: '700', fontSize: 13 },
  focus: { outlineWidth: 3, outlineColor: palette.focus, outlineStyle: 'solid', outlineOffset: 2 },
});
