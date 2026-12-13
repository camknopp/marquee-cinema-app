import { useEffect } from 'react'
import { Routes, Route, Link } from 'react-router-dom'
import { supabase } from './lib/supabase'
import MovieGrid from './pages/MovieGrid'
import ShowtimeSelection from './pages/ShowtimeSelection'
import SeatMap from './pages/SeatMap'
import Checkout from './pages/Checkout'
import Confirmation from './pages/Confirmation'
import signImg from './assets/sign.png'
import leftCurtain from './assets/left-curtain.png'
import rightCurtain from './assets/right-curtain.png'
import topCurtain from './assets/top-curtain.png'
import './App.css'

export default function App() {
  useEffect(() => {
    supabase.auth.getSession().then(({ data: { session } }) => {
      if (!session) supabase.auth.signInAnonymously()
    })
  }, [])

  return (
    <>
      <img id="curtain-left" src={leftCurtain} alt="" aria-hidden="true" />
      <img id="curtain-right" src={rightCurtain} alt="" aria-hidden="true" />

      <div id="site-hero">
        <div id="curtain-top" style={{ backgroundImage: `url(${topCurtain})` }} aria-hidden="true" />
        <Link to="/" id="site-logo-link">
          <img src={signImg} alt="Marquee Cinema" id="site-logo" />
        </Link>
      </div>

      <div id="page-content">
        <Routes>
          <Route path="/" element={<MovieGrid />} />
          <Route path="/movie/:movieId" element={<ShowtimeSelection />} />
          <Route path="/showtime/:showtimeId/seats" element={<SeatMap />} />
          <Route path="/checkout" element={<Checkout />} />
          <Route path="/booking/:bookingId" element={<Confirmation />} />
        </Routes>
      </div>

    </>
  )
}
