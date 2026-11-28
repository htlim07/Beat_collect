export interface Song {
  id: string
  title: string
  artist: string | null
  filename: string
  path: string
  order: number
  duration: number | null
}

export type Rosters = Readonly<Record<string, readonly string[]>>
