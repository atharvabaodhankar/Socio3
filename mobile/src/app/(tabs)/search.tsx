import React from 'react';
import { View, Text, StyleSheet, TextInput, ScrollView } from 'react-native';
import { ScreenContainer, Card } from '@/components/common';
import { Palette } from '@/theme/colors';
import { Typography } from '@/theme/typography';
import { Spacing, Radii } from '@/theme/spacing';
import { Search as SearchIcon } from 'lucide-react-native';

export default function SearchScreen() {
  return (
    <ScreenContainer noPadding>
      <View style={styles.searchBarContainer}>
        <View style={styles.searchBar}>
          <SearchIcon size={18} color={Palette.textMuted} />
          <TextInput
            placeholder="Search creators, hashtags, or posts..."
            placeholderTextColor={Palette.textMuted}
            style={styles.searchInput}
            editable={false}
          />
        </View>
      </View>

      <ScrollView contentContainerStyle={styles.container}>
        <Card style={styles.emptyCard}>
          <Text style={styles.emptyTitle}>Search Socio3</Text>
          <Text style={styles.emptySubtitle}>
            Full text search powered by backend Firestore indices and The Graph.
          </Text>
        </Card>
      </ScrollView>
    </ScreenContainer>
  );
}

const styles = StyleSheet.create({
  searchBarContainer: {
    paddingHorizontal: Spacing.lg,
    paddingVertical: Spacing.md,
    borderBottomWidth: 1,
    borderBottomColor: Palette.borderSubtle,
  },
  searchBar: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.sm,
    backgroundColor: Palette.surfaceCard,
    borderWidth: 1,
    borderColor: Palette.borderSubtle,
    borderRadius: Radii.md,
    paddingHorizontal: Spacing.md,
    height: 44,
  },
  searchInput: {
    flex: 1,
    color: Palette.textPrimary,
    fontSize: Typography.sizes.sm,
  },
  container: {
    padding: Spacing.lg,
  },
  emptyCard: {
    paddingVertical: Spacing['2xl'],
    alignItems: 'center',
    justifyContent: 'center',
  },
  emptyTitle: {
    color: Palette.textPrimary,
    fontSize: Typography.sizes.base,
    fontWeight: Typography.weights.semibold,
    marginBottom: 4,
  },
  emptySubtitle: {
    color: Palette.textMuted,
    fontSize: Typography.sizes.sm,
    textAlign: 'center',
    paddingHorizontal: Spacing.lg,
  },
});

