// Écrans de chargement « squelettes » : des formes grises qui ont l'allure du contenu à venir.
// L'œil comprend tout de suite ce qui arrive, et la page ne « saute » pas quand il s'affiche.

const Bar = ({ width = '100%', height = 12 }: { width?: string | number; height?: number }) => (
  <span className="sk sk-bar" style={{ width, height }} />
)

export function BookListSkeleton({ count = 6 }: { count?: number }) {
  return (
    <ul className="book-list" aria-busy="true" aria-label="Chargement">
      {Array.from({ length: count }, (_, i) => (
        <li key={i} className="book-row">
          <span className="sk cover cover-small" />
          <span className="book-row-text sk-lines">
            <Bar width={`${70 - (i % 3) * 12}%`} height={14} />
            <Bar width="45%" />
            <Bar width="20%" />
          </span>
        </li>
      ))}
    </ul>
  )
}

export function CarouselSkeleton({ count = 5 }: { count?: number }) {
  return (
    <section className="carousel-section" aria-busy="true">
      <Bar width={160} height={16} />
      <div className="carousel sk-gap">
        {Array.from({ length: count }, (_, i) => (
          <span key={i} className="carousel-item">
            <span className="sk cover cover-medium" />
            <Bar width="80%" />
          </span>
        ))}
      </div>
    </section>
  )
}

export function BookPageSkeleton() {
  return (
    <div aria-busy="true" aria-label="Chargement du livre">
      <section className="book-hero">
        <span className="sk cover cover-large" />
        <span className="sk-lines grow">
          <Bar width="85%" height={22} />
          <Bar width="60%" height={22} />
          <Bar width="40%" />
        </span>
      </section>
      <section className="card sk-lines">
        <Bar width={120} height={16} />
        <span className="sk-row">
          {[80, 90, 50, 100].map((w) => <span key={w} className="sk sk-pill" style={{ width: w }} />)}
        </span>
      </section>
      <section className="card sk-lines">
        <Bar width={100} height={16} />
        <Bar /><Bar /><Bar width="70%" />
      </section>
    </div>
  )
}

export function FeedSkeleton({ count = 4 }: { count?: number }) {
  return (
    <ul className="feed" aria-busy="true">
      {Array.from({ length: count }, (_, i) => (
        <li key={i} className="feed-item">
          <span className="sk avatar avatar-medium" />
          <span className="feed-body sk-lines">
            <Bar width="90%" />
            <Bar width="60%" />
            <Bar width={60} height={10} />
          </span>
          <span className="sk cover cover-small" />
        </li>
      ))}
    </ul>
  )
}

export function ProfileSkeleton() {
  return (
    <div aria-busy="true">
      <section className="profile-head">
        <span className="sk avatar avatar-large" />
        <span className="sk-lines grow">
          <Bar width="50%" height={22} />
          <Bar width="35%" />
        </span>
      </section>
      <span className="sk sk-block" />
    </div>
  )
}

export function FullScreenLoader() {
  return (
    <div className="center-screen splash-screen" aria-busy="true">
      {/* Seulement le logo, comme l'écran de démarrage (index.html) : pas de saut entre les deux */}
      <img className="splash-logo" src="/icons/blossom-wordmark.png" alt="Blossom" width="260" />
    </div>
  )
}
