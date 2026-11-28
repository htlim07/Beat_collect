import { createRoot } from 'react-dom/client'
import { Player } from './components/Player'
import { AudioProvider } from './contexts/AudioContext'
import { Library } from './pages/Library'
import './styles.css'

createRoot(document.getElementById('root')!).render(
  <AudioProvider>
    <Library />
    <Player />
  </AudioProvider>,
)
