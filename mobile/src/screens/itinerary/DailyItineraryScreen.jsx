import { useCallback, useEffect, useMemo, useState } from 'react';
import { Image, ActivityIndicator, Alert, KeyboardAvoidingView, Modal, Platform, Pressable, RefreshControl, ScrollView, StyleSheet, Text, TextInput, View, } from 'react-native';
import { Stack, useLocalSearchParams, useRouter } from 'expo-router';
import * as ImagePicker from 'expo-image-picker';
import { API_URL } from '../../services/api/client';
import { activityApi, errorMessage, itineraryApi } from '../../services/api/itineraryBudgetApi';
import { activityCategories, colors, formatDate, formatDuration, formatMoney, formatTime, } from '../../utils/format';
import { useTripEvents } from '../../hooks/useTripEvents';
import LiveEventBanner from '../../components/LiveEventBanner';
export default function DailyItineraryScreen() {
    const { id } = useLocalSearchParams();
    const tripId = Number(id);
    const router = useRouter();
    const [itinerary, setItinerary] = useState(null);
    const [selectedDayId, setSelectedDayId] = useState(null);
    const [loading, setLoading] = useState(true);
    const [refreshing, setRefreshing] = useState(false);
    const [error, setError] = useState(null);
    const [formVisible, setFormVisible] = useState(false);
    const [editing, setEditing] = useState(null);
    const [notesVisible, setNotesVisible] = useState(false);
    const load = useCallback(async () => {
        try {
            setError(null);
            const data = await itineraryApi.get(tripId);
            setItinerary(data);
            setSelectedDayId((current) => current && data.days.some((d) => d.id === current) ? current : data.days[0]?.id ?? null);
        }
        catch (e) {
            setError(errorMessage(e));
        }
        finally {
            setLoading(false);
            setRefreshing(false);
        }
    }, [tripId]);
    useEffect(() => {
        load();
    }, [load]);
    const day = useMemo(() => itinerary?.days.find((d) => d.id === selectedDayId) ?? null, [itinerary, selectedDayId]);
    const run = async (action) => {
        try {
            await action();
            await load();
        }
        catch (e) {
            Alert.alert('Erreur', errorMessage(e));
        }
    };
    const addDay = () => run(async () => {
        const created = await itineraryApi.createDay(tripId, {});
        setSelectedDayId(created.id);
    });
    const confirmDeleteDay = (d) => Alert.alert(`Supprimer le jour ${d.dayNumber} ?`, 'Ses activités seront supprimées et les jours suivants renumérotés.', [
        { text: 'Annuler', style: 'cancel' },
        { text: 'Supprimer', style: 'destructive', onPress: () => run(() => itineraryApi.deleteDay(d.id)) },
    ]);
    const confirmDeleteActivity = (a) => Alert.alert('Supprimer cette activité ?', a.name, [
        { text: 'Annuler', style: 'cancel' },
        { text: 'Supprimer', style: 'destructive', onPress: () => run(() => activityApi.remove(a.id)) },
    ]);
    /** Échange une activité avec sa voisine puis enregistre le nouvel ordre de la journée. */
    const move = (index, direction) => {
        if (!day)
            return;
        const target = index + direction;
        if (target < 0 || target >= day.activities.length)
            return;
        const ordered = [...day.activities];
        [ordered[index], ordered[target]] = [ordered[target], ordered[index]];
        setItinerary((prev) => prev ? { ...prev, days: prev.days.map((d) => (d.id === day.id ? { ...d, activities: ordered } : d)) } : prev);
        run(() => activityApi.reorder(tripId, ordered.map((a, position) => ({ activityId: a.id, dayId: day.id, position }))));
    };
    const openForm = (activity) => {
        setEditing(activity);
        setFormVisible(true);
    };
    const save = async (input) => {
        if (editing) {
            await activityApi.update(editing.id, input);
        }
        else {
            await activityApi.create(tripId, input);
        }
        setFormVisible(false);
        await load();
    };
    const liveEvent = useTripEvents(tripId, () => { load(); });
    if (loading) {
        return (<View style={styles.center}>
        <ActivityIndicator size="large" color={colors.primary}/>
      </View>);
    }
    return (<View style={styles.container}>
      <LiveEventBanner event={liveEvent}/>
      <Stack.Screen options={{
            headerShown: true,
            title: itinerary?.title ?? 'Programme',
            headerRight: () => (<Pressable onPress={() => router.push(`/trips/${tripId}/map`)} hitSlop={10}>
              <Text style={styles.headerLink}>Carte</Text>
            </Pressable>),
        }}/>

      {error && (<Pressable style={styles.errorBanner} onPress={load}>
          <Text style={styles.errorText}>{error} — Toucher pour réessayer</Text>
        </Pressable>)}

      {/* Sélecteur de journées */}
      <View>
        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.dayBar}>
          {itinerary?.days.map((d) => {
            const active = d.id === selectedDayId;
            return (<Pressable key={d.id} onPress={() => setSelectedDayId(d.id)} onLongPress={() => confirmDeleteDay(d)} style={[styles.dayChip, active && styles.dayChipActive]}>
                <Text style={[styles.dayChipTitle, active && styles.dayChipTextActive]}>Jour {d.dayNumber}</Text>
                {d.date && (<Text style={[styles.dayChipDate, active && styles.dayChipTextActive]}>{formatDate(d.date)}</Text>)}
              </Pressable>);
        })}
          <Pressable onPress={addDay} style={[styles.dayChip, styles.addDayChip]}>
            <Text style={styles.addDayText}>+ Jour</Text>
          </Pressable>
        </ScrollView>
      </View>

      <ScrollView contentContainerStyle={styles.content} refreshControl={<RefreshControl refreshing={refreshing} onRefresh={() => { setRefreshing(true); load(); }}/>}>
        {!day ? (<View style={styles.empty}>
            <Text style={styles.emptyTitle}>Aucune journée planifiée</Text>
            <Text style={styles.emptyText}>
              Ajoutez une journée ou générez un programme avec l'assistant IA.
            </Text>
            <Pressable style={styles.primaryButton} onPress={addDay}>
              <Text style={styles.primaryButtonText}>Ajouter le jour 1</Text>
            </Pressable>
          </View>) : (<>
            <View style={styles.dayHeader}>
              <View style={{ flex: 1 }}>
                <Text style={styles.dayTitle}>
                  Jour {day.dayNumber}
                  {day.title ? ` · ${day.title}` : ''}
                </Text>
                <Text style={styles.muted}>
                  {day.activities.length} activité(s) · coût estimé {formatMoney(day.estimatedCost, '')}
                </Text>
              </View>
              <Pressable onPress={() => setNotesVisible(true)} style={styles.outlineButton}>
                <Text style={styles.outlineButtonText}>Notes</Text>
              </Pressable>
            </View>

            {day.notes ? (<Pressable onPress={() => setNotesVisible(true)} style={styles.notesBox}>
                <Text style={styles.notesText}>{day.notes}</Text>
              </Pressable>) : null}

            {day.activities.length === 0 && (<Text style={[styles.emptyText, { marginTop: 24 }]}>Journée libre pour le moment.</Text>)}

            {day.activities.map((a, index) => (<ActivityCard key={a.id} activity={a} isFirst={index === 0} isLast={index === day.activities.length - 1} onPress={() => openForm(a)} onDelete={() => confirmDeleteActivity(a)} onMoveUp={() => move(index, -1)} onMoveDown={() => move(index, 1)} onAccept={() => run(() => activityApi.accept(a.id))} onReject={() => run(() => activityApi.reject(a.id))}/>))}
          </>)}
      </ScrollView>

      {day && (<Pressable style={styles.fab} onPress={() => openForm(null)}>
          <Text style={styles.fabText}>＋</Text>
        </Pressable>)}

      {day && (<ActivityFormModal visible={formVisible} activity={editing} day={day} onClose={() => setFormVisible(false)} onSubmit={save}/>)}

      {day && (<DayNotesModal visible={notesVisible} day={day} onClose={() => setNotesVisible(false)} onSubmit={async (title, notes) => {
                await itineraryApi.updateDay(day.id, { title, notes, date: day.date });
                setNotesVisible(false);
                await load();
            }}/>)}
    </View>);
}
/** URL absolue d'une photo : les photos du serveur sont relatives (/uploads/...). */
const photoUri = (url) => (url ? (url.startsWith('http') ? url : `${API_URL}${url}`) : null);
function ActivityCard({ activity: a, isFirst, isLast, onPress, onDelete, onMoveUp, onMoveDown, onAccept, onReject }) {
    const category = activityCategories[a.category] ?? activityCategories.OTHER;
    const suggested = a.status === 'SUGGESTED';
    return (<Pressable onPress={onPress} style={[styles.card, suggested && styles.cardSuggested]}>
      <View style={styles.timeColumn}>
        <Text style={styles.time}>{formatTime(a.startTime) || '--:--'}</Text>
        {a.endTime && <Text style={styles.timeEnd}>{formatTime(a.endTime)}</Text>}
      </View>

      <View style={{ flex: 1 }}>
        <View style={styles.row}>
          <View style={[styles.badge, { backgroundColor: category.color }]}>
            <Text style={styles.badgeText}>{category.label}</Text>
          </View>
          {suggested && (<View style={[styles.badge, { backgroundColor: colors.accent }]}>
              <Text style={styles.badgeText}>Suggestion IA</Text>
            </View>)}
        </View>
        <Text style={styles.activityName}>{a.name}</Text>
        {a.photoUrl ? <Image source={{ uri: photoUri(a.photoUrl) }} style={styles.photo} resizeMode="cover"/> : null}
        {(a.locationName || a.address) && <Text style={styles.muted}>📍 {a.locationName ?? a.address}</Text>}
        {a.description ? <Text style={styles.description} numberOfLines={3}>{a.description}</Text> : null}
        <View style={styles.row}>
          {a.durationMinutes ? <Text style={styles.meta}>⏱ {formatDuration(a.durationMinutes)}</Text> : null}
          {a.estimatedCost != null ? <Text style={styles.meta}>💰 {formatMoney(a.estimatedCost, '')}</Text> : null}
        </View>
        {a.notes ? <Text style={styles.personalNote}>📝 {a.notes}</Text> : null}

        {suggested ? (<View style={[styles.row, { marginTop: 8 }]}>
            <Pressable style={[styles.smallButton, { backgroundColor: colors.success }]} onPress={onAccept}>
              <Text style={styles.smallButtonText}>Accepter</Text>
            </Pressable>
            <Pressable style={[styles.smallButton, { backgroundColor: colors.danger }]} onPress={onReject}>
              <Text style={styles.smallButtonText}>Refuser</Text>
            </Pressable>
          </View>) : null}
      </View>

      <View style={styles.actionsColumn}>
        <Pressable onPress={onMoveUp} disabled={isFirst} hitSlop={8}>
          <Text style={[styles.arrow, isFirst && styles.disabled]}>▲</Text>
        </Pressable>
        <Pressable onPress={onDelete} hitSlop={8}>
          <Text style={styles.deleteIcon}>✕</Text>
        </Pressable>
        <Pressable onPress={onMoveDown} disabled={isLast} hitSlop={8}>
          <Text style={[styles.arrow, isLast && styles.disabled]}>▼</Text>
        </Pressable>
      </View>
    </Pressable>);
}
const TIME_REGEX = /^([01]\d|2[0-3]):[0-5]\d$/;
function ActivityFormModal({ visible, activity, day, onClose, onSubmit }) {
    const [name, setName] = useState('');
    const [description, setDescription] = useState('');
    const [locationName, setLocationName] = useState('');
    const [latitude, setLatitude] = useState('');
    const [longitude, setLongitude] = useState('');
    const [startTime, setStartTime] = useState('');
    const [duration, setDuration] = useState('');
    const [cost, setCost] = useState('');
    const [category, setCategory] = useState('CULTURE');
    const [notes, setNotes] = useState('');
    const [photoUrl, setPhotoUrl] = useState(null);
    const [uploading, setUploading] = useState(false);
    const [saving, setSaving] = useState(false);
    useEffect(() => {
        if (!visible)
            return;
        setName(activity?.name ?? '');
        setDescription(activity?.description ?? '');
        setLocationName(activity?.locationName ?? '');
        setLatitude(activity?.latitude != null ? String(activity.latitude) : '');
        setLongitude(activity?.longitude != null ? String(activity.longitude) : '');
        setStartTime(formatTime(activity?.startTime));
        setDuration(activity?.durationMinutes != null ? String(activity.durationMinutes) : '');
        setCost(activity?.estimatedCost != null ? String(activity.estimatedCost) : '');
        setCategory(activity?.category ?? 'CULTURE');
        setNotes(activity?.notes ?? '');
        setPhotoUrl(activity?.photoUrl ?? null);
    }, [visible, activity]);
    const pickPhoto = async () => {
        if (!activity?.id)
            return Alert.alert('Photo', "Enregistrez d'abord l'activité, puis modifiez-la pour ajouter une photo.");
        const permission = await ImagePicker.requestMediaLibraryPermissionsAsync();
        if (!permission.granted)
            return Alert.alert('Autorisation requise', "Autorisez l'accès aux photos pour continuer.");
        const result = await ImagePicker.launchImageLibraryAsync({ mediaTypes: ['images'], quality: 0.7, allowsEditing: true });
        if (result.canceled)
            return;
        const asset = result.assets[0];
        setUploading(true);
        try {
            const updated = await activityApi.uploadPhoto(activity.id, asset.uri, asset.mimeType ?? 'image/jpeg');
            setPhotoUrl(updated.photoUrl);
        }
        catch (e) {
            Alert.alert('Photo non envoyée', errorMessage(e));
        }
        finally {
            setUploading(false);
        }
    };
    const toNumber = (value) => (value.trim() === '' ? null : Number(value.replace(',', '.')));
    const submit = async () => {
        if (!name.trim())
            return Alert.alert('Champ obligatoire', "Le nom de l'activité est obligatoire.");
        if (startTime && !TIME_REGEX.test(startTime))
            return Alert.alert('Heure invalide', 'Format attendu : HH:MM (ex. 09:30).');
        const lat = toNumber(latitude);
        const lng = toNumber(longitude);
        if ((lat == null) !== (lng == null))
            return Alert.alert('Coordonnées', 'Renseignez la latitude et la longitude.');
        if (lat != null && (Number.isNaN(lat) || lat < -90 || lat > 90))
            return Alert.alert('Coordonnées', 'Latitude invalide.');
        if (lng != null && (Number.isNaN(lng) || lng < -180 || lng > 180))
            return Alert.alert('Coordonnées', 'Longitude invalide.');
        const durationValue = toNumber(duration);
        const costValue = toNumber(cost);
        if (durationValue != null && (Number.isNaN(durationValue) || durationValue < 0))
            return Alert.alert('Durée invalide');
        if (costValue != null && (Number.isNaN(costValue) || costValue < 0))
            return Alert.alert('Coût invalide');
        setSaving(true);
        try {
            await onSubmit({
                dayId: activity?.dayId ?? day.id,
                name: name.trim(),
                description: description.trim() || null,
                locationName: locationName.trim() || null,
                address: activity?.address ?? null,
                latitude: lat,
                longitude: lng,
                startTime: startTime || null,
                durationMinutes: durationValue != null ? Math.round(durationValue) : null,
                estimatedCost: costValue,
                category,
                notes: notes.trim() || null,
                photoUrl,
            });
        }
        catch (e) {
            Alert.alert('Erreur', errorMessage(e));
        }
        finally {
            setSaving(false);
        }
    };
    return (<Modal visible={visible} animationType="slide" onRequestClose={onClose}>
      <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
        <View style={styles.modalHeader}>
          <Pressable onPress={onClose}><Text style={styles.headerLink}>Annuler</Text></Pressable>
          <Text style={styles.modalTitle}>{activity ? "Modifier l'activité" : `Nouvelle activité · Jour ${day.dayNumber}`}</Text>
          <Pressable onPress={submit} disabled={saving}>
            <Text style={[styles.headerLink, saving && styles.disabled]}>Enregistrer</Text>
          </Pressable>
        </View>
        <ScrollView contentContainerStyle={styles.form} keyboardShouldPersistTaps="handled">
          {activity ? (<View style={{ marginBottom: 12 }}>
              {photoUrl ? <Image source={{ uri: photoUri(photoUrl) }} style={styles.photoLarge} resizeMode="cover"/> : null}
              <Pressable onPress={pickPhoto} disabled={uploading} style={styles.photoButton}>
                <Text style={styles.photoButtonText}>{uploading ? 'Envoi…' : photoUrl ? '📷 Changer la photo' : '📷 Ajouter une photo'}</Text>
              </Pressable>
            </View>) : null}
          <Field label="Nom *" value={name} onChangeText={setName} placeholder="Visite de la Médina"/>
          <Field label="Description" value={description} onChangeText={setDescription} multiline/>
          <Field label="Lieu" value={locationName} onChangeText={setLocationName} placeholder="Place Jemaa el-Fna"/>
          <View style={styles.row}>
            <Field style={{ flex: 1 }} label="Latitude" value={latitude} onChangeText={setLatitude} keyboardType="numeric" placeholder="31.6258"/>
            <Field style={{ flex: 1 }} label="Longitude" value={longitude} onChangeText={setLongitude} keyboardType="numeric" placeholder="-7.9891"/>
          </View>
          <View style={styles.row}>
            <Field style={{ flex: 1 }} label="Heure de début" value={startTime} onChangeText={setStartTime} placeholder="09:00"/>
            <Field style={{ flex: 1 }} label="Durée (min)" value={duration} onChangeText={setDuration} keyboardType="numeric" placeholder="120"/>
          </View>
          <Field label="Coût estimé" value={cost} onChangeText={setCost} keyboardType="numeric" placeholder="100"/>

          <Text style={styles.label}>Catégorie</Text>
          <View style={styles.chips}>
            {Object.keys(activityCategories).map((key) => {
            const active = key === category;
            return (<Pressable key={key} onPress={() => setCategory(key)} style={[styles.chip, active && { backgroundColor: activityCategories[key].color, borderColor: activityCategories[key].color }]}>
                  <Text style={[styles.chipText, active && { color: '#fff' }]}>{activityCategories[key].label}</Text>
                </Pressable>);
        })}
          </View>

          <Field label="Notes personnelles" value={notes} onChangeText={setNotes} multiline/>
        </ScrollView>
      </KeyboardAvoidingView>
    </Modal>);
}
// ------------------------------------------------------------------ Notes de la journée
function DayNotesModal({ visible, day, onClose, onSubmit, }) {
    const [title, setTitle] = useState('');
    const [notes, setNotes] = useState('');
    useEffect(() => {
        if (visible) {
            setTitle(day.title ?? '');
            setNotes(day.notes ?? '');
        }
    }, [visible, day]);
    const submit = async () => {
        try {
            await onSubmit(title.trim() || null, notes.trim() || null);
        }
        catch (e) {
            Alert.alert('Erreur', errorMessage(e));
        }
    };
    return (<Modal visible={visible} animationType="slide" onRequestClose={onClose}>
      <View style={styles.modalHeader}>
        <Pressable onPress={onClose}><Text style={styles.headerLink}>Annuler</Text></Pressable>
        <Text style={styles.modalTitle}>Jour {day.dayNumber}</Text>
        <Pressable onPress={submit}><Text style={styles.headerLink}>Enregistrer</Text></Pressable>
      </View>
      <ScrollView contentContainerStyle={styles.form}>
        <Field label="Titre de la journée" value={title} onChangeText={setTitle} placeholder="Découverte de la Médina"/>
        <Field label="Notes personnelles" value={notes} onChangeText={setNotes} multiline placeholder="Réserver le riad, prévoir de la monnaie…"/>
      </ScrollView>
    </Modal>);
}
function Field({ label, style, multiline, ...props }) {
    return (<View style={[styles.field, style]}>
      <Text style={styles.label}>{label}</Text>
      <TextInput {...props} multiline={multiline} placeholderTextColor={colors.muted} style={[styles.input, multiline && styles.inputMultiline]}/>
    </View>);
}
const styles = StyleSheet.create({
    photo: { width: '100%', height: 120, borderRadius: 8, marginTop: 6 },
    photoLarge: { width: '100%', height: 180, borderRadius: 10, marginBottom: 8 },
    photoButton: { padding: 12, borderRadius: 10, backgroundColor: '#E5E7EB', alignItems: 'center' },
    photoButtonText: { fontWeight: '600', color: '#374151' },
    container: { flex: 1, backgroundColor: colors.background },
    center: { flex: 1, alignItems: 'center', justifyContent: 'center' },
    content: { padding: 16, paddingBottom: 96 },
    row: { flexDirection: 'row', alignItems: 'center', gap: 8, flexWrap: 'wrap' },
    muted: { color: colors.muted, fontSize: 13 },
    disabled: { opacity: 0.3 },
    headerLink: { color: colors.accent, fontSize: 16, fontWeight: '600' },
    errorBanner: { backgroundColor: '#FDECEA', padding: 10 },
    errorText: { color: colors.danger, textAlign: 'center' },
    dayBar: { paddingHorizontal: 12, paddingVertical: 10, gap: 8 },
    dayChip: {
        paddingHorizontal: 14,
        paddingVertical: 8,
        borderRadius: 12,
        backgroundColor: colors.card,
        borderWidth: 1,
        borderColor: colors.border,
        alignItems: 'center',
    },
    dayChipActive: { backgroundColor: colors.primary, borderColor: colors.primary },
    dayChipTitle: { fontWeight: '700', color: colors.text },
    dayChipDate: { fontSize: 11, color: colors.muted },
    dayChipTextActive: { color: '#fff' },
    addDayChip: { borderStyle: 'dashed', justifyContent: 'center' },
    addDayText: { color: colors.accent, fontWeight: '600' },
    dayHeader: { flexDirection: 'row', alignItems: 'center', marginBottom: 12 },
    dayTitle: { fontSize: 20, fontWeight: '700', color: colors.text },
    notesBox: { backgroundColor: '#FFF8E1', borderRadius: 10, padding: 12, marginBottom: 12 },
    notesText: { color: '#6D5B00' },
    card: {
        flexDirection: 'row',
        backgroundColor: colors.card,
        borderRadius: 14,
        padding: 12,
        marginBottom: 10,
        gap: 10,
        shadowColor: '#000',
        shadowOpacity: 0.05,
        shadowRadius: 6,
        shadowOffset: { width: 0, height: 2 },
        elevation: 1,
    },
    cardSuggested: { borderWidth: 1.5, borderColor: colors.accent, borderStyle: 'dashed' },
    timeColumn: { width: 48, alignItems: 'center' },
    time: { fontWeight: '700', color: colors.primary },
    timeEnd: { fontSize: 11, color: colors.muted },
    badge: { borderRadius: 6, paddingHorizontal: 6, paddingVertical: 2 },
    badgeText: { color: '#fff', fontSize: 11, fontWeight: '600' },
    activityName: { fontSize: 16, fontWeight: '600', color: colors.text, marginTop: 4 },
    description: { color: colors.text, marginTop: 4, fontSize: 13 },
    meta: { color: colors.muted, fontSize: 12, marginTop: 4 },
    personalNote: { marginTop: 6, fontSize: 12, color: '#6D5B00', fontStyle: 'italic' },
    actionsColumn: { justifyContent: 'space-between', alignItems: 'center' },
    arrow: { fontSize: 14, color: colors.primary },
    deleteIcon: { fontSize: 14, color: colors.danger },
    smallButton: { borderRadius: 8, paddingHorizontal: 12, paddingVertical: 6 },
    smallButtonText: { color: '#fff', fontWeight: '600', fontSize: 13 },
    empty: { alignItems: 'center', marginTop: 48, paddingHorizontal: 24 },
    emptyTitle: { fontSize: 18, fontWeight: '700', color: colors.text },
    emptyText: { color: colors.muted, textAlign: 'center', marginTop: 6 },
    primaryButton: { backgroundColor: colors.primary, borderRadius: 10, paddingHorizontal: 18, paddingVertical: 12, marginTop: 18 },
    primaryButtonText: { color: '#fff', fontWeight: '600' },
    outlineButton: { borderWidth: 1, borderColor: colors.accent, borderRadius: 8, paddingHorizontal: 12, paddingVertical: 6 },
    outlineButtonText: { color: colors.accent, fontWeight: '600' },
    fab: {
        position: 'absolute',
        right: 20,
        bottom: 28,
        width: 56,
        height: 56,
        borderRadius: 28,
        backgroundColor: colors.primary,
        alignItems: 'center',
        justifyContent: 'center',
        elevation: 4,
        shadowColor: '#000',
        shadowOpacity: 0.2,
        shadowRadius: 6,
        shadowOffset: { width: 0, height: 3 },
    },
    fabText: { color: '#fff', fontSize: 28, lineHeight: 30 },
    modalHeader: {
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'space-between',
        paddingHorizontal: 16,
        paddingTop: Platform.OS === 'ios' ? 54 : 16,
        paddingBottom: 12,
        borderBottomWidth: 1,
        borderBottomColor: colors.border,
        backgroundColor: colors.card,
    },
    modalTitle: { fontSize: 16, fontWeight: '700', color: colors.text, flexShrink: 1, textAlign: 'center' },
    form: { padding: 16, paddingBottom: 48 },
    field: { marginBottom: 12 },
    label: { fontSize: 13, fontWeight: '600', color: colors.muted, marginBottom: 6 },
    input: {
        backgroundColor: colors.card,
        borderWidth: 1,
        borderColor: colors.border,
        borderRadius: 10,
        paddingHorizontal: 12,
        paddingVertical: 10,
        fontSize: 15,
        color: colors.text,
    },
    inputMultiline: { minHeight: 80, textAlignVertical: 'top' },
    chips: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginBottom: 12 },
    chip: { borderWidth: 1, borderColor: colors.border, borderRadius: 16, paddingHorizontal: 12, paddingVertical: 6, backgroundColor: colors.card },
    chipText: { color: colors.text, fontSize: 13 },
});
