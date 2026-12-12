import { Routes, Route, Link } from 'react-router-dom'
import MovieGrid from './pages/MovieGrid'
import ShowtimeSelection from './pages/ShowtimeSelection'
import SeatMap from './pages/SeatMap'
import Checkout from './pages/Checkout'
import Confirmation from './pages/Confirmation'
import './App.css'

export default function App() {
  return (
    <>
      <header id="site-header">
        <Link to="/" id="site-title">Marquee Cinema</Link>
      </header>
      <Routes>
        <Route path="/" element={<MovieGrid />} />
        <Route path="/movie/:movieId" element={<ShowtimeSelection />} />
        <Route path="/showtime/:showtimeId/seats" element={<SeatMap />} />
        <Route path="/checkout" element={<Checkout />} />
        <Route path="/booking/:bookingId" element={<Confirmation />} />
      </Routes>
    </>
  )
}
