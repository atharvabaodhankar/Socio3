import React, { useState } from 'react';
import { View, Text, StyleSheet, ViewStyle } from 'react-native';
import { Image } from 'expo-image';
import { LinearGradient } from 'expo-linear-gradient';
import { Palette } from '@/theme/colors';
import { Typography } from '@/theme/typography';
import { FontFamily } from '@/theme/fonts';

export interface AvatarProps {
  name?: string;
  imageUrl?: string | null;
  size?: 'sm' | 'md' | 'lg' | 'xl';
  customSize?: number;
  style?: ViewStyle;
}

export const Avatar: React.FC<AvatarProps> = ({
  name = 'Anonymous',
  imageUrl,
  size = 'md',
  customSize,
  style,
}) => {
  const [hasImageError, setHasImageError] = useState(false);

  const dimension = customSize
    ? customSize
    : size === 'sm'
    ? 32
    : size === 'lg'
    ? 56
    : size === 'xl'
    ? 80
    : 40; // md matches website 40px (w-10 h-10)

  const initials = (name.trim().slice(0, 2) || 'S3').toUpperCase();
  const fontSize = dimension * 0.38;

  const showImage = Boolean(imageUrl && !hasImageError);

  return (
    <View
      style={[
        styles.container,
        {
          width: dimension,
          height: dimension,
          borderRadius: dimension / 2,
        },
        style,
      ]}
    >
      {showImage ? (
        <Image
          source={{ uri: imageUrl! }}
          style={[
            styles.image,
            { width: dimension, height: dimension, borderRadius: dimension / 2 },
          ]}
          contentFit="cover"
          transition={250}
          onError={() => setHasImageError(true)}
        />
      ) : (
        <LinearGradient
          colors={Palette.avatarGradient as unknown as [string, string]}
          start={{ x: 0, y: 0 }}
          end={{ x: 1, y: 1 }}
          style={[
            styles.fallbackGradient,
            { width: dimension, height: dimension, borderRadius: dimension / 2 },
          ]}
        >
          <Text style={[styles.initials, { fontSize }]}>{initials}</Text>
        </LinearGradient>
      )}
    </View>
  );
};

export const ProfileAvatar = Avatar;

const styles = StyleSheet.create({
  container: {
    overflow: 'hidden',
    backgroundColor: Palette.surfaceElevated,
  },
  image: {
    width: '100%',
    height: '100%',
  },
  fallbackGradient: {
    alignItems: 'center',
    justifyContent: 'center',
  },
  initials: {
    color: Palette.textPrimary,
    fontFamily: FontFamily.headingBold,
  },
});
