import { useCallback, useState } from 'react';
import { StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { useFocusEffect, useRouter } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { notificationsApi } from '../services/api/collabApi';

/** Cloche avec le nombre de notifications non lues. */
export default function NotificationBell() {
  const router = useRouter();
  const [count, setCount] = useState(0);

  useFocusEffect(useCallback(() => {
    notificationsApi.unreadCount().then(setCount).catch(() => {});
  }, []));

  return (
    <TouchableOpacity style={styles.btn} onPress={() => router.push('/notifications')} activeOpacity={0.8}>
      <Ionicons name="notifications-outline" size={22} color="#1E3A5F" />
      {count > 0 && (
        <View style={styles.badge}><Text style={styles.badgeText}>{count > 99 ? '99+' : count}</Text></View>
      )}
    </TouchableOpacity>
  );
}

const styles = StyleSheet.create({
  btn: { width: 40, height: 40, borderRadius: 20, backgroundColor: '#fff', alignItems: 'center', justifyContent: 'center', borderWidth: 1, borderColor: '#E5E7EB' },
  badge: { position: 'absolute', top: -2, right: -2, minWidth: 18, height: 18, borderRadius: 9, backgroundColor: '#E8623A', alignItems: 'center', justifyContent: 'center', paddingHorizontal: 4 },
  badgeText: { color: '#fff', fontSize: 10, fontWeight: '700' },
});
