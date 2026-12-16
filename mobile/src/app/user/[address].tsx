// mobile/src/app/user/[address].tsx
// A creator's profile, opened from a post, a story circle, search or explore.

import { useLocalSearchParams } from 'expo-router';
import { ProfileView } from '@/components/profile/ProfileView';

export default function UserProfileScreen() {
  const { address } = useLocalSearchParams<{ address: string }>();
  return <ProfileView address={address} padBottomInset />;
}
