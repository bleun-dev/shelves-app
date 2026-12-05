type Props = { url: string | null; title: string; size?: 'small' | 'medium' | 'large' }

// Affiche la couverture, ou un bloc avec le titre si le livre n'en a pas
export default function BookCover({ url, title, size = 'small' }: Props) {
  if (!url) {
    return <div className={`cover cover-${size} cover-empty`}>{title}</div>
  }
  return <img className={`cover cover-${size}`} src={url} alt={`Couverture de ${title}`} loading="lazy" />
}
