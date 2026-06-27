import React from 'react';
import { View, TouchableOpacity, StyleSheet, Dimensions, Platform } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import * as Animatable from 'react-native-animatable';
import { LinearGradient } from 'expo-linear-gradient';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

const { width } = Dimensions.get('window');

export default function CustomTabBar({ state, descriptors, navigation, isDark }) {
  const insets = useSafeAreaInsets();
  const background = isDark ? '#222736' : '#FFFFFF';
  const inactiveColor = isDark ? '#64748B' : '#94A3B8';

  const icons = {
    HomeTab: 'home',
    AIChatTab: 'hardware-chip',
    ChatsTab: 'chatbubbles',
    BookStoreTab: 'book',
    AppointmentsTab: 'calendar',
    ProfileTab: 'person',
  };

  const currentRouteName = state.routes[state.index].name;
  if (currentRouteName === 'AIChatTab' || currentRouteName === 'ProfileTab' || currentRouteName === 'AppointmentsTab') return null;

  return (
    <View style={[styles.outerContainer, { paddingBottom: insets.bottom + 10 }]}>
      <View style={[styles.container, { backgroundColor: background, shadowColor: isDark ? '#000' : '#CBD5E1' }]}>
        {state.routes.map((route, index) => {
          const { options } = descriptors[route.key];
          const isFocused = state.index === index;

          const onPress = () => {
            const event = navigation.emit({
              type: 'tabPress',
              target: route.key,
              canPreventDefault: true,
            });

            if (!isFocused && !event.defaultPrevented) {
              navigation.navigate(route.name);
            }
          };

          return (
            <TouchableOpacity
              key={index}
              accessibilityRole="button"
              accessibilityState={isFocused ? { selected: true } : {}}
              accessibilityLabel={options.tabBarAccessibilityLabel}
              testID={options.tabBarTestID}
              onPress={onPress}
              style={styles.tabItem}
              activeOpacity={0.8}
            >
              {isFocused ? (
                <Animatable.View animation="pulse" duration={500} style={styles.activeIconWrapper}>
                  <LinearGradient
                    colors={['#3B82F6', '#2563EB']} // Bright blue matching the reference
                    style={styles.activeGradient}
                    start={{ x: 0, y: 0 }}
                    end={{ x: 1, y: 1 }}
                  >
                    <Ionicons name={icons[route.name]} size={24} color="#FFF" />
                  </LinearGradient>
                </Animatable.View>
              ) : (
                <Ionicons name={`${icons[route.name]}-outline`} size={24} color={inactiveColor} />
              )}
            </TouchableOpacity>
          );
        })}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  outerContainer: {
    position: 'absolute',
    bottom: 0,
    width: '100%',
    alignItems: 'center',
    justifyContent: 'center',
  },
  container: {
    flexDirection: 'row',
    width: width * 0.9,
    height: 70,
    borderRadius: 24,
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 20,
    elevation: 20,
    shadowOffset: { width: 0, height: 10 },
    shadowOpacity: 0.4,
    shadowRadius: 15,
  },
  tabItem: {
    alignItems: 'center',
    justifyContent: 'center',
    height: '100%',
    flex: 1,
  },
  activeIconWrapper: {
    width: 56,
    height: 56,
    borderRadius: 16, // squircle reference
    transform: [{ translateY: -15 }], // floating above the bar!
    shadowColor: '#3B82F6',
    shadowOffset: { width: 0, height: 8 },
    shadowOpacity: 0.6,
    shadowRadius: 12,
    elevation: 10,
  },
  activeGradient: {
    width: '100%',
    height: '100%',
    borderRadius: 16,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
