// mobile/src/app/(tabs)/profile.tsx
// Profile tab: always the signed-in user's own profile.
// Other creators open at /user/[address] instead.

import { ProfileView } from '@/components/profile/ProfileView';

export default function ProfileTab() {
  return <ProfileView />;
}
