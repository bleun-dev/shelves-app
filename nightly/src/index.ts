// Le calcul de nuit de Blossom.
// Lancé chaque nuit par GitLab CI (pipeline planifié), ou à la main : `npm start`.
// Chaque étape est indépendante : si l'une échoue (API indisponible…), les autres continuent,
// et l'app garde les résultats de la veille.
import { computeGroupStats } from './groupStats.ts'
import { computeHardcoverTrends } from './hardcover.ts'
import { computeGenreLists } from './genreLists.ts'

async function step<T>(name: string, run: () => Promise<T>): Promise<T | null> {
  const start = Date.now()
  console.log(`▶ ${name}`)
  try {
    const result = await run()
    console.log(`  (${((Date.now() - start) / 1000).toFixed(1)} s)`)
    return result
  } catch (error) {
    console.error(`✗ ${name} :`, (error as Error).message)
    process.exitCode = 1 // le pipeline apparaîtra en échec, pour que tu le voies
    return null
  }
}

await step('Statistiques du groupe', computeGroupStats)
await step('Tendances Hardcover', computeHardcoverTrends)
await step('Populaires et mieux notés par genre (Hardcover)', computeGenreLists)

console.log(process.exitCode ? 'Terminé avec des erreurs.' : 'Terminé.')
