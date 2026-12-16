/**
 * Navigation Route Parameter Types for Expo Router
 */

export type RootStackParamList = {
  '(tabs)': undefined;
  'post/[id]': { id: string; authorAddress?: string };
  'wallet': undefined;
};

export type TabsParamList = {
  index: undefined; // Home feed
  explore: undefined;
  upload: undefined;
  search: undefined;
  profile: undefined;
};

