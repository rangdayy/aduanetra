import { defineStore } from 'pinia'

export const useAccessibilityStore = defineStore('accessibility', {
  state: () => ({
    preferences: {
      highContrast: false,
      largeText: false,
      quietMotion: false,
    },
    accessGranted: false,
    voiceEnabled: false,
  }),
})
