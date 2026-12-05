// Avatars prédéfinis : un emoji sur un fond coloré. Rien à téléverser, rien à stocker
// à part l'identifiant (users/{uid}.avatarId).
export const AVATARS = {
  fox: { emoji: '🦊', color: '#f5cfb0' },
  owl: { emoji: '🦉', color: '#e3d3bf' },
  cat: { emoji: '🐱', color: '#f6e2a8' },
  bear: { emoji: '🐻', color: '#dcc1a6' },
  frog: { emoji: '🐸', color: '#c8e3b4' },
  panda: { emoji: '🐼', color: '#dcdcdc' },
  rabbit: { emoji: '🐰', color: '#f3d0dc' },
  octopus: { emoji: '🐙', color: '#f2c4c4' },
  hedgehog: { emoji: '🦔', color: '#e8d6c3' },
  penguin: { emoji: '🐧', color: '#c9d9ec' },
  lion: { emoji: '🦁', color: '#f4d89c' },
  unicorn: { emoji: '🦄', color: '#e2d2f0' },
} as const

export type AvatarId = keyof typeof AVATARS

export function getAvatar(id: string) {
  return AVATARS[id as AvatarId] ?? AVATARS.fox
}
