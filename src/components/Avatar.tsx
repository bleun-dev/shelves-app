import { getAvatar } from '../users/avatars'

type Props = { avatarId: string; size?: 'small' | 'medium' | 'large' }

export default function Avatar({ avatarId, size = 'medium' }: Props) {
  const avatar = getAvatar(avatarId)
  return (
    <span className={`avatar avatar-${size}`} style={{ background: avatar.color }} aria-hidden>
      {avatar.emoji}
    </span>
  )
}
