import { Redirect } from 'expo-router';

// Point d'entree: pour l'instant on envoie vers le login.
// TODO (Membre 1): si l'utilisateur est connecte -> '/(tabs)', sinon -> '/(auth)/login'
export default function SplashScreen() {
  return <Redirect href="/(auth)/login" />;
}
