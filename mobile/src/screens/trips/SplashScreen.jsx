import { useEffect } from 'react';
import { View, ActivityIndicator, StyleSheet } from 'react-native';
import { useRouter } from 'expo-router';
import { useAuth } from '../../context/AuthContext';
export default function SplashScreen() {
    const { token, loading } = useAuth();
    const router = useRouter();
    useEffect(() => {
        if (!loading) {
            router.replace(token ? '/(tabs)' : '/(auth)/login');
        }
    }, [loading, token]);
    return (<View style={styles.container}>
      <ActivityIndicator size="large" color="#1E3A5F"/>
    </View>);
}
const styles = StyleSheet.create({
    container: { flex: 1, justifyContent: 'center', alignItems: 'center', backgroundColor: '#fff' },
});
